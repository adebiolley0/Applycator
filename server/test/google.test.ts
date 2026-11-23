import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';
import type { AuthResponse } from '../../shared/protocol.ts';
import { pkceChallenge, randomToken } from '../src/crypto.ts';
import { startFakeGoogle, type FakeGoogle } from './fake-google.ts';
import { Client, PASSWORD, WEB, device, signUp, startServer, type Reply, type TestServer } from './helpers.ts';

/** The query string the app receives when the browser comes back from Google. */
function returned(reply: Reply): { base: string; params: URLSearchParams } {
  assert.equal(reply.status, 302, `expected a redirect, got ${reply.status} ${JSON.stringify(reply.body)}`);
  const location = reply.location!;
  const at = location.lastIndexOf('?');
  return { base: location.slice(0, at), params: new URLSearchParams(location.slice(at + 1)) };
}

/** Walks one browser through "Continue with Google" up to the point where the app gets its ticket. */
async function throughGoogle(s: TestServer, browser: Client, options: { platform?: string; startUrl?: string } = {}) {
  const verifier = randomToken(32);
  const platform = options.platform ?? 'web';
  const start = await browser.get(options.startUrl ?? `/v1/auth/google/start?platform=${platform}&challenge=${pkceChallenge(verifier)}&origin=${encodeURIComponent(WEB)}`);
  if (start.status !== 302 || !start.location!.includes('/authorize')) return { verifier, start, back: start };
  const consent = await fetch(start.location!, { redirect: 'manual' });
  assert.equal(consent.status, 302, await consent.text());
  const callback = new URL(consent.headers.get('location')!);
  assert.equal(callback.origin + callback.pathname, `${s.config.publicUrl}/v1/auth/google/callback`);
  const back = await browser.get(callback.pathname + callback.search);
  return { verifier, start, back, callback };
}

async function signInWithGoogle(s: TestServer, n = 1): Promise<{ client: Client; auth: AuthResponse }> {
  const browser = new Client(s);
  const { verifier, back } = await throughGoogle(s, browser);
  const { params } = returned(back);
  assert.equal(params.get('error'), null);
  const exchanged = await browser.post<AuthResponse>('/v1/auth/exchange', { ticket: params.get('ticket'), verifier, device: device(n, 'web'), transport: 'body' });
  assert.equal(exchanged.status, 200, JSON.stringify(exchanged.body));
  browser.adopt(exchanged.body);
  return { client: browser, auth: exchanged.body };
}

