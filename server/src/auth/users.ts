import { randomUUID } from 'node:crypto';
import type { AccountUser } from '../../../shared/protocol.ts';
import type { Ctx } from '../context.ts';
import { hmacHex, randomDigits, randomToken, safeEqual } from '../crypto.ts';

export interface UserRow {
  id: string;
  email: string;
  email_verified_at: number | null;
  password_hash: string | null;
  password_changed_at: number | null;
  name: string;
  status: 'active' | 'disabled';
  terms_version: string | null;
  terms_accepted_at: number | null;
  created_at: number;
  updated_at: number;
  last_login_at: number | null;
  change_seq: number;
  tombstone_floor: number;
  sync_epoch: string;
  storage_bytes: number;
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const findUserByEmail = (ctx: Ctx, email: string) => ctx.db.get<UserRow>('SELECT * FROM users WHERE email = ?', normalizeEmail(email));
export const findUserById = (ctx: Ctx, id: string) => ctx.db.get<UserRow>('SELECT * FROM users WHERE id = ?', id);

export function createUser(
  ctx: Ctx,
  input: { email: string; passwordHash: string | null; name: string; verified: boolean; acceptedTerms: boolean },
): UserRow {
  const now = ctx.now();
  const id = randomUUID();
  ctx.db.run(
    `INSERT INTO users (id, email, email_verified_at, password_hash, password_changed_at, name, terms_version, terms_accepted_at,
       created_at, updated_at, sync_epoch)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    normalizeEmail(input.email),
    input.verified ? now : null,
    input.passwordHash,
    input.passwordHash ? now : null,
    input.name.trim().slice(0, 120),
    input.acceptedTerms ? ctx.config.legal.termsVersion : null,
    input.acceptedTerms ? now : null,
    now,
    now,
    randomToken(9),
  );
  return findUserById(ctx, id)!;
}

export function toAccountUser(ctx: Ctx, user: UserRow): AccountUser {
  const google = ctx.db.get<{ email: string | null }>("SELECT email FROM identities WHERE user_id = ? AND provider = 'google'", user.id);
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.email_verified_at !== null,
    name: user.name,
    hasPassword: user.password_hash !== null,
    google: google ? { linked: true, email: google.email ?? undefined } : { linked: false },
    createdAt: new Date(user.created_at).toISOString(),
  };
}

// ---------------------------------------------------------------------------------------------
// Emailed codes
// ---------------------------------------------------------------------------------------------

export type CodePurpose = 'verify_email' | 'reset_password' | 'change_email';

const CODE_RULES: Record<CodePurpose, { digits: number; minutes: number }> = {
  verify_email: { digits: 6, minutes: 30 },
  // Longer: guessing this one would hand over the account.
  reset_password: { digits: 8, minutes: 15 },
  change_email: { digits: 6, minutes: 30 },
};
const MAX_ATTEMPTS = 5;
const MIN_GAP_MS = 45_000;
const MAX_PER_HOUR = 6;

const codeHash = (ctx: Ctx, purpose: CodePurpose, userId: string, code: string) => hmacHex(ctx.keys.lookup, `code|${purpose}|${userId}|${code}`);

/**
 * Creates a new code and cancels earlier ones for the same purpose.
 * Returns null when codes were requested too often; callers then behave as if one was sent.
 */
export function issueCode(ctx: Ctx, userId: string, purpose: CodePurpose, newEmail?: string): { code: string; minutes: number } | null {
  const now = ctx.now();
  const recent = ctx.db.get<{ n: number; latest: number | null }>(
    'SELECT COUNT(*) AS n, MAX(created_at) AS latest FROM email_codes WHERE user_id = ? AND purpose = ? AND created_at > ?',
    userId,
    purpose,
    now - 3_600_000,
  )!;
  if (recent.n >= MAX_PER_HOUR || (recent.latest !== null && now - recent.latest < MIN_GAP_MS)) return null;

  const rule = CODE_RULES[purpose];
  const code = randomDigits(rule.digits);
  ctx.db.tx(() => {
    ctx.db.run('UPDATE email_codes SET used_at = ? WHERE user_id = ? AND purpose = ? AND used_at IS NULL', now, userId, purpose);
    ctx.db.run(
      'INSERT INTO email_codes (id, user_id, purpose, code_hash, new_email, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      randomUUID(),
      userId,
      purpose,
      codeHash(ctx, purpose, userId, code),
      newEmail ?? null,
      now,
      now + rule.minutes * 60_000,
    );
  });
  return { code, minutes: rule.minutes };
}

/** Checks a code. A code works once, and is cancelled after a few wrong guesses. */
export function redeemCode(ctx: Ctx, userId: string, purpose: CodePurpose, code: string): { ok: true; newEmail: string | null } | { ok: false } {
  const now = ctx.now();
  const cleaned = code.replace(/[\s-]/g, '');
  return ctx.db.tx(() => {
    const row = ctx.db.get<{ id: string; code_hash: string; attempts: number; new_email: string | null }>(
      'SELECT id, code_hash, attempts, new_email FROM email_codes WHERE user_id = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1',
      userId,
      purpose,
      now,
    );
    if (!row) return { ok: false } as const;
    const matches = safeEqual(row.code_hash, codeHash(ctx, purpose, userId, cleaned));
    if (matches) {
      ctx.db.run('UPDATE email_codes SET used_at = ? WHERE id = ?', now, row.id);
      return { ok: true, newEmail: row.new_email } as const;
    }
    const attempts = row.attempts + 1;
    ctx.db.run('UPDATE email_codes SET attempts = ?, used_at = ? WHERE id = ?', attempts, attempts >= MAX_ATTEMPTS ? now : null, row.id);
    return { ok: false } as const;
  });
}

// ---------------------------------------------------------------------------------------------
// Sign-in throttling per address (the same whether or not the address has an account)
// ---------------------------------------------------------------------------------------------

const FREE_FAILURES = 5;
const MAX_LOCK_SEC = 15 * 60;
const FORGET_AFTER_MS = 3_600_000;

const emailKey = (ctx: Ctx, email: string) => hmacHex(ctx.keys.lookup, `throttle|${normalizeEmail(email)}`);

/** Seconds the address is still locked for, or 0. */
export function loginLockRemaining(ctx: Ctx, email: string): number {
  const row = ctx.db.get<{ locked_until: number }>('SELECT locked_until FROM login_throttle WHERE email_hash = ?', emailKey(ctx, email));
  const left = (row?.locked_until ?? 0) - ctx.now();
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

/** Records a wrong password. Returns how long the address is now locked for (0 = not locked). */
export function recordLoginFailure(ctx: Ctx, email: string): number {
  const key = emailKey(ctx, email);
  const now = ctx.now();
  const row = ctx.db.get<{ failures: number; updated_at: number }>('SELECT failures, updated_at FROM login_throttle WHERE email_hash = ?', key);
  const failures = (row && now - row.updated_at < FORGET_AFTER_MS ? row.failures : 0) + 1;
  const lockSec = failures < FREE_FAILURES ? 0 : Math.min(MAX_LOCK_SEC, 60 * 2 ** (failures - FREE_FAILURES));
  ctx.db.run(
    `INSERT INTO login_throttle (email_hash, failures, locked_until, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (email_hash) DO UPDATE SET failures = excluded.failures, locked_until = excluded.locked_until, updated_at = excluded.updated_at`,
    key,
    failures,
    lockSec ? now + lockSec * 1000 : 0,
    now,
  );
  return lockSec;
}

export function clearLoginFailures(ctx: Ctx, email: string): void {
  ctx.db.run('DELETE FROM login_throttle WHERE email_hash = ?', emailKey(ctx, email));
}
