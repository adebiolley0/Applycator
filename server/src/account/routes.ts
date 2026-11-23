import { Readable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ActivityEvent, SessionInfo } from '../../../shared/protocol.ts';
import { eventLabel } from '../audit.ts';
import { removeUserFiles } from '../blobs.ts';
import type { Ctx } from '../context.ts';
import { sha256Hex } from '../crypto.ts';
import { ApiError, notFound } from '../errors.ts';
import { exportEntries, zipStream } from '../export.ts';
import { Email, clearRefreshCookie, metaOf, parse, requireAuth } from '../http.ts';
import { mails } from '../mail.ts';
import { assertStrongPassword } from '../auth/routes.ts';
import { hashPassword, verifyPassword } from '../auth/passwords.ts';
import { requestLocale, t, type Locale } from '../i18n/index.ts';
import { isLocale } from '../../../shared/i18n/locales.ts';
import { revokeAllSessions, revokeSession, type Authenticated, type SessionRow } from '../auth/sessions.ts';
import { beginLoginAttempt, clearLoginFailures, findUserByEmail, findUserById, issueCode, redeemCode, toAccountUser, type UserRow } from '../auth/users.ts';

const RECENT_SIGN_IN_MS = 15 * 60_000;
const Password = z.string().min(1).max(1000);

/** A short description of the browser or app behind a session, for the device list. */
function describeAgent(ua: string, locale: Locale): string {
  if (!ua) return '';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return browser && os ? t(locale, 'device.browserOn', { browser, os }) : browser || os;
}

