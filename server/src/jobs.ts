import { rmSync } from 'node:fs';
import { blobPath } from './blobs.ts';
import type { Ctx } from './context.ts';
import { deleteAccount } from './account/routes.ts';
import type { UserRow } from './auth/users.ts';

const DAY = 86_400_000;

export interface MaintenanceReport {
  expiredCodes: number;
  expiredSessions: number;
  unverifiedAccounts: number;
  auditEntries: number;
  tombstones: number;
  orphanFiles: number;
}

/**
 * Housekeeping that enforces the retention rules (see docs/DATA_GOVERNANCE.md).
 * Runs at start-up and then hourly; safe to run at any time and more than once.
 */
export function runMaintenance(ctx: Ctx): MaintenanceReport {
  const { db, config } = ctx;
  const now = ctx.now();

  const expiredCodes =
    db.run('DELETE FROM email_codes WHERE expires_at < ?', now - DAY).changes +
    db.run('DELETE FROM oauth_states WHERE expires_at < ?', now).changes +
    db.run('DELETE FROM login_tickets WHERE expires_at < ?', now).changes +
    db.run('DELETE FROM link_intents WHERE expires_at < ?', now).changes +
    db.run('DELETE FROM login_throttle WHERE updated_at < ? AND locked_until < ?', now - DAY, now).changes;

  // Ended sessions are kept for a month so the owner can still see them in an export, then dropped.
  const expiredSessions = db.run(
    'DELETE FROM sessions WHERE (revoked_at IS NOT NULL AND revoked_at < ?) OR idle_expires_at < ? OR absolute_expires_at < ?',
    now - 30 * DAY,
    now - 30 * DAY,
    now - 30 * DAY,
  ).changes;

  // Sign-ups that were never confirmed: the address was never proven, so nothing is owed to it.
  const stale = db.all<UserRow>('SELECT * FROM users WHERE email_verified_at IS NULL AND created_at < ?', now - config.retention.unverifiedDays * DAY);
  for (const user of stale) deleteAccount(ctx, user, { actor: 'system', reason: 'never confirmed' });

  const auditEntries = db.run('DELETE FROM audit_log WHERE at < ?', now - config.retention.auditDays * DAY).changes;

  // Forget old deletions, and remember up to where, so a device that was away longer knows to do a full comparison.
  const cutoff = now - config.retention.tombstoneDays * DAY;
  const tombstones = db.tx(() => {
    db.run(
      `UPDATE users SET tombstone_floor = MAX(tombstone_floor, COALESCE(
         (SELECT MAX(seq) FROM records r WHERE r.user_id = users.id AND r.deleted = 1 AND r.updated_at < ?), 0))
       WHERE id IN (SELECT DISTINCT user_id FROM records WHERE deleted = 1 AND updated_at < ?)`,
      cutoff,
      cutoff,
    );
    return db.run('DELETE FROM records WHERE deleted = 1 AND updated_at < ?', cutoff).changes;
  });

  // Files whose record never arrived (an upload that was abandoned half-way).
  const orphans = db.all<{ user_id: string; collection: string; id: string; size: number }>(
    `SELECT b.user_id, b.collection, b.id, b.size FROM blobs b
     WHERE b.created_at < ? AND NOT EXISTS (
       SELECT 1 FROM records r WHERE r.user_id = b.user_id AND r.collection = b.collection AND r.id = b.id AND r.deleted = 0)`,
    now - DAY,
  );
  for (const o of orphans) {
    db.tx(() => {
      db.run('DELETE FROM blobs WHERE user_id = ? AND collection = ? AND id = ?', o.user_id, o.collection, o.id);
      db.run('UPDATE users SET storage_bytes = MAX(0, storage_bytes - ?) WHERE id = ?', o.size, o.user_id);
    });
    rmSync(blobPath(ctx, o.user_id, o.collection, o.id), { force: true });
  }

  return { expiredCodes, expiredSessions, unverifiedAccounts: stale.length, auditEntries, tombstones, orphanFiles: orphans.length };
}

export function scheduleMaintenance(ctx: Ctx): () => void {
  const run = () => {
    try {
      const report = runMaintenance(ctx);
      if (Object.values(report).some((n) => n > 0)) ctx.log.info({ report }, 'Maintenance finished');
    } catch (err) {
      ctx.log.error({ err }, 'Maintenance failed');
    }
  };
  run();
  const timer = setInterval(run, 3_600_000);
  timer.unref();
  return () => clearInterval(timer);
}
