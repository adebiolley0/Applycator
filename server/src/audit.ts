import type { Db } from './db.ts';
import en from './i18n/en.ts';
import { t, type Locale, type MessageKey } from './i18n/index.ts';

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

/** What an event means, in the words shown to the account owner (the `activity.*` messages). */
export function eventLabel(locale: Locale, event: string): string {
  const key = `activity.${event}`;
  return key in en ? t(locale, key as MessageKey) : event;
}
