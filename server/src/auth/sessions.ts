import { randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { DeviceInfo, TokenTransport } from '../../../shared/protocol.ts';
import type { Ctx } from '../context.ts';
import { hmacB64, safeEqual } from '../crypto.ts';
import { ApiError } from '../errors.ts';

const DAY = 86_400_000;
const ISSUER = 'applycator';
const AUDIENCE = 'applycator-api';

export type AuthMethod = 'password' | 'google' | 'email_code';

export interface SessionRow {
  id: string;
  user_id: string;
  nonce: Uint8Array;
  refresh_counter: number;
  rotated_at: number;
  transport: TokenTransport;
  auth_method: AuthMethod;
  device_id: string;
  device_name: string;
  platform: string;
  app_version: string;
  user_agent: string;
  ip: string;
  created_at: number;
  last_used_at: number;
  idle_expires_at: number;
  absolute_expires_at: number;
  revoked_at: number | null;
  revoke_reason: string | null;
}

export interface RequestMeta {
  ip: string;
  userAgent: string;
}

export interface IssuedTokens {
  sessionId: string;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  transport: TokenTransport;
}

/**
 * Refresh tokens are not stored. Each one is "apr1.<session>.<counter>.<mac>", where the mac
 * covers the session id, the counter and a random per-session value kept in the database.
 * Forging one needs both the server secret and the database row.
 */
function refreshTokenFor(ctx: Ctx, session: Pick<SessionRow, 'id' | 'nonce'>, counter: number): string {
  const mac = hmacB64(ctx.keys.refresh, `${session.id}|${counter}|${Buffer.from(session.nonce).toString('base64url')}`);
  return `apr1.${session.id}.${counter}.${mac}`;
}

function parseRefreshToken(token: string): { sessionId: string; counter: number } | null {
  const m = /^apr1\.([0-9a-f-]{36})\.(\d{1,12})\.[A-Za-z0-9_-]{20,}$/.exec(token);
  return m ? { sessionId: m[1], counter: Number(m[2]) } : null;
}

async function accessTokenFor(ctx: Ctx, userId: string, sessionId: string): Promise<string> {
  const nowSec = Math.floor(ctx.now() / 1000);
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt' })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(userId)
    .setIssuedAt(nowSec)
    .setExpirationTime(nowSec + ctx.config.session.accessTtlSec)
    .sign(ctx.keys.access);
}

export async function createSession(
  ctx: Ctx,
  input: { userId: string; transport: TokenTransport; authMethod: AuthMethod; device: DeviceInfo; meta: RequestMeta },
): Promise<IssuedTokens> {
  const now = ctx.now();
  const session = { id: randomUUID(), nonce: randomBytes(32) };
  ctx.db.run(
    `INSERT INTO sessions (id, user_id, nonce, refresh_counter, rotated_at, transport, auth_method, device_id, device_name, platform,
       app_version, user_agent, ip, created_at, last_used_at, idle_expires_at, absolute_expires_at)
     VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    session.id,
    input.userId,
    session.nonce,
    now,
    input.transport,
    input.authMethod,
    input.device.deviceId,
    input.device.name.slice(0, 80),
    input.device.platform,
    (input.device.appVersion ?? '').slice(0, 32),
    input.meta.userAgent.slice(0, 300),
    input.meta.ip,
    now,
    now,
    now + ctx.config.session.idleDays * DAY,
    now + ctx.config.session.absoluteDays * DAY,
  );
  ctx.db.run('UPDATE users SET last_login_at = ? WHERE id = ?', now, input.userId);
  return {
    sessionId: session.id,
    accessToken: await accessTokenFor(ctx, input.userId, session.id),
    expiresIn: ctx.config.session.accessTtlSec,
    refreshToken: refreshTokenFor(ctx, session, 1),
    transport: input.transport,
  };
}

const expired = () => new ApiError(401, 'session_expired', 'Your session has ended. Sign in again.');

/** Finds the session a refresh token belongs to, without changing anything. */
export function sessionForRefreshToken(ctx: Ctx, token: string): { session: SessionRow; counter: number } | null {
  const parsed = parseRefreshToken(token);
  if (!parsed) return null;
  const session = ctx.db.get<SessionRow>('SELECT * FROM sessions WHERE id = ?', parsed.sessionId);
  if (!session) return null;
  if (!safeEqual(token, refreshTokenFor(ctx, session, parsed.counter))) return null;
  return { session, counter: parsed.counter };
}

/**
 * Exchanges a refresh token for a new access token and the next refresh token.
 *
 * Each refresh token works once. Presenting an older one means it was copied, so the whole
 * session is ended. The one exception: the token just before the current one is accepted for a
 * short time and answered with the *same* current token, which makes a retried request or two
 * browser tabs refreshing at once harmless.
 */
export async function refreshSession(ctx: Ctx, token: string, meta: RequestMeta): Promise<IssuedTokens & { userId: string }> {
  const found = sessionForRefreshToken(ctx, token);
  if (!found) throw expired();
  const { session, counter } = found;
  const now = ctx.now();
  if (session.revoked_at || now > session.idle_expires_at || now > session.absolute_expires_at) throw expired();

  const user = ctx.db.get<{ status: string }>('SELECT status FROM users WHERE id = ?', session.user_id);
  if (!user || user.status !== 'active') throw expired();

  let current = session.refresh_counter;
  if (counter === current) {
    current += 1;
    ctx.db.run(
      'UPDATE sessions SET refresh_counter = ?, rotated_at = ?, last_used_at = ?, idle_expires_at = ?, ip = ?, user_agent = ? WHERE id = ? AND refresh_counter = ?',
      current,
      now,
      now,
      Math.min(now + ctx.config.session.idleDays * DAY, session.absolute_expires_at),
      meta.ip,
      meta.userAgent.slice(0, 300),
      session.id,
      counter,
    );
  } else if (counter === current - 1 && now - session.rotated_at <= ctx.config.session.refreshGraceSec * 1000) {
    // A repeat of the last refresh: answer with the token that refresh produced.
  } else {
    revokeSession(ctx, session.id, 'refresh_reuse');
    ctx.audit({ event: 'refresh_reuse_detected', userId: session.user_id, sessionId: session.id, ip: meta.ip, userAgent: meta.userAgent });
    throw expired();
  }

  return {
    userId: session.user_id,
    sessionId: session.id,
    accessToken: await accessTokenFor(ctx, session.user_id, session.id),
    expiresIn: ctx.config.session.accessTtlSec,
    refreshToken: refreshTokenFor(ctx, session, current),
    transport: session.transport,
  };
}

export function revokeSession(ctx: Ctx, sessionId: string, reason: string): boolean {
  return ctx.db.run('UPDATE sessions SET revoked_at = ?, revoke_reason = ? WHERE id = ? AND revoked_at IS NULL', ctx.now(), reason, sessionId).changes > 0;
}

export function revokeAllSessions(ctx: Ctx, userId: string, reason: string, exceptSessionId?: string): number {
  return ctx.db.run(
    'UPDATE sessions SET revoked_at = ?, revoke_reason = ? WHERE user_id = ? AND revoked_at IS NULL AND id != ?',
    ctx.now(),
    reason,
    userId,
    exceptSessionId ?? '',
  ).changes;
}

export interface Authenticated {
  userId: string;
  session: SessionRow;
}

/** Checks an access token and that its session is still alive. Sessions can be ended at any moment. */
export async function authenticate(ctx: Ctx, accessToken: string): Promise<Authenticated> {
  let userId: string;
  let sessionId: string;
  try {
    const { payload } = await jwtVerify(accessToken, ctx.keys.access, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
      currentDate: new Date(ctx.now()),
    });
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') throw new Error('incomplete token');
    userId = payload.sub;
    sessionId = payload.sid;
  } catch {
    throw new ApiError(401, 'unauthorized', 'Sign in to continue.');
  }
  const session = ctx.db.get<SessionRow & { user_status: string }>(
    'SELECT s.*, u.status AS user_status FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.user_id = ?',
    sessionId,
    userId,
  );
  const now = ctx.now();
  // A session ends when it has not been used for too long, as well as at its absolute end.
  if (!session || session.revoked_at || now > session.idle_expires_at || now > session.absolute_expires_at) throw expired();
  if (session.user_status !== 'active') throw new ApiError(403, 'account_disabled', 'This account is disabled.');
  return { userId, session };
}
