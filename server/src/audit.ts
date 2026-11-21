import type { Db } from './db.ts';

export interface AuditEntry {
  event: string;
  userId?: string | null;
  sessionId?: string | null;
  /** 'user' for actions through the API, 'operator' for the admin command line, 'system' for scheduled jobs. */
  actor?: 'user' | 'operator' | 'system';
  ip?: string;
  userAgent?: string;
  detail?: Record<string, unknown>;
}

/** Security-relevant events. Never put secrets, codes or record contents in `detail`. */
export function writeAudit(db: Db, now: number, e: AuditEntry): void {
  db.run(
    'INSERT INTO audit_log (at, user_id, session_id, actor, event, ip, user_agent, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    now,
    e.userId ?? null,
    e.sessionId ?? null,
    e.actor ?? 'user',
    e.event,
    e.ip ?? null,
    e.userAgent ? e.userAgent.slice(0, 300) : null,
    e.detail ? JSON.stringify(e.detail) : null,
  );
}

/** What each event means, in the words shown to the account owner. */
export const EVENT_LABELS: Record<string, string> = {
  signup: 'Account created',
  email_verified: 'Email address confirmed',
  login: 'Signed in',
  login_failed: 'Failed sign-in attempt',
  login_locked: 'Sign-in temporarily locked after repeated failures',
  logout: 'Signed out',
  session_revoked: 'A device was signed out',
  sessions_revoked_all: 'All other devices were signed out',
  refresh_reuse_detected: 'A sign-in token was used twice; that device was signed out',
  password_changed: 'Password changed',
  password_set: 'Password added',
  password_reset_requested: 'Password reset requested',
  password_reset: 'Password reset with an emailed code',
  email_change_requested: 'Email change requested',
  email_changed: 'Email address changed',
  google_login: 'Signed in with Google',
  google_linked: 'Google sign-in added',
  google_unlinked: 'Google sign-in removed',
  account_recovered_via_google: 'Unconfirmed password removed after Google sign-in',
  profile_updated: 'Profile updated',
  export: 'Data export downloaded',
  account_deleted: 'Account deleted',
  admin_disabled: 'Account disabled by the operator',
  admin_enabled: 'Account re-enabled by the operator',
  admin_sessions_revoked: 'All devices signed out by the operator',
  admin_verified: 'Email confirmed by the operator',
};
