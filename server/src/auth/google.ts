import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import type { Ctx } from '../context.ts';
import { hmacHex, pkceChallenge, randomToken, safeEqual } from '../crypto.ts';
import { ApiError } from '../errors.ts';
import { Device, Transport, authResponse, metaOf, parse, requireAuth } from '../http.ts';
import { requestLocale, t, type Locale } from '../i18n/index.ts';
import { mails } from '../mail.ts';
import { startSession } from './routes.ts';
import { revokeAllSessions } from './sessions.ts';
import { createUser, findUserByEmail, findUserById, normalizeEmail, type UserRow } from './users.ts';

/**
 * Sign in with Google (OpenID Connect, authorization code flow with PKCE).
 *
 *   app ──▶ GET /v1/auth/google/start ──302──▶ Google ──302──▶ GET /v1/auth/google/callback
 *                                                                   │ verifies the ID token
 *   app ◀── <return address>?ticket=… ◀──────────────302───────────┘
 *   app ──▶ POST /v1/auth/exchange { ticket, verifier } ──▶ session
 *
 * The ticket is single-use, lives two minutes, and only works together with a secret the app
 * created before starting (`verifier`), so a ticket seen in a URL is useless on its own.
 * The same flow serves the web app and the phone apps (which open the system browser).
 */

interface Discovery {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}

export interface GoogleProfile {
  subject: string;
  email: string;
  emailVerified: boolean;
  /**
   * Whether Google itself answers for this address: a Gmail address, or a Google Workspace
   * account (the `hd` claim). A Google account can also be created with any other address;
   * Google checked that address once, but does not run the mailbox, so it cannot say who owns
   * it today. Such a profile may only be connected by someone already signed in.
   */
  authoritative: boolean;
  name: string;
}

const STATE_TTL_MS = 10 * 60_000;
const TICKET_TTL_MS = 2 * 60_000;
const INTENT_TTL_MS = 5 * 60_000;

export type GoogleFlowError =
  | 'access_denied'
  | 'state_mismatch'
  | 'google_failed'
  | 'email_unverified'
  | 'email_not_vouched'
  | 'registration_closed'
  | 'account_disabled'
  | 'google_in_use'
  | 'already_linked'
  | 'google_not_configured';

class FlowError extends Error {
  readonly reason: GoogleFlowError;
  constructor(reason: GoogleFlowError, message?: string) {
    super(message ?? reason);
    this.reason = reason;
  }
}

export class GoogleClient {
  private ctx: Ctx;
  private cached?: { at: number; discovery: Discovery; jwks: ReturnType<typeof createRemoteJWKSet> };

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  get settings() {
    const google = this.ctx.config.google;
    if (!google) throw new FlowError('google_not_configured');
    return google;
  }

  get redirectUri(): string {
    return `${this.ctx.config.publicUrl}/v1/auth/google/callback`;
  }

