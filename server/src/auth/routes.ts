import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DeviceInfo, SignUpResponse } from '../../../shared/protocol.ts';
import type { Ctx } from '../context.ts';
import { safeEqual } from '../crypto.ts';
import { ApiError } from '../errors.ts';
import { mails } from '../mail.ts';
import {
  Device,
  Email,
  Transport,
  assertFromOwnWebApp,
  authResponse,
  clearRefreshCookie,
  metaOf,
  parse,
  readRefreshCookie,
  requireAuth,
} from '../http.ts';
import { fakeVerify, hashPassword, passwordProblem, verifyPassword } from './passwords.ts';
import { createSession, refreshSession, revokeAllSessions, revokeSession, sessionForRefreshToken, type AuthMethod, type RequestMeta } from './sessions.ts';
import {
  beginLoginAttempt,
  clearLoginFailures,
  createUser,
  decoySignupTicket,
  findUserByEmail,
  findUserById,
  issueCode,
  redeemCode,
  signupTicket,
  type UserRow,
} from './users.ts';

const minute = 60_000;
const limit = (max: number, windowMinutes: number) => ({ config: { rateLimit: { max, timeWindow: windowMinutes * minute } } });

const Password = z.string().min(1).max(1000);
const Code = z.string().trim().min(4).max(16);

const invalidCredentials = () => new ApiError(401, 'invalid_credentials', 'The email address or password is not right.');
const invalidCode = () => new ApiError(400, 'invalid_code', 'That code is not right or has expired. Request a new one and try again.');

function assertStrongPassword(ctx: Ctx, password: string, context: { email?: string; name?: string }): void {
  const problem = passwordProblem(password, ctx.config.password.minLength, context);
  if (problem) throw new ApiError(400, 'weak_password', problem, { fields: { password: problem } });
}

/** Tells the owner when their account is used on a device it has not been used on before. */
export function notifyIfNewDevice(ctx: Ctx, user: UserRow, device: DeviceInfo, method: AuthMethod): void {
  const seen = ctx.db.get<{ known: number; total: number }>(
    'SELECT COALESCE(SUM(device_id = ?), 0) AS known, COUNT(*) AS total FROM sessions WHERE user_id = ?',
    device.deviceId,
    user.id,
  )!;
  if (seen.total > 0 && seen.known === 0) {
    ctx.mail(mails.newSignIn(user.email, device.name, method === 'google' ? 'Google' : method === 'password' ? 'password' : 'email code'));
  }
}

export async function startSession(
  ctx: Ctx,
  user: UserRow,
  input: { device: DeviceInfo; transport: 'cookie' | 'body'; authMethod: AuthMethod; meta: RequestMeta; quiet?: boolean },
) {
  if (!input.quiet) notifyIfNewDevice(ctx, user, input.device, input.authMethod);
  const tokens = await createSession(ctx, { userId: user.id, transport: input.transport, authMethod: input.authMethod, device: input.device, meta: input.meta });
  ctx.audit({
    event: input.authMethod === 'google' ? 'google_login' : 'login',
    userId: user.id,
    sessionId: tokens.sessionId,
    ...input.meta,
    detail: { device: input.device.name, platform: input.device.platform, method: input.authMethod },
  });
  return tokens;
}

