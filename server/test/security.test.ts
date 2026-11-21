import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DataBox, deriveKey, safeEqual } from '../src/crypto.ts';
import { loadConfig } from '../src/config.ts';
import { hashPassword, passwordProblem, verifyPassword } from '../src/auth/passwords.ts';
import { Client, PASSWORD, WEB, device, signUp, startServer } from './helpers.ts';

describe('HTTP hardening', () => {
  test('responses carry the security headers, and errors never leak internals', async () => {
    const s = await startServer();
    const res = await new Client(s).get('/v1/info');
    const csp = String(res.headers['content-security-policy']);
    for (const part of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"]) assert.ok(csp.includes(part), part);
    assert.ok(!csp.includes("'unsafe-eval'") && !/script-src[^;]*'unsafe-inline'/.test(csp), 'no inline or eval scripts');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['referrer-policy'], 'no-referrer');
    assert.equal(res.headers['x-powered-by'], undefined);

    const missing = await new Client(s).get('/v1/does-not-exist');
    assert.deepEqual(missing.body, { error: { code: 'not_found', message: 'Not found.' } });
    const broken = await s.app.inject({ method: 'POST', url: '/v1/auth/login', headers: { 'content-type': 'application/json' }, payload: '{not json' });
    assert.equal(broken.statusCode, 400);
    assert.deepEqual(Object.keys(broken.json().error).sort(), ['code', 'message']);
    assert.ok(!broken.payload.includes('at '), 'no stack trace');
    await s.close();
  });

  test('only our web app may call the API with credentials from a browser', async () => {
    const s = await startServer();
    const from = (origin: string) => s.app.inject({ method: 'OPTIONS', url: '/v1/auth/login', headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } });
    const web = await from(WEB);
    assert.equal(web.headers['access-control-allow-origin'], WEB);
    assert.equal(web.headers['access-control-allow-credentials'], 'true');
    const phone = await from('capacitor://localhost');
    assert.equal(phone.headers['access-control-allow-origin'], 'capacitor://localhost');
    assert.equal(phone.headers['access-control-allow-credentials'], undefined, 'the app web view never gets cookies');
    const evil = await from('https://evil.example');
    assert.equal(evil.headers['access-control-allow-origin'], undefined);
    await s.close();
  });

  test('requests are rate limited per address, with a clear answer', async () => {
    const s = await startServer({ rateLimit: { enabled: true } });
    const c = new Client(s);
    let limited;
    for (let i = 0; i < 25 && !limited; i++) {
      const res = await c.post('/v1/auth/login', { email: `nobody${i}@example.com`, password: 'whatever-password', device: device(), transport: 'body' });
      if (res.status === 429) limited = res;
    }
    assert.ok(limited, 'the 21st sign-in attempt within five minutes is refused');
    assert.equal(limited.body.error.code, 'rate_limited');
    assert.ok(limited.body.error.retryAfter > 0);
    await s.close();
  });

  test('oversized requests are refused', async () => {
    const s = await startServer();
    const res = await new Client(s).post('/v1/auth/login', { email: 'a@example.com', password: 'x'.repeat(300_000), device: device(), transport: 'body' });
    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, 'payload_too_large');
    await s.close();
  });

  test('the development mailbox does not exist when it is switched off', async () => {
    const on = await startServer();
    await signUp(on, 'mail@example.com');
    const listed = await new Client(on).get('/dev/outbox', { accept: 'application/json' });
    assert.equal(listed.status, 200);
    assert.equal(listed.body.emails[0].to, 'mail@example.com');
    const page = await new Client(on).get('/dev/outbox');
    assert.match(String(page.body), /Development mailbox/);
    await on.close();

    const off = await startServer({ mail: { smtpUrl: null, from: 'x', devMailbox: false } });
    assert.equal((await new Client(off).get('/dev/outbox')).status, 404);
    await off.close();
  });

  test('access tokens signed with another key are refused', async () => {
    const a = await startServer();
    const b = await startServer({ appSecret: Buffer.alloc(48, 3) });
    const c = await signUp(a, 'key@example.com');
    assert.equal((await new Client(b).get('/v1/account', { authorization: `Bearer ${c.token}` })).status, 401);
    await a.close();
    await b.close();
  });

  test('a disabled account is locked out immediately, even with a valid token', async () => {
    const s = await startServer();
    const c = await signUp(s, 'disabled@example.com');
    s.ctx.db.run("UPDATE users SET status = 'disabled' WHERE email = 'disabled@example.com'");
    const res = await c.get('/v1/account');
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'account_disabled');
    assert.equal((await c.post('/v1/auth/refresh', { refreshToken: c.refreshToken })).status, 401);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'disabled@example.com', password: PASSWORD, device: device(), transport: 'body' })).body.error.code, 'account_disabled');
    await s.close();
  });
});

