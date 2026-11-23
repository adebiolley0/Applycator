import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Download, Laptop, LogOut, RefreshCw, Smartphone, Trash2 } from 'lucide-react';
import type { ActivityEvent, ServerInfo, SessionInfo } from '../../../shared/protocol';
import { fmtDate } from '../core/domain';
import {
  changePassword,
  confirmEmailChange,
  deleteAccount,
  exportAccount,
  listActivity,
  listDevices,
  loadAccount,
  requestEmailChange,
  signOutDevice,
  signOutOtherDevices,
  unlinkGoogle,
  updateName,
} from '../sync/account';
import { syncNow } from '../sync/engine';
import { startGoogle } from '../sync/google';
import { serverInfo, signOut, useSession, useSyncStatus } from '../sync/session';
import { explain } from './AuthPages';
import { GoogleG } from './Brand';
import { ICON, ICON_SMALL, Notice, SavedInput, Sheet, TextInput, TopBar, confirmDialog, toast } from './common';
import { SyncChip } from './SyncChip';
import { t } from '../i18n';
import { T } from '../i18n/T';

const GOOGLE = 'Google'; // i18n-ignore: brand name

const ago = (iso: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 2) return t('account.justNow');
  if (minutes < 60) return t('account.minutesAgo', { count: minutes });
  if (minutes < 60 * 24) return t('account.hoursAgo', { count: Math.round(minutes / 60) });
  return fmtDate(iso);
};

function Row(props: { title: ReactNode; detail?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="group-row">
      {props.icon}
      <span className="grow">
        <span style={{ display: 'block', fontWeight: 600 }}>{props.title}</span>
        {props.detail && <span className="small muted" style={{ display: 'block' }}>{props.detail}</span>}
      </span>
      {props.action}
    </div>
  );
}

