import { useSyncStatus } from '../sync/session';

const TEXT = { off: 'Sync is off', syncing: 'Syncing…', idle: 'In sync', offline: 'Offline', error: 'Sync problem' } as const;

/** A one-line summary of where sync stands. */
export function SyncChip() {
  const status = useSyncStatus();
  const waiting = status.pending > 0 && status.phase !== 'syncing' ? ` · ${status.pending} waiting` : '';
  return (
    <span className={`sync-chip is-${status.phase}`} title={status.error} role="status">
      <span className="dot" aria-hidden />
      {TEXT[status.phase]}
      {waiting}
    </span>
  );
}