export function authRoutes(app: FastifyInstance, ctx: Ctx): void {
  const { config } = ctx;
  const hash = (password: string) => hashPassword(password, config.password.argon, ctx.keys.pepper);

  // -------------------------------------------------------------------------------------------
  // Sign up. The answer is the same whether or not the address already has an account;
  // what differs is the email that is sent.
  // -------------------------------------------------------------------------------------------
  app.post('/v1/auth/signup', limit(10, 60), async (req, reply) => {
    const body = parse(
      z.object({ email: Email, password: Password, name: z.string().trim().max(120).optional(), acceptTerms: z.literal(true, 'Accept the terms to continue.') }),
      req.body,
    );
    if (config.signup.mode === 'closed' || (config.signup.mode === 'allowlist' && !config.signup.allowlist.includes(body.email))) {
      throw new ApiError(403, 'registration_closed', 'New accounts cannot be created on this server right now.');
    }
    assertStrongPassword(ctx, body.password, { email: body.email, name: body.name });

    // Hash in every case so the response time does not depend on whether the address is known.
    const passwordHash = await hash(body.password);
    const existing = findUserByEmail(ctx, body.email);
    const meta = metaOf(req);
    // What this device must send back with the emailed code (see signupTicket).
    let pending: string;

    if (!existing) {
      const user = createUser(ctx, { email: body.email, passwordHash, name: body.name ?? '', verified: false, acceptedTerms: true });
      ctx.audit({ event: 'signup', userId: user.id, ...meta });
      const issued = issueCode(ctx, user.id, 'verify_email');
      if (issued) ctx.mail(mails.verifyEmail(user.email, issued.code, issued.minutes));
      pending = signupTicket(ctx, { id: user.id, password_hash: passwordHash });
    } else if (existing.email_verified_at === null) {
      // Nobody has proven they own this address yet, so the newest sign-up replaces the older one.
      ctx.db.run(
        'UPDATE users SET password_hash = ?, password_changed_at = ?, name = ?, terms_version = ?, terms_accepted_at = ?, updated_at = ? WHERE id = ?',
        passwordHash,
        ctx.now(),
        body.name ?? existing.name,
        config.legal.termsVersion,
        ctx.now(),
        ctx.now(),
        existing.id,
      );
      revokeAllSessions(ctx, existing.id, 'signup_repeated');
      const issued = issueCode(ctx, existing.id, 'verify_email');
      if (issued) ctx.mail(mails.verifyEmail(existing.email, issued.code, issued.minutes));
      pending = signupTicket(ctx, { id: existing.id, password_hash: passwordHash });
    } else {
      ctx.mail(mails.alreadyRegistered(existing.email));
      pending = decoySignupTicket(ctx);
    }
    return reply.code(202).send({ status: 'verification_required', pending } satisfies SignUpResponse);
  });

  app.post('/v1/auth/resend-verification', limit(6, 60), async (req, reply) => {
    const { email } = parse(z.object({ email: Email }), req.body);
    const user = findUserByEmail(ctx, email);
    if (user && user.email_verified_at === null && user.status === 'active') {
      const issued = issueCode(ctx, user.id, 'verify_email');
      if (issued) ctx.mail(mails.verifyEmail(user.email, issued.code, issued.minutes));
    }
    return reply.code(204).send();
  });

  app.post('/v1/auth/verify-email', limit(20, 10), async (req, reply) => {
    const body = parse(z.object({ email: Email, code: Code, pending: z.string().max(128), device: Device, transport: Transport }), req.body);
    const user = findUserByEmail(ctx, body.email);
    if (!user || user.status !== 'active' || user.email_verified_at !== null) throw invalidCode();
    // The code confirms only the sign-up that set the password this account has now. If someone
    // else signed up for the same address in the meantime, this device's ticket no longer matches,
    // and the code is not even tried (so it cannot be used up by guessing either).
    if (!safeEqual(body.pending, signupTicket(ctx, user))) throw invalidCode();
    const result = redeemCode(ctx, user.id, 'verify_email', body.code);
    if (!result.ok) throw invalidCode();

    const meta = metaOf(req);
    ctx.db.run('UPDATE users SET email_verified_at = ?, updated_at = ? WHERE id = ?', ctx.now(), ctx.now(), user.id);
    ctx.audit({ event: 'email_verified', userId: user.id, ...meta });
    const tokens = await startSession(ctx, user, { device: body.device, transport: body.transport, authMethod: 'email_code', meta, quiet: true });
    return authResponse(ctx, reply, findUserById(ctx, user.id)!, tokens);
  });

  // -------------------------------------------------------------------------------------------
  // Sign in with email and password
  // -------------------------------------------------------------------------------------------
  app.post('/v1/auth/login', limit(20, 5), async (req, reply) => {
    const body = parse(z.object({ email: Email, password: Password, device: Device, transport: Transport }), req.body);
    const meta = metaOf(req);

    // The attempt is counted before the password is checked, so that guesses sent at the same
    // moment cannot all slip through before the first one is counted (see beginLoginAttempt).
    const attempt = beginLoginAttempt(ctx, body.email);
    if (!attempt.allowed) {
      throw new ApiError(429, 'account_locked', 'Too many failed attempts. Wait a little and try again, or reset your password.', { retryAfter: attempt.retryAfter });
    }

    const user = findUserByEmail(ctx, body.email);
    let ok = false;
    if (user?.password_hash) {
      const result = await verifyPassword(body.password, user.password_hash, config.password.argon, ctx.keys.pepper);
      ok = result.ok;
      if (ok && result.needsRehash) {
        user.password_hash = await hash(body.password);
        ctx.db.run('UPDATE users SET password_hash = ? WHERE id = ?', user.password_hash, user.id);
      }
    } else {
      await fakeVerify(body.password, config.password.argon, ctx.keys.pepper);
    }

    if (!user || !ok) {
      if (user) {
        ctx.audit({ event: 'login_failed', userId: user.id, ...meta });
        if (attempt.lockSec > 0) ctx.audit({ event: 'login_locked', userId: user.id, ...meta, detail: { seconds: attempt.lockSec } });
      }
      throw invalidCredentials();
    }
    clearLoginFailures(ctx, body.email);

    if (user.status !== 'active') throw new ApiError(403, 'account_disabled', 'This account is disabled. Contact the person who runs this server.');
    if (user.email_verified_at === null) {
      const issued = issueCode(ctx, user.id, 'verify_email');
      if (issued) ctx.mail(mails.verifyEmail(user.email, issued.code, issued.minutes));
      // This device has just shown that it knows the password, so it may confirm the account.
      throw new ApiError(403, 'email_not_verified', 'Confirm your email address first. We sent you a code.', { pending: signupTicket(ctx, user) });
    }

    const tokens = await startSession(ctx, user, { device: body.device, transport: body.transport, authMethod: 'password', meta });
    return authResponse(ctx, reply, user, tokens);
  });

  // -------------------------------------------------------------------------------------------
  // Keep a session alive / end it
  // -------------------------------------------------------------------------------------------
  app.post('/v1/auth/refresh', limit(120, 5), async (req, reply) => {
    const body = parse(z.object({ refreshToken: z.string().max(400).optional() }), req.body);
    const fromCookie = body.refreshToken ? undefined : readRefreshCookie(ctx, req);
    if (fromCookie) assertFromOwnWebApp(ctx, req);
    const token = body.refreshToken ?? fromCookie;
    if (!token) throw new ApiError(401, 'session_expired', 'Your session has ended. Sign in again.');

    try {
      // A browser session's token only ever travels in the cookie. Seeing it anywhere else means it was copied.
      const found = sessionForRefreshToken(ctx, token);
      if (found && found.session.transport === 'cookie' && !fromCookie && !found.session.revoked_at) {
        revokeSession(ctx, found.session.id, 'refresh_wrong_channel');
        ctx.audit({ event: 'refresh_reuse_detected', userId: found.session.user_id, sessionId: found.session.id, ...metaOf(req), detail: { reason: 'cookie token sent outside the cookie' } });
        throw new ApiError(401, 'session_expired', 'Your session has ended. Sign in again.');
      }
      const tokens = await refreshSession(ctx, token, metaOf(req));
      return authResponse(ctx, reply, findUserById(ctx, tokens.userId)!, tokens);
    } catch (e) {
      if (fromCookie) clearRefreshCookie(ctx, reply);
      throw e;
    }
  });

  app.post('/v1/auth/logout', limit(60, 5), async (req, reply) => {
    const body = parse(z.object({ refreshToken: z.string().max(400).optional() }), req.body);
    const fromCookie = body.refreshToken ? undefined : readRefreshCookie(ctx, req);
    if (fromCookie) assertFromOwnWebApp(ctx, req);
    const token = body.refreshToken ?? fromCookie;
    let sessionId: string | undefined;
    let userId: string | undefined;
    if (token) {
      const found = sessionForRefreshToken(ctx, token);
      sessionId = found?.session.id;
      userId = found?.session.user_id;
    } else if (req.headers.authorization) {
      const auth = await requireAuth(ctx, req).catch(() => undefined);
      sessionId = auth?.session.id;
      userId = auth?.userId;
    }
    if (sessionId && revokeSession(ctx, sessionId, 'logout')) ctx.audit({ event: 'logout', userId, sessionId, ...metaOf(req) });
    clearRefreshCookie(ctx, reply);
    return reply.code(204).send();
  });

  // -------------------------------------------------------------------------------------------
  // Forgotten password
  // -------------------------------------------------------------------------------------------
  app.post('/v1/auth/password/forgot', limit(6, 60), async (req, reply) => {
    const { email } = parse(z.object({ email: Email }), req.body);
    const user = findUserByEmail(ctx, email);
    if (user && user.status === 'active') {
      const issued = issueCode(ctx, user.id, 'reset_password');
      if (issued) {
        ctx.mail(mails.resetPassword(user.email, issued.code, issued.minutes));
        ctx.audit({ event: 'password_reset_requested', userId: user.id, ...metaOf(req) });
      }
    }
    return reply.code(204).send();
  });

  app.post('/v1/auth/password/reset', limit(20, 10), async (req, reply) => {
    const body = parse(z.object({ email: Email, code: Code, newPassword: Password }), req.body);
    const user = findUserByEmail(ctx, body.email);
    assertStrongPassword(ctx, body.newPassword, { email: body.email, name: user?.name });
    const passwordHash = await hash(body.newPassword);
    if (!user || user.status !== 'active') throw invalidCode();
    const result = redeemCode(ctx, user.id, 'reset_password', body.code);
    if (!result.ok) throw invalidCode();

    const now = ctx.now();
    ctx.db.tx(() => {
      // Using the emailed code also proves the address belongs to this person.
      ctx.db.run(
        'UPDATE users SET password_hash = ?, password_changed_at = ?, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?',
        passwordHash,
        now,
        now,
        now,
        user.id,
      );
      revokeAllSessions(ctx, user.id, 'password_reset');
    });
    clearLoginFailures(ctx, user.email);
    ctx.audit({ event: 'password_reset', userId: user.id, ...metaOf(req) });
    ctx.mail(mails.passwordChanged(user.email));
    return reply.code(204).send();
  });
}