  private async provider() {
    const { issuer } = this.settings;
    if (this.cached && Date.now() - this.cached.at < 3_600_000) return this.cached;
    const res = await fetch(`${issuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(10_000), headers: { accept: 'application/json' } });
    if (!res.ok) throw new FlowError('google_failed', `Discovery answered ${res.status}`);
    const discovery = (await res.json()) as Discovery;
    if (discovery.issuer !== issuer) throw new FlowError('google_failed', 'Discovery document is for a different issuer');
    for (const key of ['authorization_endpoint', 'token_endpoint', 'jwks_uri'] as const) {
      const url = new URL(discovery[key]);
      if (this.ctx.config.env === 'production' && url.protocol !== 'https:') throw new FlowError('google_failed', `${key} is not https`);
    }
    this.cached = { at: Date.now(), discovery, jwks: createRemoteJWKSet(new URL(discovery.jwks_uri), { timeoutDuration: 10_000 }) };
    return this.cached;
  }

  async authorizationUrl(input: { state: string; nonce: string; codeChallenge: string }): Promise<string> {
    const { discovery } = await this.provider();
    const url = new URL(discovery.authorization_endpoint);
    url.search = new URLSearchParams({
      client_id: this.settings.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state: input.state,
      nonce: input.nonce,
      code_challenge: input.codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    return url.toString();
  }

  /** Swaps the one-time code for an ID token and checks who signed it, for whom, and for which sign-in attempt. */
  async profileFromCode(code: string, codeVerifier: string, nonce: string): Promise<GoogleProfile> {
    const { discovery, jwks } = await this.provider();
    const { clientId, clientSecret, issuer } = this.settings;
    const res = await fetch(discovery.token_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
        code_verifier: codeVerifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => ({}))) as { id_token?: unknown; error?: unknown };
    if (!res.ok || typeof json.id_token !== 'string') throw new FlowError('google_failed', `Token endpoint answered ${res.status} ${String(json.error ?? '')}`);

    let payload;
    try {
      ({ payload } = await jwtVerify(json.id_token, jwks, {
        // Google signs with RS256. Listing the algorithm rules out unsigned or HMAC-signed tokens.
        algorithms: ['RS256'],
        issuer: [issuer, issuer.replace(/^https:\/\//, '')],
        audience: clientId,
        clockTolerance: 30,
      }));
    } catch (e) {
      throw new FlowError('google_failed', `ID token rejected: ${e instanceof Error ? e.message : e}`);
    }
    if (typeof payload.nonce !== 'string' || !safeEqual(payload.nonce, nonce)) throw new FlowError('google_failed', 'ID token is for a different sign-in attempt');
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') throw new FlowError('google_failed', 'ID token has no subject or email');
    const email = normalizeEmail(payload.email);
    return {
      subject: payload.sub,
      email,
      emailVerified: payload.email_verified === true || payload.email_verified === 'true',
      authoritative: /@(gmail|googlemail)\.com$/.test(email) || (typeof payload.hd === 'string' && payload.hd.length > 0),
      name: typeof payload.name === 'string' ? payload.name : '',
    };
  }
}

const b64url43 = z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'field.sha256');

export function googleRoutes(app: FastifyInstance, ctx: Ctx): void {
  const { config, db } = ctx;
  const client = new GoogleClient(ctx);
  const lookup = (kind: string, value: string) => hmacHex(ctx.keys.lookup, `${kind}|${value}`);
  const cookieName = config.env === 'production' ? '__Secure-apc_oauth' : 'apc_oauth';
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.env === 'production', path: '/v1/auth/google' } as const;

  /** Where the browser is sent after Google: our own web app, or the phone app's link. Never an address from the request. */
  function returnAddress(platform: 'web' | 'ios' | 'android', origin: string | undefined): string {
    if (platform !== 'web') return config.nativeCallbackUrl;
    const chosen = origin ?? config.webOrigins[0];
    if (!config.webOrigins.includes(chosen)) throw new ApiError(400, 'invalid_request', 'error.unknownWebAddress');
    return `${chosen}/#/auth/callback`;
  }

  const backToApp = (reply: FastifyReply, returnTo: string, params: Record<string, string>) => {
    void reply.clearCookie(cookieName, cookieOptions);
    return reply
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .redirect(`${returnTo}?${new URLSearchParams(params).toString()}`, 302);
  };

  /** A page for the browser, in its language. `text` comes from the message catalog, never from the request. */
  const plainPage = (reply: FastifyReply, status: number, locale: Locale, text: string) =>
    reply
      .code(status)
      .type('text/html; charset=utf-8')
      .header('content-language', locale)
      .send(`<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Applycator</title><body style="font: 16px/1.5 system-ui, sans-serif; margin: 15vh auto; max-width: 28rem; padding: 0 1.5rem"><h1 style="font-size: 1.25rem">Applycator</h1><p>${text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</p></body>`);

  // -------------------------------------------------------------------------------------------
  app.get('/v1/auth/google/start', { config: { rateLimit: { max: 30, timeWindow: 600_000 } } }, async (req, reply) => {
    const query = parse(
      z.object({
        platform: z.enum(['web', 'ios', 'android']),
        challenge: b64url43,
        origin: z.string().max(200).optional(),
        intent: z.string().max(100).optional(),
      }),
      req.query,
    );
    const returnTo = returnAddress(query.platform, query.origin);
    if (!config.google) return backToApp(reply, returnTo, { error: 'google_not_configured' });

    const now = ctx.now();
    let mode: 'login' | 'link' = 'login';
    let userId: string | null = null;
    if (query.intent) {
      const intent = db.get<{ user_id: string; expires_at: number }>('SELECT user_id, expires_at FROM link_intents WHERE intent_hash = ?', lookup('intent', query.intent));
      db.run('DELETE FROM link_intents WHERE intent_hash = ?', lookup('intent', query.intent));
      if (!intent || intent.expires_at < now) return backToApp(reply, returnTo, { error: 'state_mismatch' });
      mode = 'link';
      userId = intent.user_id;
    }

    const state = randomToken(32);
    const nonce = randomToken(16);
    const codeVerifier = randomToken(48);
    const browser = randomToken(32);
    let url: string;
    try {
      url = await client.authorizationUrl({ state, nonce, codeChallenge: pkceChallenge(codeVerifier) });
    } catch (e) {
      ctx.log.error({ err: e }, 'Google sign-in could not start');
      return backToApp(reply, returnTo, { error: 'google_failed' });
    }
    db.run(
      `INSERT INTO oauth_states (state_hash, provider, mode, user_id, nonce, code_verifier_sealed, app_challenge, return_to, browser_hash, created_at, expires_at)
       VALUES (?, 'google', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      lookup('state', state),
      mode,
      userId,
      nonce,
      ctx.box.seal(Buffer.from(codeVerifier), 'oauth-state'),
      query.challenge,
      returnTo,
      lookup('browser', browser),
      now,
      now + STATE_TTL_MS,
    );
    // Ties the attempt to this browser, so a callback link cannot be planted in someone else's browser.
    void reply.setCookie(cookieName, browser, { ...cookieOptions, maxAge: STATE_TTL_MS / 1000 });
    return reply.header('cache-control', 'no-store').redirect(url, 302);
  });

  // -------------------------------------------------------------------------------------------
  interface StateRow {
    mode: 'login' | 'link';
    user_id: string | null;
    nonce: string;
    code_verifier_sealed: Uint8Array;
    app_challenge: string;
    return_to: string;
    browser_hash: string;
    expires_at: number;
  }

  app.get('/v1/auth/google/callback', { config: { rateLimit: { max: 30, timeWindow: 600_000 } } }, async (req: FastifyRequest, reply) => {
    const query = parse(z.object({ state: z.string().max(200).optional(), code: z.string().max(2000).optional(), error: z.string().max(200).optional() }), req.query);
    const stateHash = lookup('state', query.state ?? '');
    const state = query.state ? db.get<StateRow>('SELECT * FROM oauth_states WHERE state_hash = ?', stateHash) : undefined;
    db.run('DELETE FROM oauth_states WHERE state_hash = ?', stateHash);
    if (!state || state.expires_at < ctx.now()) {
      return plainPage(reply, 400, requestLocale(req), t(requestLocale(req), 'page.linkExpired'));
    }
    const meta = metaOf(req);
    try {
      const browser = req.cookies[cookieName];
      if (!browser || !safeEqual(lookup('browser', browser), state.browser_hash)) throw new FlowError('state_mismatch');
      if (query.error || !query.code) throw new FlowError('access_denied');

      const profile = await client.profileFromCode(query.code, ctx.box.open(state.code_verifier_sealed, 'oauth-state').toString(), state.nonce);
      if (!profile.emailVerified) throw new FlowError('email_unverified');

      if (state.mode === 'link') {
        linkGoogle(findUserById(ctx, state.user_id ?? '')!, profile, meta);
        return backToApp(reply, state.return_to, { linked: '1' });
      }

      const { user, isNewUser } = resolveUser(profile, meta, requestLocale(req));
      const ticket = randomToken(32);
      db.run(
        'INSERT INTO login_tickets (ticket_hash, user_id, app_challenge, auth_method, is_new_user, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        lookup('ticket', ticket),
        user.id,
        state.app_challenge,
        'google',
        isNewUser ? 1 : 0,
        ctx.now(),
        ctx.now() + TICKET_TTL_MS,
      );
      return backToApp(reply, state.return_to, { ticket });
    } catch (e) {
      const reason: GoogleFlowError = e instanceof FlowError ? e.reason : 'google_failed';
      if (reason === 'google_failed') ctx.log.error({ err: e }, 'Google sign-in failed');
      return backToApp(reply, state.return_to, { error: reason });
    }
  });

  /** Finds or creates the account for a Google profile whose email Google has verified. */
  function resolveUser(profile: GoogleProfile, meta: { ip: string; userAgent: string }, locale: Locale): { user: UserRow; isNewUser: boolean } {
    const now = ctx.now();
    const identity = db.get<{ user_id: string }>("SELECT user_id FROM identities WHERE provider = 'google' AND subject = ?", profile.subject);
    if (identity) {
      const user = findUserById(ctx, identity.user_id)!;
      if (user.status !== 'active') throw new FlowError('account_disabled');
      db.run("UPDATE identities SET last_login_at = ?, email = ? WHERE provider = 'google' AND subject = ?", now, profile.email, profile.subject);
      return { user, isNewUser: false };
    }

    // From here on the account is chosen (or created) by the ADDRESS in the profile, so the
    // address must be one Google answers for. Otherwise whoever once registered a Google account
    // with somebody's address could walk into, or lie in wait for, that person's account here.
    if (!profile.authoritative) throw new FlowError('email_not_vouched');

    const existing = findUserByEmail(ctx, profile.email);
    if (existing) {
      if (existing.status !== 'active') throw new FlowError('account_disabled');
      db.tx(() => {
        if (existing.email_verified_at === null) {
          // Someone signed up with this address but never proved they own it. The Google sign-in does
          // prove it, so that unconfirmed password (possibly set by somebody else) must not survive.
          db.run('UPDATE users SET password_hash = NULL, password_changed_at = NULL, email_verified_at = ?, updated_at = ? WHERE id = ?', now, now, existing.id);
          revokeAllSessions(ctx, existing.id, 'recovered_via_google');
          db.run('UPDATE email_codes SET used_at = ? WHERE user_id = ? AND used_at IS NULL', now, existing.id);
          ctx.audit({ event: 'account_recovered_via_google', userId: existing.id, ...meta });
        }
        db.run("INSERT INTO identities (provider, subject, user_id, email, created_at, last_login_at) VALUES ('google', ?, ?, ?, ?, ?)", profile.subject, existing.id, profile.email, now, now);
      });
      ctx.audit({ event: 'google_linked', userId: existing.id, ...meta, detail: { via: 'sign-in' } });
      ctx.mail(mails.googleLinked(existing, profile.email));
      return { user: findUserById(ctx, existing.id)!, isNewUser: false };
    }

    const { mode, allowlist } = config.signup;
    if (mode === 'closed' || (mode === 'allowlist' && !allowlist.includes(profile.email))) throw new FlowError('registration_closed');
    const user = db.tx(() => {
      // Continuing with Google on the sign-in screen is shown as accepting the terms.
      const created = createUser(ctx, { email: profile.email, passwordHash: null, name: profile.name, verified: true, acceptedTerms: true, locale });
      db.run("INSERT INTO identities (provider, subject, user_id, email, created_at, last_login_at) VALUES ('google', ?, ?, ?, ?, ?)", profile.subject, created.id, profile.email, now, now);
      return created;
    });
    ctx.audit({ event: 'signup', userId: user.id, ...meta, detail: { method: 'google' } });
    return { user, isNewUser: true };
  }

  function linkGoogle(user: UserRow | undefined, profile: GoogleProfile, meta: { ip: string; userAgent: string }): void {
    if (!user || user.status !== 'active') throw new FlowError('account_disabled');
    const now = ctx.now();
    const taken = db.get<{ user_id: string }>("SELECT user_id FROM identities WHERE provider = 'google' AND subject = ?", profile.subject);
    if (taken && taken.user_id !== user.id) throw new FlowError('google_in_use');
    if (taken) return;
    if (db.get("SELECT 1 FROM identities WHERE provider = 'google' AND user_id = ?", user.id)) throw new FlowError('already_linked');
    db.run("INSERT INTO identities (provider, subject, user_id, email, created_at) VALUES ('google', ?, ?, ?, ?)", profile.subject, user.id, profile.email, now);
    ctx.audit({ event: 'google_linked', userId: user.id, ...meta, detail: { via: 'settings' } });
    ctx.mail(mails.googleLinked(user, profile.email));
  }

  // -------------------------------------------------------------------------------------------
  app.post('/v1/auth/exchange', { config: { rateLimit: { max: 30, timeWindow: 600_000 } } }, async (req, reply) => {
    const body = parse(z.object({ ticket: z.string().min(20).max(100), verifier: z.string().min(43).max(128), device: Device, transport: Transport }), req.body);
    const hash = lookup('ticket', body.ticket);
    const ticket = db.get<{ user_id: string; app_challenge: string; auth_method: string; is_new_user: number; expires_at: number }>(
      'SELECT * FROM login_tickets WHERE ticket_hash = ?',
      hash,
    );
    db.run('DELETE FROM login_tickets WHERE ticket_hash = ?', hash);
    const invalid = new ApiError(400, 'invalid_code', 'error.googleAttemptExpired');
    if (!ticket || ticket.expires_at < ctx.now()) throw invalid;
    if (!safeEqual(pkceChallenge(body.verifier), ticket.app_challenge)) throw invalid;
    let user = findUserById(ctx, ticket.user_id);
    if (!user || user.status !== 'active') throw invalid;
    // The account was created from the browser, which may speak another language than the app.
    // The app says which one it uses; that is the account's language from now on.
    if (ticket.is_new_user === 1 && req.headers['accept-language']) {
      db.run('UPDATE users SET locale = ? WHERE id = ?', requestLocale(req), user.id);
      user = findUserById(ctx, user.id)!;
    }

    const tokens = await startSession(ctx, user, { device: body.device, transport: body.transport, authMethod: 'google', meta: metaOf(req), quiet: ticket.is_new_user === 1 });
    return authResponse(ctx, reply, user, tokens, ticket.is_new_user === 1);
  });

  // -------------------------------------------------------------------------------------------
  // Adding / removing Google sign-in for an existing account
  // -------------------------------------------------------------------------------------------
  app.post('/v1/account/google/link', { config: { rateLimit: { max: 10, timeWindow: 600_000 } } }, async (req) => {
    const auth = await requireAuth(ctx, req);
    const body = parse(z.object({ platform: z.enum(['web', 'ios', 'android']), challenge: b64url43, origin: z.string().max(200).optional() }), req.body);
    if (!config.google) throw new ApiError(400, 'google_not_configured', 'error.googleNotConfigured');
    returnAddress(body.platform, body.origin);
    const intent = randomToken(32);
    db.run('INSERT INTO link_intents (intent_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', lookup('intent', intent), auth.userId, ctx.now(), ctx.now() + INTENT_TTL_MS);
    const params = new URLSearchParams({ platform: body.platform, challenge: body.challenge, intent });
    if (body.origin) params.set('origin', body.origin);
    return { url: `${config.publicUrl}/v1/auth/google/start?${params.toString()}` };
  });

  app.delete('/v1/account/google', async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const user = findUserById(ctx, auth.userId)!;
    if (!user.password_hash) throw new ApiError(409, 'conflict', 'error.setPasswordFirst');
    const removed = db.run("DELETE FROM identities WHERE provider = 'google' AND user_id = ?", user.id).changes;
    if (removed) {
      ctx.audit({ event: 'google_unlinked', userId: user.id, sessionId: auth.session.id, ...metaOf(req) });
      ctx.mail(mails.googleUnlinked(user));
    }
    return reply.code(204).send();
  });
}