export function accountRoutes(app: FastifyInstance, ctx: Ctx): void {
  const { db, config } = ctx;

  /**
   * Sensitive changes need more than a valid session: the current password, or (for accounts
   * that only use Google) a sign-in within the last few minutes.
   */
  async function assertReauthenticated(auth: Authenticated, user: UserRow, currentPassword: string | undefined, meta: { ip: string; userAgent: string }) {
    if (user.password_hash) {
      if (!currentPassword) throw new ApiError(403, 'reauth_required', 'error.enterPassword');
      // Counted before it is checked, like a sign-in: a stolen session must not allow unlimited guesses at the password.
      const attempt = beginLoginAttempt(ctx, user.email);
      if (!attempt.allowed) throw new ApiError(429, 'account_locked', 'error.accountLockedShort', { retryAfter: attempt.retryAfter });
      const { ok } = await verifyPassword(currentPassword, user.password_hash, config.password.argon, ctx.keys.pepper);
      if (!ok) {
        ctx.audit({ event: 'login_failed', userId: user.id, sessionId: auth.session.id, ...meta, detail: { during: 'reauthentication' } });
        throw new ApiError(403, 'invalid_credentials', 'error.wrongPassword');
      }
      clearLoginFailures(ctx, user.email);
    } else if (ctx.now() - auth.session.created_at > RECENT_SIGN_IN_MS) {
      throw new ApiError(403, 'reauth_required', 'error.reauthRecent', { params: { minutes: RECENT_SIGN_IN_MS / 60_000 } });
    }
  }

  app.get('/v1/account', async (req) => {
    const auth = await requireAuth(ctx, req);
    return { user: toAccountUser(ctx, findUserById(ctx, auth.userId)!), sessionId: auth.session.id };
  });

  app.patch('/v1/account', async (req) => {
    const auth = await requireAuth(ctx, req);
    const body = parse(
      z.object({
        name: z.string().trim().max(120).optional(),
        // The language of this account's emails; the app sends it when the person changes it.
        locale: z.string().refine(isLocale, 'field.locale').optional(),
      }),
      req.body,
    );
    if (body.name !== undefined) db.run('UPDATE users SET name = ?, updated_at = ? WHERE id = ?', body.name, ctx.now(), auth.userId);
    if (body.locale !== undefined) db.run('UPDATE users SET locale = ?, updated_at = ? WHERE id = ?', body.locale, ctx.now(), auth.userId);
    ctx.audit({ event: 'profile_updated', userId: auth.userId, sessionId: auth.session.id, ...metaOf(req) });
    return { user: toAccountUser(ctx, findUserById(ctx, auth.userId)!) };
  });

  // ---------------------------------------------------------------------------------------------
  app.post('/v1/account/password', { config: { rateLimit: { max: 10, timeWindow: 600_000 } } }, async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const body = parse(z.object({ currentPassword: Password.optional(), newPassword: Password }), req.body);
    const user = findUserById(ctx, auth.userId)!;
    const meta = metaOf(req);
    await assertReauthenticated(auth, user, body.currentPassword, meta);
    assertStrongPassword(ctx, body.newPassword, { email: user.email, name: user.name }, 'newPassword');

    const passwordHash = await hashPassword(body.newPassword, config.password.argon, ctx.keys.pepper);
    db.tx(() => {
      db.run('UPDATE users SET password_hash = ?, password_changed_at = ?, updated_at = ? WHERE id = ?', passwordHash, ctx.now(), ctx.now(), user.id);
      revokeAllSessions(ctx, user.id, 'password_changed', auth.session.id);
    });
    ctx.audit({ event: user.password_hash ? 'password_changed' : 'password_set', userId: user.id, sessionId: auth.session.id, ...meta });
    ctx.mail(mails.passwordChanged(user));
    return reply.code(204).send();
  });

  // ---------------------------------------------------------------------------------------------
  app.post('/v1/account/email', { config: { rateLimit: { max: 6, timeWindow: 3_600_000 } } }, async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const body = parse(z.object({ newEmail: Email, currentPassword: Password.optional() }), req.body);
    const user = findUserById(ctx, auth.userId)!;
    const meta = metaOf(req);
    await assertReauthenticated(auth, user, body.currentPassword, meta);
    if (body.newEmail === user.email) throw new ApiError(400, 'invalid_request', 'error.sameEmail');
    // Same answer whether or not the address is free; a code only goes out when it is.
    if (!findUserByEmail(ctx, body.newEmail)) {
      const issued = issueCode(ctx, user.id, 'change_email', body.newEmail);
      if (issued) ctx.mail(mails.changeEmail({ email: body.newEmail, locale: user.locale }, issued.code, issued.minutes));
    }
    ctx.audit({ event: 'email_change_requested', userId: user.id, sessionId: auth.session.id, ...meta });
    return reply.code(202).send({ status: 'verification_required' });
  });

  app.post('/v1/account/email/confirm', { config: { rateLimit: { max: 20, timeWindow: 600_000 } } }, async (req) => {
    const auth = await requireAuth(ctx, req);
    const body = parse(z.object({ code: z.string().trim().min(4).max(16) }), req.body);
    const user = findUserById(ctx, auth.userId)!;
    const result = redeemCode(ctx, user.id, 'change_email', body.code);
    const invalid = new ApiError(400, 'invalid_code', 'error.invalidCode');
    if (!result.ok || !result.newEmail) throw invalid;
    if (findUserByEmail(ctx, result.newEmail)) throw invalid;

    db.tx(() => {
      db.run('UPDATE users SET email = ?, email_verified_at = ?, updated_at = ? WHERE id = ?', result.newEmail, ctx.now(), ctx.now(), user.id);
      revokeAllSessions(ctx, user.id, 'email_changed', auth.session.id);
    });
    ctx.audit({ event: 'email_changed', userId: user.id, sessionId: auth.session.id, ...metaOf(req) });
    ctx.mail(mails.emailChanged(user, result.newEmail));
    return { user: toAccountUser(ctx, findUserById(ctx, user.id)!) };
  });

  // ---------------------------------------------------------------------------------------------
  // Devices
  // ---------------------------------------------------------------------------------------------
  app.get('/v1/account/sessions', async (req) => {
    const auth = await requireAuth(ctx, req);
    const now = ctx.now();
    const locale = requestLocale(req);
    const rows = db.all<SessionRow>(
      'SELECT * FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND idle_expires_at > ? AND absolute_expires_at > ? ORDER BY last_used_at DESC',
      auth.userId,
      now,
      now,
    );
    const sessions: SessionInfo[] = rows.map((s) => ({
      id: s.id,
      current: s.id === auth.session.id,
      deviceName: s.device_name || describeAgent(s.user_agent, locale) || t(locale, 'device.unknown'),
      platform: s.platform === 'web' || s.platform === 'ios' || s.platform === 'android' ? s.platform : 'unknown',
      authMethod: s.auth_method,
      createdAt: new Date(s.created_at).toISOString(),
      lastUsedAt: new Date(s.last_used_at).toISOString(),
      ip: s.ip || undefined,
    }));
    return { sessions };
  });

  app.delete('/v1/account/sessions/:id', async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const { id } = parse(z.object({ id: z.uuid() }), req.params);
    const session = db.get<{ id: string }>('SELECT id FROM sessions WHERE id = ? AND user_id = ?', id, auth.userId);
    if (!session) throw notFound('error.deviceNotSignedIn');
    if (revokeSession(ctx, id, 'revoked_by_user')) {
      ctx.audit({ event: 'session_revoked', userId: auth.userId, sessionId: auth.session.id, ...metaOf(req), detail: { revoked: id } });
    }
    return reply.code(204).send();
  });

  app.post('/v1/account/sessions/revoke-others', async (req) => {
    const auth = await requireAuth(ctx, req);
    const revoked = revokeAllSessions(ctx, auth.userId, 'revoked_by_user', auth.session.id);
    ctx.audit({ event: 'sessions_revoked_all', userId: auth.userId, sessionId: auth.session.id, ...metaOf(req), detail: { count: revoked } });
    return { revoked };
  });

  app.get('/v1/account/activity', async (req) => {
    const auth = await requireAuth(ctx, req);
    const rows = db.all<{ at: number; event: string; ip: string | null; user_agent: string | null; detail: string | null }>(
      'SELECT at, event, ip, user_agent, detail FROM audit_log WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT 100',
      auth.userId,
    );
    const locale = requestLocale(req);
    const events: ActivityEvent[] = rows.map((r) => ({
      at: new Date(r.at).toISOString(),
      event: eventLabel(locale, r.event),
      ip: r.ip ?? undefined,
      device: describeAgent(r.user_agent ?? '', locale) || undefined,
      detail: r.detail ? (JSON.parse(r.detail) as Record<string, unknown>) : undefined,
    }));
    return { events };
  });

  // ---------------------------------------------------------------------------------------------
  // Your data: take it with you, or erase it
  // ---------------------------------------------------------------------------------------------
  app.get('/v1/account/export', { config: { rateLimit: { max: 6, timeWindow: 3_600_000 } } }, async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const user = findUserById(ctx, auth.userId)!;
    ctx.audit({ event: 'export', userId: user.id, sessionId: auth.session.id, ...metaOf(req) });
    const day = new Date(ctx.now()).toISOString().slice(0, 10);
    return reply
      .header('content-type', 'application/zip')
      .header('content-disposition', `attachment; filename="applycator-export-${day}.zip"`)
      .header('cache-control', 'private, no-store')
      .send(Readable.from(zipStream(exportEntries(ctx, user))));
  });

  app.post('/v1/account/delete', { config: { rateLimit: { max: 6, timeWindow: 3_600_000 } } }, async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const body = parse(z.object({ confirm: z.literal('DELETE', 'field.typeDelete'), currentPassword: Password.optional() }), req.body);
    void body.confirm;
    const user = findUserById(ctx, auth.userId)!;
    const meta = metaOf(req);
    await assertReauthenticated(auth, user, body.currentPassword, meta);
    deleteAccount(ctx, user, { ...meta, actor: 'user' });
    clearRefreshCookie(ctx, reply);
    return reply.code(204).send();
  });
}

/**
 * Erases an account: profile, sign-in methods, devices, every synced record, every file and
 * the account's activity log. One anonymous entry remains to show that a deletion happened.
 */
export function deleteAccount(ctx: Ctx, user: UserRow, by: { ip?: string; userAgent?: string; actor: 'user' | 'operator' | 'system'; reason?: string }): void {
  ctx.db.tx(() => {
    ctx.db.run('DELETE FROM audit_log WHERE user_id = ?', user.id);
    // Foreign keys remove identities, sessions, codes, tickets, records and file rows with the account.
    ctx.db.run('DELETE FROM users WHERE id = ?', user.id);
    ctx.audit({ event: 'account_deleted', actor: by.actor, detail: { account: sha256Hex(user.id).slice(0, 16), ...(by.reason ? { reason: by.reason } : {}) } });
  });
  clearLoginFailures(ctx, user.email);
  removeUserFiles(ctx, user.id);
  ctx.hub.notify(user.id);
  if (by.actor !== 'system') ctx.mail(mails.accountDeleted(user));
}
