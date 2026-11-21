import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AuthResponse, TokenTransport } from '../../shared/protocol.ts';
import type { Ctx } from './context.ts';
import { ApiError, badRequest, unauthorized } from './errors.ts';
import { authenticate, type Authenticated, type IssuedTokens, type RequestMeta } from './auth/sessions.ts';
import { toAccountUser, type UserRow } from './auth/users.ts';

/** Validates input against a schema; problems are reported per field. */
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || '_';
    if (!(key in fields)) fields[key] = issue.message;
  }
  throw badRequest('Some of the information sent is missing or not valid.', fields);
}

export const Email = z
  .string()
  .trim()
  .max(254)
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'));

export const Device = z.object({
  deviceId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  name: z.string().trim().min(1).max(80),
  platform: z.enum(['web', 'ios', 'android']),
  appVersion: z.string().max(32).optional(),
});

export const Transport = z.enum(['cookie', 'body']);

export const metaOf = (req: FastifyRequest): RequestMeta => ({ ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '') });

export async function requireAuth(ctx: Ctx, req: FastifyRequest): Promise<Authenticated> {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '');
  if (!m) throw unauthorized();
  return authenticate(ctx, m[1]);
}

// ---------------------------------------------------------------------------------------------
// Refresh-token cookie (browsers only)
// ---------------------------------------------------------------------------------------------

const cookieName = (ctx: Ctx) => (ctx.config.env === 'production' ? '__Secure-apc_rt' : 'apc_rt');
const COOKIE_PATH = '/v1/auth';

const cookieOptions = (ctx: Ctx) =>
  ({
    httpOnly: true,
    sameSite: 'strict',
    // Always Secure in production. In development the server runs on plain http://localhost.
    secure: ctx.config.env === 'production',
    path: COOKIE_PATH,
  }) as const;

export function setRefreshCookie(ctx: Ctx, reply: FastifyReply, token: string): void {
  void reply.setCookie(cookieName(ctx), token, { ...cookieOptions(ctx), maxAge: ctx.config.session.idleDays * 86_400 });
}

export function clearRefreshCookie(ctx: Ctx, reply: FastifyReply): void {
  void reply.clearCookie(cookieName(ctx), cookieOptions(ctx));
}

export const readRefreshCookie = (ctx: Ctx, req: FastifyRequest): string | undefined => req.cookies[cookieName(ctx)] || undefined;

/**
 * Requests that act on the cookie must come from our own web app: a known Origin, a custom
 * header (which a cross-site form cannot send), and not a cross-site fetch.
 */
export function assertFromOwnWebApp(ctx: Ctx, req: FastifyRequest): void {
  const origin = req.headers.origin;
  const site = req.headers['sec-fetch-site'];
  const ok =
    typeof origin === 'string' &&
    ctx.config.webOrigins.includes(origin) &&
    typeof req.headers['x-applycator-client'] === 'string' &&
    (site === undefined || site === 'same-origin' || site === 'same-site' || site === 'none');
  if (!ok) throw new ApiError(403, 'forbidden', 'This request did not come from the Applycator web app.');
}

/** Puts the refresh token where it belongs (cookie or response body) and builds the response. */
export function authResponse(ctx: Ctx, reply: FastifyReply, user: UserRow, tokens: IssuedTokens, isNewUser = false): AuthResponse {
  const body: AuthResponse = {
    user: toAccountUser(ctx, user),
    sessionId: tokens.sessionId,
    accessToken: tokens.accessToken,
    expiresIn: tokens.expiresIn,
  };
  if (tokens.transport === 'cookie') setRefreshCookie(ctx, reply, tokens.refreshToken);
  else body.refreshToken = tokens.refreshToken;
  if (isNewUser) body.isNewUser = true;
  // Tokens must never be stored by a cache or proxy.
  void reply.header('cache-control', 'no-store');
  return body;
}

export type { TokenTransport };
