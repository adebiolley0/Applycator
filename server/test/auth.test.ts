import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { AuthResponse } from '../../shared/protocol.ts';
import { Client, PASSWORD, WEB, codeFor, device, signIn, signUp, startServer, type TestServer } from './helpers.ts';

const MINUTE = 60_000;
const DAY = 86_400_000;

describe('sign-up and email confirmation', () => {
  let s: TestServer;
  before(async () => void (s = await startServer()));
  after(() => s.close());

  test('a new account must confirm its email before it gets a session', async () => {
    const c = new Client(s);
    const res = await c.post('/v1/auth/signup', { email: 'Ada@Example.com ', password: PASSWORD, name: 'Ada', acceptTerms: true });
    assert.equal(res.status, 202);
    assert.equal(res.body.status, 'verification_required');
    assert.deepEqual(Object.keys(res.body).sort(), ['pending', 'status'], 'no session yet');
    const { pending } = res.body;

    // The password alone is not enough yet.
    const early = await c.post('/v1/auth/login', { email: 'ada@example.com', password: PASSWORD, device: device(), transport: 'body' });
    assert.equal(early.status, 403);
    assert.equal(early.body.error.code, 'email_not_verified');

    const verified = await c.post<AuthResponse>('/v1/auth/verify-email', { email: 'ada@example.com', code: codeFor(s, 'ada@example.com'), pending, device: device(), transport: 'body' });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.user.email, 'ada@example.com');
    assert.equal(verified.body.user.emailVerified, true);
    assert.equal(verified.body.user.hasPassword, true);
    assert.match(verified.body.refreshToken ?? '', /^apr1\./);
    assert.equal(verified.headers['cache-control'], 'no-store');

    c.adopt(verified.body);
    const me = await c.get('/v1/account');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.name, 'Ada');
  });

  test('the terms must be accepted and the password must be acceptable', async () => {
    const c = new Client(s);
    const noTerms = await c.post('/v1/auth/signup', { email: 'x@example.com', password: PASSWORD, acceptTerms: false });
    assert.equal(noTerms.status, 400);
    assert.ok(noTerms.body.error.fields.acceptTerms);

    for (const password of ['short', 'password123', 'aaaaaaaaaaaa', 'x@example.com']) {
      const res = await c.post('/v1/auth/signup', { email: 'x@example.com', password, acceptTerms: true });
      assert.equal(res.status, 400, password);
      assert.equal(res.body.error.code, 'weak_password', password);
    }
    assert.equal(s.mailer.latest('x@example.com'), undefined);
  });

  test('signing up with an address that already has an account reveals nothing', async () => {
    await signUp(s, 'taken@example.com');
    const before = s.mailer.outbox.length;
    const res = await new Client(s).post('/v1/auth/signup', { email: 'taken@example.com', password: 'another-long-password-1', acceptTerms: true });
    assert.equal(res.status, 202);
    // The answer has the same shape as for a new address, down to a value that looks like the real thing.
    assert.equal(res.body.status, 'verification_required');
    assert.deepEqual(Object.keys(res.body).sort(), ['pending', 'status']);
    assert.match(res.body.pending, /^[0-9a-f]{64}$/);
    assert.equal(s.mailer.outbox.length, before + 1);
    assert.match(s.mailer.latest('taken@example.com')!.subject, /already have an Applycator account/);
    // The existing password still works; the attempted one does not.
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'taken@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 200);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'taken@example.com', password: 'another-long-password-1', device: device(), transport: 'body' })).status, 401);
  });

  test('an unconfirmed sign-up can be redone, and the newest password wins', async () => {
    const c = new Client(s);
    await c.post('/v1/auth/signup', { email: 'redo@example.com', password: 'first-attempt-password', acceptTerms: true });
    s.advance(MINUTE);
    const second = await c.post('/v1/auth/signup', { email: 'redo@example.com', password: 'second-attempt-password', acceptTerms: true });
    const verified = await c.post('/v1/auth/verify-email', { email: 'redo@example.com', code: codeFor(s, 'redo@example.com'), pending: second.body.pending, device: device(), transport: 'body' });
    assert.equal(verified.status, 200);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'redo@example.com', password: 'first-attempt-password', device: device(), transport: 'body' })).status, 401);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'redo@example.com', password: 'second-attempt-password', device: device(), transport: 'body' })).status, 200);
  });

  test('a code stops working after five wrong guesses, and works only once', async () => {
    const c = new Client(s);
    const { pending } = (await c.post('/v1/auth/signup', { email: 'guess@example.com', password: PASSWORD, acceptTerms: true })).body;
    const code = codeFor(s, 'guess@example.com');
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const res = await c.post('/v1/auth/verify-email', { email: 'guess@example.com', code: wrong, pending, device: device(), transport: 'body' });
      assert.equal(res.body.error.code, 'invalid_code');
    }
    const burned = await c.post('/v1/auth/verify-email', { email: 'guess@example.com', code, pending, device: device(), transport: 'body' });
    assert.equal(burned.status, 400, 'the right code no longer works after five wrong guesses');

    // A new code can be requested (not immediately), and then used exactly once.
    await c.post('/v1/auth/resend-verification', { email: 'guess@example.com' });
    assert.equal(codeFor(s, 'guess@example.com'), code, 'asking again right away sends nothing new');
    s.advance(MINUTE);
    await c.post('/v1/auth/resend-verification', { email: 'guess@example.com' });
    const fresh = codeFor(s, 'guess@example.com');
    assert.equal((await c.post('/v1/auth/verify-email', { email: 'guess@example.com', code: fresh, pending, device: device(), transport: 'body' })).status, 200);
    assert.equal((await c.post('/v1/auth/verify-email', { email: 'guess@example.com', code: fresh, pending, device: device(), transport: 'body' })).status, 400);
  });

  test('codes expire', async () => {
    const c = new Client(s);
    const { pending } = (await c.post('/v1/auth/signup', { email: 'slow@example.com', password: PASSWORD, acceptTerms: true })).body;
    const code = codeFor(s, 'slow@example.com');
    s.advance(31 * MINUTE);
    assert.equal((await c.post('/v1/auth/verify-email', { email: 'slow@example.com', code, pending, device: device(), transport: 'body' })).status, 400);
  });

  test('a code only confirms the sign-up made on the device that enters it', async () => {
    const email = 'target@example.com';
    const login = (password: string) => new Client(s).post('/v1/auth/login', { email, password, device: device(2), transport: 'body' });
    const victim = new Client(s);
    const other = new Client(s);

    // The owner of the address signs up and is waiting for the email.
    const first = await victim.post('/v1/auth/signup', { email, password: 'the-owners-own-password', acceptTerms: true });
    const code = codeFor(s, email);

    // Meanwhile someone else signs up for the same address with a password of their choosing.
    s.advance(5_000);
    const planted = await other.post('/v1/auth/signup', { email, password: 'chosen-by-someone-else-9', acceptTerms: true });
    assert.equal(planted.status, 202);

    // The owner types the code from their inbox. It must NOT confirm an account that now has the other password.
    const stale = await victim.post('/v1/auth/verify-email', { email, code, pending: first.body.pending, device: device(), transport: 'body' });
    assert.equal(stale.status, 400);
    assert.equal(stale.body.error.code, 'invalid_code');
    // The other person has the newest sign-up, but not the mailbox: without the code they get nowhere,
    assert.equal((await other.post('/v1/auth/verify-email', { email, code: code === '000000' ? '111111' : '000000', pending: planted.body.pending, device: device(), transport: 'body' })).status, 400);
    // and their password opens nothing, because the account is still unconfirmed.
    assert.equal((await login('chosen-by-someone-else-9')).body.error.code, 'email_not_verified');

    // The owner starts again: their sign-up replaces the planted one, and now their code confirms their own password.
    s.advance(MINUTE);
    const again = await victim.post('/v1/auth/signup', { email, password: 'the-owners-own-password', acceptTerms: true });
    const done = await victim.post('/v1/auth/verify-email', { email, code: codeFor(s, email), pending: again.body.pending, device: device(), transport: 'body' });
    assert.equal(done.status, 200);
    assert.equal((await login('the-owners-own-password')).status, 200);
    assert.equal((await login('chosen-by-someone-else-9')).status, 401);
  });

  test('the same holds when the other person signed up first', async () => {
    const email = 'second@example.com';
    const login = (password: string) => new Client(s).post('/v1/auth/login', { email, password, device: device(2), transport: 'body' });
    // Someone registers the owner's address in advance, with a password they know, and waits.
    const planted = await new Client(s).post('/v1/auth/signup', { email, password: 'planted-in-advance-55', acceptTerms: true });
    // Later the owner signs up. Their sign-up replaces the planted one...
    s.advance(MINUTE);
    const owner = new Client(s);
    const mine = await owner.post('/v1/auth/signup', { email, password: 'the-owners-own-password', acceptTerms: true });
    const code = codeFor(s, email);
    // ...so the earlier ticket is worthless even together with the right code,
    assert.equal((await new Client(s).post('/v1/auth/verify-email', { email, code, pending: planted.body.pending, device: device(), transport: 'body' })).status, 400);
    // and the owner confirms an account that has the owner's password.
    assert.equal((await owner.post('/v1/auth/verify-email', { email, code, pending: mine.body.pending, device: device(), transport: 'body' })).status, 200);
    assert.equal((await login('the-owners-own-password')).status, 200);
    assert.equal((await login('planted-in-advance-55')).status, 401);
  });

  test('the code alone, without what the signing-up device was given, confirms nothing and is not used up', async () => {
    const email = 'bystander@example.com';
    const c = new Client(s);
    const { pending } = (await c.post('/v1/auth/signup', { email, password: PASSWORD, acceptTerms: true })).body;
    const code = codeFor(s, email);
    for (const guess of ['', 'f'.repeat(64), pending.replace(/.$/, (ch: string) => (ch === '0' ? '1' : '0'))]) {
      const res = await new Client(s).post('/v1/auth/verify-email', { email, code, pending: guess, device: device(), transport: 'body' });
      assert.equal(res.status, 400, `"${guess.slice(0, 8)}…"`);
      assert.equal(res.body.error.code, 'invalid_code');
    }
    // Six wrong tries later the real device still gets in: tries without the ticket do not count against the code.
    for (let i = 0; i < 6; i++) await new Client(s).post('/v1/auth/verify-email', { email, code: '123456', pending: 'x', device: device(), transport: 'body' });
    assert.equal((await c.post('/v1/auth/verify-email', { email, code, pending, device: device(), transport: 'body' })).status, 200);
  });

  test('signing in to an unconfirmed account with the right password allows confirming it from that device', async () => {
    const email = 'laptop-then-phone@example.com';
    await new Client(s).post('/v1/auth/signup', { email, password: PASSWORD, acceptTerms: true });
    // The person picks up their phone instead: it has no ticket, so it signs in first.
    const phone = new Client(s);
    const early = await phone.post('/v1/auth/login', { email, password: PASSWORD, device: device(3), transport: 'body' });
    assert.equal(early.status, 403);
    assert.equal(early.body.error.code, 'email_not_verified');
    assert.match(early.body.error.pending, /^[0-9a-f]{64}$/);
    const wrong = await phone.post('/v1/auth/login', { email, password: 'not-the-password-at-all', device: device(3), transport: 'body' });
    assert.equal(wrong.body.error.pending, undefined, 'a wrong password gets no ticket');
    const done = await phone.post('/v1/auth/verify-email', { email, code: codeFor(s, email), pending: early.body.error.pending, device: device(3), transport: 'body' });
    assert.equal(done.status, 200);
  });

  test('a closed server accepts no new accounts; an allowlist lets chosen addresses in', async () => {
    const closed = await startServer({ signup: { mode: 'closed', allowlist: [] } });
    const res = await new Client(closed).post('/v1/auth/signup', { email: 'a@example.com', password: PASSWORD, acceptTerms: true });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'registration_closed');
    await closed.close();

    const listed = await startServer({ signup: { mode: 'allowlist', allowlist: ['owner@example.com'] } });
    assert.equal((await new Client(listed).post('/v1/auth/signup', { email: 'stranger@example.com', password: PASSWORD, acceptTerms: true })).status, 403);
    assert.equal((await new Client(listed).post('/v1/auth/signup', { email: 'Owner@example.com', password: PASSWORD, acceptTerms: true })).status, 202);
    await listed.close();
  });
});