export function AccountPage() {
  const session = useSession();
  const sync = useSyncStatus();
  const navigate = useNavigate();
  const [server, setServer] = useState<ServerInfo>();
  const [devices, setDevices] = useState<SessionInfo[]>();
  const [activity, setActivity] = useState<ActivityEvent[]>();
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<'password' | 'email' | 'delete' | 'activity'>();
  const signedIn = session.status === 'signedIn';

  const reload = () => {
    if (!signedIn) return;
    setError('');
    Promise.all([loadAccount(), listDevices().then(setDevices), serverInfo().then(setServer)]).catch((e) => setError(explain(e)));
  };
  useEffect(reload, [signedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session.status === 'loading' || session.status === 'guest') return <TopBar title={t('account.title')} back="/settings" width="narrow" />;
  const user = session.user;

  async function leave() {
    const first = await signOut();
    if (first.done) return;
    const ok = await confirmDialog({
      title: t('account.signOutAnywayTitle'),
      message: t('account.signOutAnywayMessage', { count: first.pending }),
      confirmLabel: t('account.signOutAndDiscard'),
      danger: true,
    });
    if (ok) await signOut({ force: true });
  }

  async function act(action: () => Promise<unknown>, done?: string) {
    setError('');
    try {
      await action();
      if (done) toast(done);
      reload();
    } catch (e) {
      setError(explain(e));
    }
  }

  return (
    <>
      <TopBar title={t('account.title')} sub={user.email} back="/settings" width="narrow" />
      <main className="page narrow">
        {error && <Notice tone="bad">{error}</Notice>}
        {session.status === 'expired' && <Notice>{t('account.expiredNotice')}</Notice>}

        <h2 className="section-label">{t('account.you')}</h2>
        <SavedInput label={t('account.name')} value={user.name} onSave={(name) => void act(() => updateName(name))} autoComplete="name" />
        <div className="group">
          <Row
            title={user.email}
            detail={user.emailVerified ? t('account.emailConfirmed') : t('account.emailNotConfirmed')}
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => setSheet('email')}>
                {t('account.change')}
              </button>
            }
          />
        </div>

        <h2 className="section-label">{t('account.signingIn')}</h2>
        <div className="group">
          <Row
            title={t('account.password')}
            detail={user.hasPassword ? t('account.passwordSet') : t('account.passwordNone')}
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => setSheet('password')}>
                {user.hasPassword ? t('account.change') : t('account.add')}
              </button>
            }
          />
          <Row
            icon={<GoogleG size={20} />}
            title={GOOGLE}
            detail={
              user.google.linked
                ? user.google.email
                  ? t('account.googleConnectedAs', { address: user.google.email })
                  : t('account.googleConnectedAsAccount')
                : server && !server.google.enabled
                  ? t('account.googleUnavailable')
                  : t('account.notConnected')
            }
            action={
              user.google.linked ? (
                <button
                  className="btn btn-small"
                  disabled={!signedIn || !user.hasPassword}
                  title={user.hasPassword ? undefined : t('account.addPasswordFirst')}
                  onClick={async () => {
                    if (await confirmDialog({ title: t('account.removeGoogleTitle'), message: t('account.removeGoogleMessage'), confirmLabel: t('account.remove') })) {
                      await act(unlinkGoogle, t('account.googleRemoved'));
                    }
                  }}
                >
                  {t('account.remove')}
                </button>
              ) : (
                <button className="btn btn-small" disabled={!signedIn || !server?.google.enabled} onClick={() => void act(() => startGoogle('link'))}>
                  {t('account.connect')}
                </button>
              )
            }
          />
        </div>
        {user.google.linked && !user.hasPassword && <p className="small muted" style={{ marginTop: 8 }}>{t('account.addPasswordBeforeRemoving')}</p>}

        <h2 className="section-label">{t('account.sync')}</h2>
        <div className="group">
          <Row
            title={<SyncChip />}
            detail={
              sync.error ??
              (sync.pending > 0
                ? t('account.changesWaiting', { count: sync.pending })
                : sync.lastSyncedAt
                  ? t('account.allSaved', { when: ago(new Date(sync.lastSyncedAt).toISOString()) })
                  : t('account.syncIntro'))
            }
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => (syncNow(), toast(t('common.syncing')))}>
                <RefreshCw {...ICON_SMALL} aria-hidden />
                {t('account.syncNow')}
              </button>
            }
          />
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          {t('account.keysNotSynced')}
        </p>

        <h2 className="section-label">{t('account.devices')}</h2>
        <div className="group">
          {(devices ?? []).map((d) => (
            <Row
              key={d.id}
              icon={d.platform !== 'web' || /iOS|iPhone|iPad|Android/.test(d.deviceName) ? <Smartphone {...ICON} aria-hidden /> : <Laptop {...ICON} aria-hidden />}
              title={
                <>
                  {d.deviceName} {d.current && <span className="badge badge-good">{t('account.thisDevice')}</span>}
                </>
              }
              detail={t(d.authMethod === 'google' ? 'account.deviceSignedInGoogle' : 'account.deviceSignedIn', { date: fmtDate(d.createdAt), when: ago(d.lastUsedAt) })}
              action={
                !d.current && (
                  <button className="btn btn-small" onClick={() => void act(() => signOutDevice(d.id), t('account.deviceSignedOut', { name: d.deviceName }))}>
                    {t('account.signOut')}
                  </button>
                )
              }
            />
          ))}
          {!devices && <Row title={signedIn ? t('account.loading') : t('account.signInToSeeDevices')} />}
        </div>
        <div className="row-wrap" style={{ marginTop: 10 }}>
          {(devices?.length ?? 0) > 1 && (
            <button className="btn btn-small" onClick={() => void act(signOutOtherDevices, t('account.othersSignedOut'))}>
              {t('account.signOutOthers')}
            </button>
          )}
          <button
            className="btn btn-small btn-quiet"
            disabled={!signedIn}
            onClick={() => {
              setSheet('activity');
              listActivity().then(setActivity, (e) => setError(explain(e)));
            }}
          >
            {t('account.recentActivity')}
          </button>
        </div>

        <h2 className="section-label">{t('account.yourData')}</h2>
        <div className="group">
          <Row
            icon={<Download {...ICON} aria-hidden />}
            title={t('account.downloadData')}
            detail={t('account.downloadDataDetail')}
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => void act(exportAccount)}>
                {t('account.download')}
              </button>
            }
          />
          <Row
            icon={<LogOut {...ICON} aria-hidden />}
            title={t('account.signOut')}
            detail={t('account.signOutDetail')}
            action={
              <button className="btn btn-small" onClick={() => void leave()}>
                {t('account.signOut')}
              </button>
            }
          />
          <Row
            icon={<Trash2 {...ICON} aria-hidden />}
            title={t('account.deleteAccount')}
            detail={t('account.deleteAccountDetail')}
            action={
              <button className="btn btn-small btn-danger" disabled={!signedIn} onClick={() => setSheet('delete')}>
                {t('account.delete')}
              </button>
            }
          />
        </div>
        <p className="small muted" style={{ marginTop: 14 }}>
          {t('account.memberSince', { date: fmtDate(user.createdAt) })}
          {Capacitor.isNativePlatform() ? '' : ' · '}
          {!Capacitor.isNativePlatform() && (
            <button className="link-btn" onClick={() => navigate('/privacy')}>
              {t('account.whatIsStored')}
            </button>
          )}
        </p>
      </main>

      {sheet === 'password' && <PasswordSheet hasPassword={user.hasPassword} onClose={() => setSheet(undefined)} onDone={reload} />}
      {sheet === 'email' && <EmailSheet hasPassword={user.hasPassword} devMailbox={Boolean(server?.devMailbox)} onClose={() => setSheet(undefined)} onDone={reload} />}
      {sheet === 'delete' && <DeleteSheet hasPassword={user.hasPassword} email={user.email} onClose={() => setSheet(undefined)} />}
      {sheet === 'activity' && (
        <Sheet title={t('account.recentActivity')} onClose={() => setSheet(undefined)}>
          <p className="small muted">{t('account.activityIntro')}</p>
          {!activity && <p className="muted">{t('account.loading')}</p>}
          <div className="timeline" style={{ marginTop: 14 }}>
            {(activity ?? []).map((e, i) => (
              <div key={i} className="timeline-item">
                <time>{fmtDate(e.at, true)}</time>
                <span>{e.event}</span>
                <span className="small muted" style={{ display: 'block' }}>
                  {[e.device, e.ip].filter(Boolean).join(' · ')}
                </span>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

function PasswordSheet(props: { hasPassword: boolean; onClose: () => void; onDone: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await changePassword(current, next);
      toast(props.hasPassword ? t('account.passwordChangedOthersOut') : t('account.passwordAdded'));
      props.onDone();
      props.onClose();
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title={props.hasPassword ? t('account.changePassword') : t('account.addAPassword')} onClose={props.onClose}>
      <form onSubmit={submit}>
        {error && <Notice tone="bad">{error}</Notice>}
        {props.hasPassword && <TextInput label={t('account.currentPassword')} type="password" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />}
        <TextInput label={t('account.newPassword')} type="password" value={next} onChange={setNext} autoComplete="new-password" hint={t('auth.passwordHint', { count: 10 })} />
        <button className="btn btn-primary btn-block" disabled={busy || !next || (props.hasPassword && !current)}>
          {props.hasPassword ? t('account.changePassword') : t('account.addPassword')}
        </button>
      </form>
    </Sheet>
  );
}

function EmailSheet(props: { hasPassword: boolean; devMailbox: boolean; onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState<'ask' | 'confirm'>('ask');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title={t('account.changeEmailTitle')} onClose={props.onClose}>
      {error && <Notice tone="bad">{error}</Notice>}
      {step === 'ask' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await requestEmailChange(email, password);
              setStep('confirm');
            });
          }}
        >
          <TextInput label={t('account.newEmail')} type="email" value={email} onChange={setEmail} autoComplete="email" inputMode="email" autoFocus />
          {props.hasPassword && <TextInput label={t('account.yourPassword')} type="password" value={password} onChange={setPassword} autoComplete="current-password" />}
          <button className="btn btn-primary btn-block" disabled={busy || !email.trim() || (props.hasPassword && !password)}>
            {t('account.sendConfirmationCode')}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await confirmEmailChange(code);
              toast(t('account.emailChanged'));
              props.onDone();
              props.onClose();
            });
          }}
        >
          <p>
            <T k="account.emailCodeSent" params={{ address: email }} tags={{ b: (s) => <strong>{s}</strong> }} />
          </p>
          {props.devMailbox && <Notice tone="info">{t('account.devMailbox', { path: '/dev/outbox' })}</Notice>}
          <label className="field">
            <span className="field-label">{t('auth.code')}</span>
            <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" aria-label={t('auth.code')} autoFocus />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6}>
            {t('account.confirmNewAddress')}
          </button>
        </form>
      )}
    </Sheet>
  );
}

function DeleteSheet(props: { hasPassword: boolean; email: string; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // The word in the current language; the English one is always accepted too.
  const confirmed = word === t('account.deleteWord') || word === 'DELETE';
  return (
    <Sheet title={t('account.deleteTitle')} onClose={props.onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await deleteAccount(password);
          } catch (err) {
            setError(explain(err));
            setBusy(false);
          }
        }}
      >
        <Notice tone="bad" role="status">
          {t('account.deleteWarning', { address: props.email })}
        </Notice>
        <p className="small">{t('account.copyFirst', { action: t('account.downloadData') })}</p>
        {error && <Notice tone="bad">{error}</Notice>}
        {props.hasPassword && <TextInput label={t('account.yourPassword')} type="password" value={password} onChange={setPassword} autoComplete="current-password" />}
        <TextInput label={t('account.typeToConfirm', { word: t('account.deleteWord') })} value={word} onChange={setWord} autoComplete="off" />
        <button className="btn btn-danger btn-block" disabled={busy || !confirmed || (props.hasPassword && !password)}>
          {t('account.deleteForGood')}
        </button>
      </form>
    </Sheet>
  );
}
