import { t, type MessageKey } from '../i18n';
import { useSyncStatus } from '../sync/session';

const TEXT: Record<string, MessageKey> = { off: 'common.syncOff', syncing: 'common.syncing', idle: 'common.inSync', offline: 'common.offline', error: 'common.syncProblem' };

/** A one-line summary of where sync stands. */
export function SyncChip() {
  const status = useSyncStatus();
  const waiting = status.pending > 0 && status.phase !== 'syncing' ? ` · ${t('common.waiting', { count: status.pending })}` : '';
  return (
    <span className={`sync-chip is-${status.phase}`} title={status.error} role="status">
      <span className="dot" aria-hidden />
      {t(TEXT[status.phase])}
      {waiting}
    </span>
  );
}