describe('signing in', () => {
  let s: TestServer;
  before(async () => {
    s = await startServer();
    await signUp(s, 'sam@example.com');
  });
  after(() => s.close());

  test('a wrong password and an unknown address look exactly the same', async () => {
    const wrong = await new Client(s).post('/v1/auth/login', { email: 'sam@example.com', password: 'not-the-password', device: device(), transport: 'body' });
    const unknown = await new Client(s).post('/v1/auth/login', { email: 'nobody@example.com', password: 'not-the-password', device: device(), transport: 'body' });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
    assert.equal(wrong.body.error.code, 'invalid_credentials');
  });

  test('repeated failures lock the address for a while, whether or not it has an account', async () => {
    for (const email of ['locked@example.com', 'ghost@example.com']) {
      if (email === 'locked@example.com') await signUp(s, email);
      const c = new Client(s);
      for (let i = 0; i < 5; i++) {
        assert.equal((await c.post('/v1/auth/login', { email, password: 'wrong-password-here', device: device(), transport: 'body' })).status, 401);
      }
      const locked = await c.post('/v1/auth/login', { email, password: PASSWORD, device: device(), transport: 'body' });
      assert.equal(locked.status, 429, email);
      assert.equal(locked.body.error.code, 'account_locked');
      assert.ok(locked.body.error.retryAfter > 0 && locked.body.error.retryAfter <= 60);
      assert.equal(locked.headers['retry-after'], String(locked.body.error.retryAfter));
    }
    s.advance(61_000);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'locked@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 200);
  });

  test('guesses that arrive at the same moment cannot get past the limit', async () => {
    await signUp(s, 'burst@example.com');
    // Forty sign-in attempts at once: thirty-nine guesses and, last, the right password.
    const results = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        new Client(s).post('/v1/auth/login', { email: 'burst@example.com', password: i === 39 ? PASSWORD : `wrong-guess-number-${i}`, device: device(), transport: 'body' }),
      ),
    );
    const checked = results.filter((r) => r.status === 401 || r.status === 200).length;
    const refused = results.filter((r) => r.status === 429 && r.body.error.code === 'account_locked').length;
    assert.equal(checked, 5, 'only as many passwords are checked as when they come one after another');
    assert.equal(refused, 35);
    assert.equal(results[39].status, 429, 'the address is locked before the last request is looked at, whatever it contains');
    // Afterwards the lock runs out as usual and the right password works.
    s.advance(61_000);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'burst@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 200);
  });

  test('a new device triggers a notice to the owner', async () => {
    const before = s.mailer.outbox.length;
    await signIn(s, 'sam@example.com', 1); // same device as at sign-up
    assert.equal(s.mailer.outbox.length, before);
    await signIn(s, 'sam@example.com', 7);
    assert.match(s.mailer.latest('sam@example.com')!.subject, /New sign-in/);
    assert.match(s.mailer.latest('sam@example.com')!.text, /Test device 7/);
  });

  test('requests without a valid token are refused', async () => {
    const c = new Client(s);
    assert.equal((await c.get('/v1/account')).status, 401);
    assert.equal((await c.get('/v1/account', { authorization: 'Bearer nonsense' })).status, 401);
    // A token that says "no signature needed" must not be accepted.
    const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: 'x', sid: 'y', iss: 'applycator', aud: 'applycator-api', exp: 4102444800 })).toString('base64url')}.`;
    assert.equal((await c.get('/v1/account', { authorization: `Bearer ${unsigned}` })).status, 401);
  });
});

describe('sessions', () => {
  let s: TestServer;
  before(async () => void (s = await startServer()));
  after(() => s.close());

  test('access tokens are short-lived and renewed with the refresh token', async () => {
    const c = await signUp(s, 'renew@example.com');
    s.advance(11 * MINUTE);
    assert.equal((await c.get('/v1/account')).status, 401);
    const refreshed = await c.post<AuthResponse>('/v1/auth/refresh', { refreshToken: c.refreshToken });
    assert.equal(refreshed.status, 200);
    assert.notEqual(refreshed.body.refreshToken, c.refreshToken);
    c.adopt(refreshed.body);
    assert.equal((await c.get('/v1/account')).status, 200);
  });

  test('a session that has not been used for too long is over at once, even with an access token that has not run out', async () => {
    // Idle limit of five minutes, access tokens of ten: the token outlives the session.
    const short = await startServer({ session: { accessTtlSec: 600, idleDays: 5 / (24 * 60), absoluteDays: 180, refreshGraceSec: 60 } });
    try {
      const c = await signUp(short, 'idle-request@example.com');
      short.advance(4 * MINUTE);
      assert.equal((await c.get('/v1/account')).status, 200);
      short.advance(2 * MINUTE);
      const late = await c.get('/v1/account');
      assert.equal(late.status, 401);
      assert.equal(late.body.error.code, 'session_expired');
    } finally {
      await short.close();
    }
  });

  test('a refresh token works once; a repeat shortly after is answered with the same new token', async () => {
    const c = await signUp(s, 'once@example.com');
    const first = c.refreshToken!;
    const a = await c.post<AuthResponse>('/v1/auth/refresh', { refreshToken: first });
    const b = await c.post<AuthResponse>('/v1/auth/refresh', { refreshToken: first });
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    assert.equal(a.body.refreshToken, b.body.refreshToken, 'a retried request gets the same token, so nothing goes out of step');
  });

  test('replaying an old refresh token ends the session for everyone holding it', async () => {
    const c = await signUp(s, 'stolen@example.com');
    const first = c.refreshToken!;
    const second = (await c.post<AuthResponse>('/v1/auth/refresh', { refreshToken: first })).body.refreshToken!;
    s.advance(2 * MINUTE);
    const third = (await c.post<AuthResponse>('/v1/auth/refresh', { refreshToken: second })).body;
    s.advance(2 * MINUTE);

    const replay = await c.post('/v1/auth/refresh', { refreshToken: first });
    assert.equal(replay.status, 401);
    assert.equal(replay.body.error.code, 'session_expired');
    // The newest token and the access token are dead too.
    assert.equal((await c.post('/v1/auth/refresh', { refreshToken: third.refreshToken })).status, 401);
    assert.equal((await c.get('/v1/account', { authorization: `Bearer ${third.accessToken}` })).status, 401);
    const logged = s.ctx.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM audit_log WHERE event = 'refresh_reuse_detected'");
    assert.equal(logged!.n, 1);
  });

  test('a made-up or tampered refresh token is refused', async () => {
    const c = await signUp(s, 'forge@example.com');
    const parts = c.refreshToken!.split('.');
    const bumped = [parts[0], parts[1], String(Number(parts[2]) + 1), parts[3]].join('.');
    assert.equal((await c.post('/v1/auth/refresh', { refreshToken: bumped })).status, 401);
    assert.equal((await c.post('/v1/auth/refresh', { refreshToken: 'apr1.00000000-0000-4000-8000-000000000000.1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' })).status, 401);
    // The real one still works: a forged attempt must not be able to end someone's session.
    assert.equal((await c.post('/v1/auth/refresh', { refreshToken: c.refreshToken })).status, 200);
  });

  test('signing out ends the session at once', async () => {
    const c = await signUp(s, 'bye@example.com');
    assert.equal((await c.post('/v1/auth/logout', { refreshToken: c.refreshToken })).status, 204);
    const after = await c.get('/v1/account');
    assert.equal(after.status, 401);
    assert.equal(after.body.error.code, 'session_expired');
    assert.equal((await c.post('/v1/auth/refresh', { refreshToken: c.refreshToken })).status, 401);
  });

  test('unused sessions expire, and no session outlives the maximum', async () => {
    const idle = await signUp(s, 'idle@example.com');
    s.advance(31 * DAY);
    assert.equal((await idle.post('/v1/auth/refresh', { refreshToken: idle.refreshToken })).status, 401);

    const busy = await signUp(s, 'busy@example.com');
    for (let day = 0; day < 180; day += 20) {
      s.advance(20 * DAY);
      const r = await busy.post<AuthResponse>('/v1/auth/refresh', { refreshToken: busy.refreshToken });
      if (day + 20 < 180) {
        assert.equal(r.status, 200, `day ${day + 20}`);
        busy.adopt(r.body);
      } else {
        assert.equal(r.status, 401, 'after 180 days a fresh sign-in is required');
      }
    }
  });
});

describe('browser sessions keep the refresh token in a cookie', () => {
  let s: TestServer;
  before(async () => void (s = await startServer()));
  after(() => s.close());

  test('the token is never in the response body, and the cookie is locked down', async () => {
    const tab = Client.browser(s);
    const { pending } = (await tab.post('/v1/auth/signup', { email: 'web@example.com', password: PASSWORD, acceptTerms: true })).body;
    const res = await s.app.inject({
      method: 'POST',
      url: '/v1/auth/verify-email',
      headers: { origin: WEB, 'content-type': 'application/json' },
      payload: JSON.stringify({ email: 'web@example.com', code: codeFor(s, 'web@example.com'), pending, device: device(1, 'web'), transport: 'cookie' }),
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().refreshToken, undefined);
    const setCookie = String(res.headers['set-cookie']);
    assert.match(setCookie, /^apc_rt=apr1\./);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    assert.match(setCookie, /Path=\/v1\/auth/);
  });

  test('only our own web app can use the cookie', async () => {
    const tab = await signUp(s, 'tab@example.com', { client: Client.browser(s), transport: 'cookie', device: device(2, 'web') });
    assert.ok(tab.cookies.apc_rt);
    assert.equal(tab.refreshToken, undefined);

    const ok = await tab.post<AuthResponse>('/v1/auth/refresh');
    assert.equal(ok.status, 200);
    assert.equal(ok.body.refreshToken, undefined);

    // Another site making the visitor's browser call us (the cookie would ride along):
    const evil = new Client(s, { origin: 'https://evil.example', 'x-applycator-client': 'web' });
    evil.cookies = { ...tab.cookies };
    assert.equal((await evil.post('/v1/auth/refresh')).status, 403);
    // A plain cross-site form post cannot add our custom header:
    const form = new Client(s, { origin: WEB });
    form.cookies = { ...tab.cookies };
    assert.equal((await form.post('/v1/auth/refresh')).status, 403);
    assert.equal((await form.post('/v1/auth/logout')).status, 403);
    // The real tab is unaffected.
    assert.equal((await tab.post('/v1/auth/refresh')).status, 200);
  });

  test('a cookie token that shows up outside the cookie ends the session', async () => {
    const tab = await signUp(s, 'copied@example.com', { client: Client.browser(s), transport: 'cookie', device: device(3, 'web') });
    const copied = tab.cookies.apc_rt;
    const thief = new Client(s);
    assert.equal((await thief.post('/v1/auth/refresh', { refreshToken: copied })).status, 401);
    assert.equal((await tab.post('/v1/auth/refresh')).status, 401);
    assert.equal(tab.cookies.apc_rt, undefined, 'the dead cookie is cleared');
  });

  test('signing out clears the cookie', async () => {
    const tab = await signUp(s, 'out@example.com', { client: Client.browser(s), transport: 'cookie', device: device(4, 'web') });
    assert.equal((await tab.post('/v1/auth/logout')).status, 204);
    assert.equal(tab.cookies.apc_rt, undefined);
    assert.equal((await tab.get('/v1/account')).status, 401);
  });
});

describe('forgotten password', () => {
  let s: TestServer;
  before(async () => void (s = await startServer()));
  after(() => s.close());

  test('an emailed code sets a new password and signs out every device', async () => {
    const phone = await signUp(s, 'forgot@example.com');
    const laptop = await signIn(s, 'forgot@example.com', 2);

    const c = new Client(s);
    assert.equal((await c.post('/v1/auth/password/forgot', { email: 'forgot@example.com' })).status, 204);
    const code = codeFor(s, 'forgot@example.com');
    assert.equal(code.length, 8);

    const weak = await c.post('/v1/auth/password/reset', { email: 'forgot@example.com', code, newPassword: 'short' });
    assert.equal(weak.body.error.code, 'weak_password');
    assert.equal((await c.post('/v1/auth/password/reset', { email: 'forgot@example.com', code, newPassword: 'a-brand-new-password-7' })).status, 204);

    assert.equal((await phone.get('/v1/account')).status, 401);
    assert.equal((await laptop.post('/v1/auth/refresh', { refreshToken: laptop.refreshToken })).status, 401);
    assert.equal((await c.post('/v1/auth/login', { email: 'forgot@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 401);
    assert.equal((await c.post('/v1/auth/login', { email: 'forgot@example.com', password: 'a-brand-new-password-7', device: device(), transport: 'body' })).status, 200);
    assert.match(s.mailer.latest('forgot@example.com')!.subject, /New sign-in|password was changed/);
    // The code cannot be used a second time.
    assert.equal((await c.post('/v1/auth/password/reset', { email: 'forgot@example.com', code, newPassword: 'yet-another-password-8' })).status, 400);
  });

  test('asking for an unknown address sends nothing and answers the same', async () => {
    const before = s.mailer.outbox.length;
    const res = await new Client(s).post('/v1/auth/password/forgot', { email: 'nobody@example.com' });
    assert.equal(res.status, 204);
    assert.equal(s.mailer.outbox.length, before);
    const reset = await new Client(s).post('/v1/auth/password/reset', { email: 'nobody@example.com', code: '12345678', newPassword: 'a-brand-new-password-7' });
    assert.equal(reset.status, 400);
    assert.equal(reset.body.error.code, 'invalid_code');
  });
});
