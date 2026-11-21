import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import type { AuthResponse, PushResponse } from '../../shared/protocol.ts';
import { runMaintenance } from '../src/jobs.ts';
import { Client, PASSWORD, codeFor, device, signIn, signUp, startServer, unzip, type TestServer } from './helpers.ts';

const DAY = 86_400_000;

describe('account management', () => {
  let s: TestServer;
  before(async () => void (s = await startServer()));
  after(() => s.close());

  test('the name can be changed', async () => {
    const c = await signUp(s, 'name@example.com');
    const res = await c.patch('/v1/account', { name: '  Grace Hopper ' });
    assert.equal(res.body.user.name, 'Grace Hopper');
  });

  test('changing the password needs the current one and signs out other devices', async () => {
    const phone = await signUp(s, 'pw@example.com');
    const laptop = await signIn(s, 'pw@example.com', 2);

    const missing = await phone.post('/v1/account/password', { newPassword: 'a-new-long-password-1' });
    assert.equal(missing.body.error.code, 'reauth_required');
    const wrong = await phone.post('/v1/account/password', { currentPassword: 'not-it-at-all', newPassword: 'a-new-long-password-1' });
    assert.equal(wrong.status, 403);
    assert.equal(wrong.body.error.code, 'invalid_credentials');
    const weak = await phone.post('/v1/account/password', { currentPassword: PASSWORD, newPassword: 'pw@example.com' });
    assert.equal(weak.body.error.code, 'weak_password');

    assert.equal((await phone.post('/v1/account/password', { currentPassword: PASSWORD, newPassword: 'a-new-long-password-1' })).status, 204);
    assert.equal((await phone.get('/v1/account')).status, 200, 'this device stays signed in');
    assert.equal((await laptop.get('/v1/account')).status, 401, 'the other device is signed out');
    assert.match(s.mailer.latest('pw@example.com')!.subject, /password was changed/);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'pw@example.com', password: 'a-new-long-password-1', device: device(), transport: 'body' })).status, 200);
  });

  test('a stolen session cannot guess the password with many requests at once', async () => {
    const c = await signUp(s, 'reauth-burst@example.com');
    // Thirty attempts to change the password at the same moment, the last one with the right current password.
    const results = await Promise.all(
      Array.from({ length: 30 }, (_, i) => c.post('/v1/account/password', { currentPassword: i === 29 ? PASSWORD : `guess-number-${i}-wrong`, newPassword: 'taken-over-password-77' })),
    );
    assert.equal(results.filter((r) => r.status === 403 && r.body.error.code === 'invalid_credentials').length, 5);
    assert.equal(results.filter((r) => r.status === 429).length, 25);
    assert.equal(results.filter((r) => r.status === 204).length, 0, 'the password was not changed');
    s.advance(61_000);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'reauth-burst@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 200);
  });

  test('guessing the current password locks the address like failed sign-ins do', async () => {
    const c = await signUp(s, 'guess-pw@example.com');
    for (let i = 0; i < 5; i++) await c.post('/v1/account/password', { currentPassword: `wrong-guess-${i}`, newPassword: 'a-new-long-password-1' });
    const locked = await c.post('/v1/account/password', { currentPassword: PASSWORD, newPassword: 'a-new-long-password-1' });
    assert.equal(locked.status, 429);
    assert.equal(locked.body.error.code, 'account_locked');
  });

  test('the email address changes only after the new one is confirmed', async () => {
    const c = await signUp(s, 'old@example.com');
    const other = await signIn(s, 'old@example.com', 2);
    assert.equal((await c.post('/v1/account/email', { newEmail: 'new@example.com' })).body.error.code, 'reauth_required');
    const asked = await c.post('/v1/account/email', { newEmail: 'New@Example.com', currentPassword: PASSWORD });
    assert.equal(asked.status, 202);
    assert.equal((await c.get('/v1/account')).body.user.email, 'old@example.com', 'nothing changes yet');

    assert.equal((await c.post('/v1/account/email/confirm', { code: '000000' })).status, 400);
    const done = await c.post('/v1/account/email/confirm', { code: codeFor(s, 'new@example.com') });
    assert.equal(done.status, 200);
    assert.equal(done.body.user.email, 'new@example.com');
    assert.match(s.mailer.latest('old@example.com')!.subject, /email address was changed/);
    assert.equal((await other.get('/v1/account')).status, 401);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'old@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 401);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'new@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 200);
  });

  test('an address that belongs to someone else cannot be taken, and the answer does not say why', async () => {
    await signUp(s, 'occupied@example.com');
    const c = await signUp(s, 'wants@example.com');
    const before = s.mailer.outbox.length;
    const res = await c.post('/v1/account/email', { newEmail: 'occupied@example.com', currentPassword: PASSWORD });
    assert.equal(res.status, 202);
    assert.equal(s.mailer.outbox.length, before, 'no code is sent');
  });

  test('devices can be listed and signed out one by one or all at once', async () => {
    const phone = await signUp(s, 'devices@example.com');
    const laptop = await signIn(s, 'devices@example.com', 2);
    const tablet = await signIn(s, 'devices@example.com', 3);

    const list = (await phone.get('/v1/account/sessions')).body.sessions;
    assert.equal(list.length, 3);
    assert.deepEqual(list.filter((x: any) => x.current).map((x: any) => x.deviceName), ['Test device 1']);
    assert.ok(list.every((x: any) => x.platform === 'ios' && x.createdAt && x.lastUsedAt));

    const laptopId = list.find((x: any) => x.deviceName === 'Test device 2').id;
    assert.equal((await phone.delete(`/v1/account/sessions/${laptopId}`)).status, 204);
    assert.equal((await laptop.get('/v1/account')).status, 401);
    assert.equal((await tablet.get('/v1/account')).status, 200);

    assert.deepEqual((await phone.post('/v1/account/sessions/revoke-others')).body, { revoked: 1 });
    assert.equal((await tablet.get('/v1/account')).status, 401);
    assert.equal((await phone.get('/v1/account')).status, 200);
    assert.equal((await phone.get('/v1/account/sessions')).body.sessions.length, 1);

    // Someone else's session id is treated as unknown.
    const stranger = await signUp(s, 'not-devices@example.com');
    const mine = (await phone.get('/v1/account/sessions')).body.sessions[0].id;
    assert.equal((await stranger.delete(`/v1/account/sessions/${mine}`)).status, 404);
    assert.equal((await phone.get('/v1/account')).status, 200);
  });

  test('the owner can see what happened on their account, and only theirs', async () => {
    const c = await signUp(s, 'log@example.com');
    await new Client(s).post('/v1/auth/login', { email: 'log@example.com', password: 'a-wrong-password-99', device: device(), transport: 'body' });
    await c.patch('/v1/account', { name: 'Logged' });
    const events = (await c.get('/v1/account/activity')).body.events;
    const names = events.map((e: any) => e.event);
    for (const expected of ['Account created', 'Email address confirmed', 'Signed in', 'Failed sign-in attempt', 'Profile updated']) {
      assert.ok(names.includes(expected), `${expected} is listed`);
    }
    assert.ok(events.every((e: any) => !JSON.stringify(e).includes(PASSWORD)));
    const stranger = await signUp(s, 'other-log@example.com');
    const theirs = (await stranger.get('/v1/account/activity')).body.events;
    assert.ok(theirs.every((e: any) => e.event !== 'Profile updated'));
  });
});