describe('sign in with Google', () => {
  let google: FakeGoogle;
  let s: TestServer;
  before(async () => {
    google = await startFakeGoogle();
    s = await startServer({ google: { clientId: google.clientId, clientSecret: google.clientSecret, issuer: google.issuer } });
  });
  after(async () => {
    await s.close();
    await google.close();
  });
  afterEach(() => {
    google.tamper = {};
    google.deny = false;
  });

  test('the server says whether Google sign-in is available', async () => {
    assert.equal((await new Client(s).get('/v1/info')).body.google.enabled, true);
  });

  test('a first Google sign-in creates a confirmed account without a password', async () => {
    google.person = { sub: 'g-new', email: 'New.Person@gmail.com', email_verified: true, name: 'New Person' };
    const browser = new Client(s);
    const { verifier, start, back } = await throughGoogle(s, browser);

    // What we ask Google for:
    const asked = new URL(start.location!).searchParams;
    assert.equal(asked.get('redirect_uri'), 'http://localhost:8787/v1/auth/google/callback');
    assert.equal(asked.get('scope'), 'openid email profile');
    assert.equal(asked.get('response_type'), 'code');
    assert.equal(asked.get('code_challenge_method'), 'S256');
    assert.ok(asked.get('state')!.length >= 40 && asked.get('nonce')!.length >= 20);

    const { base, params } = returned(back);
    assert.equal(base, `${WEB}/#/auth/callback`);
    assert.deepEqual([...params.keys()], ['ticket']);
    assert.equal(back.headers['cache-control'], 'no-store');

    const exchanged = await browser.post<AuthResponse>('/v1/auth/exchange', { ticket: params.get('ticket'), verifier, device: device(1, 'web'), transport: 'body' });
    assert.equal(exchanged.status, 200);
    assert.equal(exchanged.body.isNewUser, true);
    assert.deepEqual(
      { email: exchanged.body.user.email, emailVerified: exchanged.body.user.emailVerified, name: exchanged.body.user.name, hasPassword: exchanged.body.user.hasPassword, google: exchanged.body.user.google },
      { email: 'new.person@gmail.com', emailVerified: true, name: 'New Person', hasPassword: false, google: { linked: true, email: 'new.person@gmail.com' } },
    );
    // The code was exchanged with our client secret and the PKCE verifier.
    const tokenRequest = google.tokenRequests.at(-1)!;
    assert.equal(tokenRequest.get('client_secret'), google.clientSecret);
    assert.ok(tokenRequest.get('code_verifier')!.length >= 43);

    // Signing in again finds the same account.
    const again = await signInWithGoogle(s, 1);
    assert.equal(again.auth.user.id, exchanged.body.user.id);
    assert.equal(again.auth.isNewUser, undefined);
  });

  test('the phone apps come back through their own link', async () => {
    google.person = { sub: 'g-phone', email: 'phone@gmail.com', email_verified: true, name: 'Phone User' };
    const browser = new Client(s);
    const { back } = await throughGoogle(s, browser, { platform: 'ios' });
    const { base, params } = returned(back);
    assert.equal(base, 'applycator://auth/callback');
    assert.ok(params.get('ticket'));
  });

  test('the ticket is useless without the secret the app kept, works once, and expires', async () => {
    google.person = { sub: 'g-ticket', email: 'ticket@gmail.com', email_verified: true, name: 'T' };
    const a = await throughGoogle(s, new Client(s));
    const ticketA = returned(a.back).params.get('ticket');
    // Someone who only saw the redirect address:
    const stolen = await new Client(s).post('/v1/auth/exchange', { ticket: ticketA, verifier: randomToken(32), device: device(), transport: 'body' });
    assert.equal(stolen.status, 400);
    // ...and that failed attempt used the ticket up, so even the right secret is now refused.
    assert.equal((await new Client(s).post('/v1/auth/exchange', { ticket: ticketA, verifier: a.verifier, device: device(), transport: 'body' })).status, 400);

    const b = await throughGoogle(s, new Client(s));
    const ticketB = returned(b.back).params.get('ticket');
    assert.equal((await new Client(s).post('/v1/auth/exchange', { ticket: ticketB, verifier: b.verifier, device: device(), transport: 'body' })).status, 200);
    assert.equal((await new Client(s).post('/v1/auth/exchange', { ticket: ticketB, verifier: b.verifier, device: device(), transport: 'body' })).status, 400);

    const c = await throughGoogle(s, new Client(s));
    s.advance(3 * 60_000);
    assert.equal((await new Client(s).post('/v1/auth/exchange', { ticket: returned(c.back).params.get('ticket'), verifier: c.verifier, device: device(), transport: 'body' })).status, 400);
  });

  test('a callback only works in the browser that started it, and only once', async () => {
    google.person = { sub: 'g-csrf', email: 'csrf@gmail.com', email_verified: true, name: 'C' };
    // An attacker starts a sign-in with their own Google account and plants the callback link in the victim's browser.
    const attacker = new Client(s);
    const verifier = randomToken(32);
    const start = await attacker.get(`/v1/auth/google/start?platform=web&challenge=${pkceChallenge(verifier)}&origin=${encodeURIComponent(WEB)}`);
    const consent = await fetch(start.location!, { redirect: 'manual' });
    const callback = new URL(consent.headers.get('location')!);

    const victim = new Client(s);
    const planted = await victim.get(callback.pathname + callback.search);
    assert.equal(returned(planted).params.get('error'), 'state_mismatch');
    assert.equal(returned(planted).params.get('ticket'), null);

    // The attempt is spent: the attacker's own browser cannot finish it either.
    const replay = await attacker.get(callback.pathname + callback.search);
    assert.equal(replay.status, 400);
    assert.match(String(replay.body), /expired or was already used/);
    // Unknown state values end the same way.
    assert.equal((await victim.get('/v1/auth/google/callback?code=x&state=made-up')).status, 400);
  });

  test('pressing Cancel at Google returns to the app without an account', async () => {
    google.deny = true;
    const { back } = await throughGoogle(s, new Client(s));
    assert.equal(returned(back).params.get('error'), 'access_denied');
  });

  test('ID tokens that are not exactly right are refused', async () => {
    google.person = { sub: 'g-tamper', email: 'tamper@gmail.com', email_verified: true, name: 'T' };
    const cases: [string, FakeGoogle['tamper']][] = [
      ['signed with a different key', { wrongKey: true }],
      ['not signed at all', { alg: 'none' }],
      ['signed with a shared secret instead of Google\'s key', { alg: 'HS256' }],
      ['issued for another app', { audience: 'someone-elses-client-id' }],
      ['issued by someone else', { issuer: 'https://evil.example' }],
      ['belonging to a different sign-in attempt', { nonce: 'replayed-nonce' }],
      ['expired', { expired: true }],
    ];
    for (const [what, tamper] of cases) {
      google.tamper = tamper;
      const { back } = await throughGoogle(s, new Client(s));
      assert.equal(returned(back).params.get('error'), 'google_failed', what);
    }
    assert.equal(s.ctx.db.get("SELECT 1 FROM users WHERE email = 'tamper@gmail.com'"), undefined, 'no account was created');

    google.tamper = {};
    google.person = { sub: 'g-unverified', email: 'unverified@example.org', email_verified: false, name: 'U' };
    const { back } = await throughGoogle(s, new Client(s));
    assert.equal(returned(back).params.get('error'), 'email_unverified');
  });

  test('a Google sign-in with the address of an existing account joins that account', async () => {
    const existing = await signUp(s, 'both@gmail.com');
    const id = (await existing.get('/v1/account')).body.user.id;
    google.person = { sub: 'g-both', email: 'both@gmail.com', email_verified: true, name: 'Both Ways' };
    const { auth } = await signInWithGoogle(s, 5);
    assert.equal(auth.user.id, id);
    assert.equal(auth.user.hasPassword, true, 'the confirmed password is kept');
    assert.equal(auth.user.google.linked, true);
    assert.ok(s.mailer.outbox.some((m) => m.to === 'both@gmail.com' && /Google sign-in was added/.test(m.subject)));
    // The password session keeps working.
    assert.equal((await existing.get('/v1/account')).status, 200);
  });

  test('Google is only believed about addresses it answers for: Gmail and Google Workspace', async () => {
    // A Google account can be registered with any address. Google checked that address once,
    // but does not run the mailbox, so it cannot say who owns it today.
    const owner = await signUp(s, 'person@company.example');
    google.person = { sub: 'g-somebody-else', email: 'person@company.example', email_verified: true, name: 'Not The Owner' };
    const refused = await throughGoogle(s, new Client(s));
    assert.equal(returned(refused.back).params.get('error'), 'email_not_vouched');
    assert.equal(returned(refused.back).params.get('ticket'), null);
    assert.equal((await owner.get('/v1/account')).body.user.google.linked, false, 'nothing was attached to the existing account');

    // Nor is an account created for such an address, where it could lie in wait for the real owner.
    google.person = { sub: 'g-squatter', email: 'future.user@company.example', email_verified: true, name: 'Squatter' };
    assert.equal(returned((await throughGoogle(s, new Client(s))).back).params.get('error'), 'email_not_vouched');
    assert.equal(s.ctx.db.get("SELECT 1 FROM users WHERE email = 'future.user@company.example'"), undefined);

    // A Google Workspace account says which organisation it belongs to, and is accepted.
    google.person = { sub: 'g-workspace', email: 'colleague@company.example', email_verified: true, name: 'Colleague', hd: 'company.example' };
    const { auth } = await signInWithGoogle(s, 7);
    assert.equal(auth.user.email, 'colleague@company.example');

    // The owner can still connect that first Google account themselves, signed in, from settings.
    google.person = { sub: 'g-somebody-else', email: 'person@company.example', email_verified: true, name: 'The Owner After All' };
    const verifier = randomToken(32);
    const intent = await owner.post('/v1/account/google/link', { platform: 'web', challenge: pkceChallenge(verifier), origin: WEB });
    const start = new URL(intent.body.url);
    const linked = await throughGoogle(s, new Client(s), { startUrl: start.pathname + start.search });
    assert.equal(returned(linked.back).params.get('linked'), '1');
    assert.equal((await owner.get('/v1/account')).body.user.google.linked, true);
    // ...and from then on signs in with it, because the account is found by Google's identifier, not by the address.
    const { auth: later } = await signInWithGoogle(s, 8);
    assert.equal(later.user.id, (await owner.get('/v1/account')).body.user.id);
  });

  test('an unconfirmed password cannot be used to hijack a later Google account', async () => {
    // Someone registers the victim's address with a password they know, and never confirms it.
    await new Client(s).post('/v1/auth/signup', { email: 'victim@gmail.com', password: 'attacker-knows-this-1', acceptTerms: true });
    // Later the real owner signs in with Google.
    google.person = { sub: 'g-victim', email: 'victim@gmail.com', email_verified: true, name: 'Victim' };
    const { auth } = await signInWithGoogle(s, 6);
    assert.equal(auth.user.hasPassword, false, 'the planted password was removed');
    const attempt = await new Client(s).post('/v1/auth/login', { email: 'victim@gmail.com', password: 'attacker-knows-this-1', device: device(9), transport: 'body' });
    assert.equal(attempt.status, 401);
    assert.ok(s.ctx.db.get("SELECT 1 FROM audit_log WHERE event = 'account_recovered_via_google'"));
  });

  test('a disabled account cannot get in through Google', async () => {
    google.person = { sub: 'g-disabled', email: 'disabled@gmail.com', email_verified: true, name: 'D' };
    await signInWithGoogle(s, 1);
    s.ctx.db.run("UPDATE users SET status = 'disabled' WHERE email = 'disabled@gmail.com'");
    const { back } = await throughGoogle(s, new Client(s));
    assert.equal(returned(back).params.get('error'), 'account_disabled');
  });

  test('the return address cannot be pointed somewhere else', async () => {
    const res = await new Client(s).get(`/v1/auth/google/start?platform=web&challenge=${pkceChallenge('x'.repeat(43))}&origin=${encodeURIComponent('https://evil.example')}`);
    assert.equal(res.status, 400);
    assert.equal((await new Client(s).get('/v1/auth/google/start?platform=web&challenge=too-short')).status, 400);
  });

  test('Google sign-in can be added to and removed from an account in settings', async () => {
    const user = await signUp(s, 'settings@example.com');
    google.person = { sub: 'g-settings', email: 'my.google@gmail.com', email_verified: true, name: 'S' };

    const verifier = randomToken(32);
    const intent = await user.post('/v1/account/google/link', { platform: 'web', challenge: pkceChallenge(verifier), origin: WEB });
    assert.equal(intent.status, 200);
    const startUrl = new URL(intent.body.url);
    assert.equal(startUrl.origin, 'http://localhost:8787');

    // The link is opened by plain navigation (no access token), in the user's browser.
    const browser = new Client(s);
    const { back } = await throughGoogle(s, browser, { startUrl: startUrl.pathname + startUrl.search });
    assert.equal(returned(back).params.get('linked'), '1');
    const me = (await user.get('/v1/account')).body.user;
    assert.deepEqual(me.google, { linked: true, email: 'my.google@gmail.com' });
    assert.equal(me.email, 'settings@example.com', 'the account keeps its own address');

    // The link works once.
    const reused = await new Client(s).get(startUrl.pathname + startUrl.search);
    assert.equal(returned(reused).params.get('error'), 'state_mismatch');

    // Now Google signs in to this account.
    const viaGoogle = await signInWithGoogle(s, 8);
    assert.equal(viaGoogle.auth.user.id, me.id);

    // The same Google account cannot be attached to a second Applycator account.
    const other = await signUp(s, 'other@example.com');
    const v2 = randomToken(32);
    const intent2 = await other.post('/v1/account/google/link', { platform: 'web', challenge: pkceChallenge(v2), origin: WEB });
    const url2 = new URL(intent2.body.url);
    const second = await throughGoogle(s, new Client(s), { startUrl: url2.pathname + url2.search });
    assert.equal(returned(second.back).params.get('error'), 'google_in_use');

    assert.equal((await user.delete('/v1/account/google')).status, 204);
    assert.equal((await user.get('/v1/account')).body.user.google.linked, false);
    assert.equal((await new Client(s).post('/v1/account/google/link', { platform: 'web', challenge: pkceChallenge(v2) })).status, 401);
  });

  test('an account that only has Google cannot remove it, and can add a password after a recent sign-in', async () => {
    google.person = { sub: 'g-only', email: 'only.google@gmail.com', email_verified: true, name: 'Only' };
    const { client } = await signInWithGoogle(s, 1);
    const cannot = await client.delete('/v1/account/google');
    assert.equal(cannot.status, 409);

    assert.equal((await client.post('/v1/account/password', { newPassword: 'short' })).status, 400);
    assert.equal((await client.post('/v1/account/password', { newPassword: PASSWORD })).status, 204);
    assert.equal((await client.get('/v1/account')).body.user.hasPassword, true);
    assert.equal((await new Client(s).post('/v1/auth/login', { email: 'only.google@gmail.com', password: PASSWORD, device: device(1, 'web'), transport: 'body' })).status, 200);
    assert.equal((await client.delete('/v1/account/google')).status, 204);
  });

  test('without a recent sign-in a Google-only account must sign in again before sensitive changes', async () => {
    google.person = { sub: 'g-old', email: 'old.session@gmail.com', email_verified: true, name: 'Old' };
    const { client } = await signInWithGoogle(s, 1);
    s.advance(16 * 60_000);
    client.adopt((await client.post<AuthResponse>('/v1/auth/refresh', { refreshToken: client.refreshToken })).body);
    const res = await client.post('/v1/account/password', { newPassword: PASSWORD });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'reauth_required');
  });
});