describe('configuration', () => {
  const key = Buffer.alloc(32, 5).toString('base64');
  const secret = Buffer.alloc(48, 6).toString('base64');

  test('production refuses to start without real secrets or without https', () => {
    assert.throws(() => loadConfig({ NODE_ENV: 'production', PUBLIC_URL: 'https://api.example.com' }), /APP_SECRET and DATA_ENCRYPTION_KEYS are required/);
    assert.throws(() => loadConfig({ NODE_ENV: 'production', PUBLIC_URL: 'https://api.example.com', APP_SECRET: 'too-short', DATA_ENCRYPTION_KEYS: `k1:${key}` }), /at least 32 random bytes/);
    assert.throws(() => loadConfig({ NODE_ENV: 'production', PUBLIC_URL: 'http://api.example.com', APP_SECRET: secret, DATA_ENCRYPTION_KEYS: `k1:${key}` }), /https/);
    const ok = loadConfig({ NODE_ENV: 'production', PUBLIC_URL: 'https://api.example.com/', APP_SECRET: secret, DATA_ENCRYPTION_KEYS: `k2:${key},k1:${key}`, DATA_DIR: '/tmp/unused' });
    assert.equal(ok.publicUrl, 'https://api.example.com');
    assert.deepEqual(ok.webOrigins, ['https://api.example.com']);
    assert.equal(ok.mail.devMailbox, false, 'no development mailbox in production');
    assert.equal(ok.dataKeys[0].id, 'k2');
    assert.equal(ok.rateLimit.enabled, true);
  });

  test('the Google issuer cannot be redirected in production', () => {
    const base = { PUBLIC_URL: 'https://api.example.com', APP_SECRET: secret, DATA_ENCRYPTION_KEYS: `k1:${key}`, DATA_DIR: '/tmp/unused', GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', GOOGLE_ISSUER: 'https://evil.example' };
    assert.equal(loadConfig({ ...base, NODE_ENV: 'production' }).google!.issuer, 'https://accounts.google.com');
    assert.equal(loadConfig({ ...base, NODE_ENV: 'development' }).google!.issuer, 'https://evil.example');
    assert.equal(loadConfig({ NODE_ENV: 'production', PUBLIC_URL: 'https://api.example.com', APP_SECRET: secret, DATA_ENCRYPTION_KEYS: `k1:${key}`, DATA_DIR: '/tmp/unused' }).google, null);
  });
});

describe('cryptography', () => {
  test('encrypted values open only with the right key and in the right place', () => {
    const k1 = { id: 'k1', key: Buffer.alloc(32, 1) };
    const k2 = { id: 'k2', key: Buffer.alloc(32, 2) };
    const box = new DataBox([k1]);
    const sealed = box.seal(Buffer.from('salary: 90k'), 'record|user-a|entries|e1');
    assert.equal(box.open(sealed, 'record|user-a|entries|e1').toString(), 'salary: 90k');
    assert.notDeepEqual(box.seal(Buffer.from('salary: 90k'), 'record|user-a|entries|e1'), sealed, 'never the same bytes twice');
    assert.throws(() => box.open(sealed, 'record|user-b|entries|e1'), 'moved to another account');
    const flipped = Buffer.from(sealed);
    flipped[flipped.length - 20] ^= 1;
    assert.throws(() => box.open(flipped, 'record|user-a|entries|e1'), 'tampered with');
    assert.throws(() => new DataBox([k2]).open(sealed, 'record|user-a|entries|e1'), /No data key "k1"/);

    // Rotation: a new key encrypts, the old one still decrypts.
    const rotated = new DataBox([k2, k1]);
    assert.equal(rotated.open(sealed, 'record|user-a|entries|e1').toString(), 'salary: 90k');
    assert.equal(rotated.needsRekey(sealed), true);
    assert.equal(rotated.needsRekey(rotated.seal(Buffer.from('x'), 'c')), false);
  });

  test('keys for different purposes are unrelated', () => {
    const master = Buffer.alloc(48, 4);
    assert.notDeepEqual(deriveKey(master, 'access-token'), deriveKey(master, 'refresh-token'));
    assert.equal(deriveKey(master, 'access-token').length, 32);
    assert.equal(safeEqual('abc', 'abc'), true);
    assert.equal(safeEqual('abc', 'abd'), false);
    assert.equal(safeEqual('abc', 'abcd'), false);
  });

  test('passwords are hashed with Argon2id, salted and peppered', async () => {
    const params = { memoryKiB: 1024, passes: 1, parallelism: 1 };
    const pepper = Buffer.alloc(32, 8);
    const a = await hashPassword(PASSWORD, params, pepper);
    const b = await hashPassword(PASSWORD, params, pepper);
    assert.match(a, /^\$argon2id\$v=19\$m=1024,t=1,p=1\$/);
    assert.notEqual(a, b);
    assert.deepEqual(await verifyPassword(PASSWORD, a, params, pepper), { ok: true, needsRehash: false });
    assert.equal((await verifyPassword(`${PASSWORD}x`, a, params, pepper)).ok, false);
    assert.equal((await verifyPassword(PASSWORD, a, params, Buffer.alloc(32, 9))).ok, false, 'a stolen database is useless without the server secret');
    assert.deepEqual(await verifyPassword(PASSWORD, a, { ...params, passes: 2 }, pepper), { ok: true, needsRehash: true });
    assert.equal((await verifyPassword(PASSWORD, 'not-a-hash', params, pepper)).ok, false);
    // The same password typed with composed or decomposed accents is the same password.
    const accented = await hashPassword('café-au-lait-12', params, pepper);
    assert.equal((await verifyPassword('café-au-lait-12', accented, params, pepper)).ok, true);
  });

  test('password rules', () => {
    assert.equal(passwordProblem('river-stone-lantern-42', 10), null);
    assert.match(passwordProblem('short', 10)!, /at least 10/);
    assert.match(passwordProblem('Password123', 10)!, /too common/);
    assert.match(passwordProblem('zzzzzzzzzzzz', 10)!, /repeated/);
    assert.match(passwordProblem('ada.lovelace', 10, { email: 'ada.lovelace@example.com' })!, /email/);
    assert.match(passwordProblem('Ada Lovelace', 10, { name: 'ada lovelace' })!, /name/);
    assert.match(passwordProblem('x'.repeat(300), 10)!, /at most/);
  });
});

describe('operations', () => {
  test('one account cannot hold an unlimited number of waiting requests', async () => {
    const { ChangeHub } = await import('../src/sync/hub.ts');
    const hub = new ChangeHub();
    const never = new AbortController().signal;
    for (let i = 0; i < 20; i++) void hub.wait('user-a', 60_000, never);
    assert.equal(hub.waiting, 20);
    const started = Date.now();
    await hub.wait('user-a', 60_000, never);
    assert.ok(Date.now() - started < 1000, 'the 21st does not wait');
    void hub.wait('user-b', 60_000, never);
    assert.equal(hub.waiting, 21, 'other accounts are unaffected');
    hub.notify('user-a');
    hub.notify('user-b');
    assert.equal(hub.waiting, 0);
  });
});