describe('your data: export and deletion', () => {
  let s: TestServer;
  before(async () => void (s = await startServer()));
  after(() => s.close());

  test('the export contains the profile, the activity log, every record and every file', async () => {
    const c = await signUp(s, 'export@example.com');
    const pdf = Buffer.from('%PDF pretend cv contents');
    await c.put('/v1/blobs/documents/doc-1', pdf, { 'content-type': 'application/octet-stream' });
    await c.post<PushResponse>('/v1/sync/push', {
      deviceId: 'device-1-abcdefgh',
      changes: [
        { op: 'put', collection: 'documents', id: 'doc-1', base: 0, fields: null, data: { id: 'doc-1', name: 'My CV (2026).pdf', kind: 'cv' } },
        { op: 'put', collection: 'entries', id: 'e1', base: 0, fields: null, data: { id: 'e1', type: 'skill', title: 'Python' } },
        { op: 'put', collection: 'entries', id: 'e2', base: 0, fields: null, data: { id: 'e2', type: 'skill', title: 'Removed later' } },
        { op: 'delete', collection: 'entries', id: 'e2', base: 3 },
      ],
    });

    const res = await c.get('/v1/account/export');
    assert.equal(res.status, 200);
    assert.equal(res.headers['content-type'], 'application/zip');
    assert.match(String(res.headers['content-disposition']), /applycator-export-\d{4}-\d{2}-\d{2}\.zip/);
    const files = await unzip(res.raw);
    assert.deepEqual([...files.keys()].sort(), ['README.txt', 'account.json', 'activity.json', 'data/documents.json', 'data/entries.json', 'files/documents/doc-1-My CV _2026_.pdf']);

    const account = JSON.parse(files.get('account.json')!.toString());
    assert.equal(account.profile.email, 'export@example.com');
    assert.equal(account.terms.version, 'test-1');
    assert.equal(account.devices.length, 1);
    assert.ok(!files.get('account.json')!.toString().includes('argon2'), 'no password hash in the export');
    assert.deepEqual(JSON.parse(files.get('data/entries.json')!.toString()), [{ id: 'e1', type: 'skill', title: 'Python' }]);
    assert.deepEqual(files.get('files/documents/doc-1-My CV _2026_.pdf'), pdf);
    assert.ok(JSON.parse(files.get('activity.json')!.toString()).some((e: any) => e.event === 'export'));
    assert.equal((await new Client(s).get('/v1/account/export')).status, 401);
  });

  test('deleting the account needs the password and the word DELETE, then erases everything', async () => {
    const c = await signUp(s, 'erase@example.com');
    const second = await signIn(s, 'erase@example.com', 2);
    const userId = (await c.get('/v1/account')).body.user.id;
    await c.put('/v1/blobs/documents/d1', Buffer.from('file'), { 'content-type': 'application/octet-stream' });
    await c.post('/v1/sync/push', { deviceId: 'device-1-abcdefgh', changes: [{ op: 'put', collection: 'notes', id: 'n1', base: 0, fields: null, data: { id: 'n1', text: 'private' } }] });
    const folder = path.join(s.config.dataDir, 'blobs', userId);
    assert.ok(existsSync(folder));

    assert.equal((await c.post('/v1/account/delete', { confirm: 'delete', currentPassword: PASSWORD })).status, 400);
    assert.equal((await c.post('/v1/account/delete', { confirm: 'DELETE' })).body.error.code, 'reauth_required');
    assert.equal((await c.post('/v1/account/delete', { confirm: 'DELETE', currentPassword: 'wrong-password-1' })).status, 403);
    assert.equal((await c.get('/v1/account')).status, 200, 'still there after failed attempts');

    assert.equal((await c.post('/v1/account/delete', { confirm: 'DELETE', currentPassword: PASSWORD })).status, 204);

    for (const table of ['users', 'identities', 'sessions', 'email_codes', 'records', 'blobs']) {
      const where = table === 'users' ? 'id' : 'user_id';
      assert.equal(s.ctx.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where} = ?`, userId)!.n, 0, table);
    }
    assert.ok(!existsSync(folder), 'files are removed from disk');
    assert.equal(s.ctx.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM audit_log WHERE user_id = ?', userId)!.n, 0, 'the activity log is erased too');
    const trace = s.ctx.db.all<{ detail: string }>("SELECT detail FROM audit_log WHERE event = 'account_deleted'");
    assert.equal(trace.length, 1);
    assert.ok(!trace[0].detail.includes(userId) && !trace[0].detail.includes('erase@example.com'), 'what remains does not identify the person');

    assert.equal((await c.get('/v1/account')).status, 401);
    assert.equal((await second.post('/v1/auth/refresh', { refreshToken: second.refreshToken })).status, 401);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'erase@example.com', password: PASSWORD, device: device(), transport: 'body' })).status, 401);
    assert.match(s.mailer.latest('erase@example.com')!.subject, /account was deleted/);
    // The address is free again.
    await signUp(s, 'erase@example.com');
  });
});

describe('retention', () => {
  test('sign-ups that are never confirmed, old log entries and expired sessions are removed on schedule', async () => {
    const s = await startServer();
    await new Client(s).post('/v1/auth/signup', { email: 'never@example.com', password: PASSWORD, acceptTerms: true });
    const kept = await signUp(s, 'kept@example.com');
    const second = await signIn(s, 'kept@example.com', 2);
    await second.post('/v1/auth/logout', { refreshToken: second.refreshToken });

    assert.deepEqual(runMaintenance(s.ctx), { expiredCodes: 0, expiredSessions: 0, unverifiedAccounts: 0, auditEntries: 0, tombstones: 0, orphanFiles: 0 });

    s.advance(8 * DAY);
    let report = runMaintenance(s.ctx);
    assert.equal(report.unverifiedAccounts, 1);
    assert.equal(s.ctx.db.get("SELECT 1 FROM users WHERE email = 'never@example.com'"), undefined);
    assert.ok(s.ctx.db.get("SELECT 1 FROM users WHERE email = 'kept@example.com'"));
    assert.ok(report.expiredCodes >= 1);

    s.advance(25 * DAY);
    report = runMaintenance(s.ctx);
    assert.equal(report.expiredSessions, 1, 'the signed-out session is dropped a month later');

    const before = s.ctx.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM audit_log')!.n;
    assert.ok(before > 3);
    s.advance(160 * DAY);
    report = runMaintenance(s.ctx);
    assert.equal(report.auditEntries, before);
    assert.equal(s.ctx.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM audit_log')!.n, 0);
    void kept;
    await s.close();
  });

  test('a session that keeps being used survives the clean-up', async () => {
    const s = await startServer();
    const c = await signUp(s, 'active@example.com');
    for (let i = 0; i < 4; i++) {
      s.advance(20 * DAY);
      c.adopt((await c.post<AuthResponse>('/v1/auth/refresh', { refreshToken: c.refreshToken })).body);
      runMaintenance(s.ctx);
    }
    assert.equal((await c.get('/v1/account')).status, 200);
    await s.close();
  });
});