describe('Google sign-in when it is not set up or sign-up is closed', () => {
  test('without credentials the flow reports that plainly', async () => {
    const s = await startServer();
    assert.equal((await new Client(s).get('/v1/info')).body.google.enabled, false);
    const res = await new Client(s).get(`/v1/auth/google/start?platform=ios&challenge=${pkceChallenge('y'.repeat(43))}`);
    assert.equal(res.status, 302);
    assert.equal(res.location, 'applycator://auth/callback?error=google_not_configured');
    const user = await signUp(s, 'nogoogle@example.com');
    assert.equal((await user.post('/v1/account/google/link', { platform: 'ios', challenge: pkceChallenge('y'.repeat(43)) })).body.error.code, 'google_not_configured');
    await s.close();
  });

  test('a closed server lets existing accounts in through Google but creates none', async () => {
    const google = await startFakeGoogle();
    const open = { clientId: google.clientId, clientSecret: google.clientSecret, issuer: google.issuer };
    const s = await startServer({ google: open, signup: { mode: 'allowlist', allowlist: ['owner@gmail.com'] } });

    google.person = { sub: 'g-stranger', email: 'stranger@gmail.com', email_verified: true, name: 'Stranger' };
    assert.equal(returned((await throughGoogle(s, new Client(s))).back).params.get('error'), 'registration_closed');
    google.person = { sub: 'g-owner', email: 'owner@gmail.com', email_verified: true, name: 'Owner' };
    assert.ok(returned((await throughGoogle(s, new Client(s))).back).params.get('ticket'));

    await s.close();
    await google.close();
  });

  test('if Google cannot be reached the app is told, not left hanging', async () => {
    const s = await startServer({ google: { clientId: 'x', clientSecret: 'y', issuer: 'http://127.0.0.1:9' } });
    const res = await new Client(s).get(`/v1/auth/google/start?platform=web&challenge=${pkceChallenge('z'.repeat(43))}&origin=${encodeURIComponent(WEB)}`);
    assert.equal(returned(res).params.get('error'), 'google_failed');
    await s.close();
  });
});
