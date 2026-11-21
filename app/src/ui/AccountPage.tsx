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

const ago = (iso: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 2) return 'just now';
  if (minutes < 60) return `${minutes} minutes ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} hours ago`;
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

  if (session.status === 'loading' || session.status === 'guest') return <TopBar title="Account" back="/settings" width="narrow" />;
  const user = session.user;

  async function leave() {
    const first = await signOut();
    if (first.done) return;
    const ok = await confirmDialog({
      title: 'Sign out anyway?',
      message: `${first.pending} change${first.pending === 1 ? '' : 's'} on this device could not be uploaded and will be lost.`,
      confirmLabel: 'Sign out and discard',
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
      <TopBar title="Account" sub={user.email} back="/settings" width="narrow" />
      <main className="page narrow">
        {error && <Notice tone="bad">{error}</Notice>}
        {session.status === 'expired' && <Notice>You are signed out on this device. Sign in again to manage your account and continue syncing.</Notice>}

        <h2 className="section-label">You</h2>
        <SavedInput label="Name" value={user.name} onSave={(name) => void act(() => updateName(name))} autoComplete="name" />
        <div className="group">
          <Row
            title={user.email}
            detail={user.emailVerified ? 'Your sign-in address, confirmed' : 'Not confirmed yet'}
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => setSheet('email')}>
                Change
              </button>
            }
          />
        </div>

        <h2 className="section-label">Signing in</h2>
        <div className="group">
          <Row
            title="Password"
            detail={user.hasPassword ? 'Set' : 'None yet. Add one to sign in without Google.'}
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => setSheet('password')}>
                {user.hasPassword ? 'Change' : 'Add'}
              </button>
            }
          />
          <Row
            icon={<GoogleG size={20} />}
            title="Google"
            detail={user.google.linked ? `Connected as ${user.google.email ?? 'your Google account'}` : server && !server.google.enabled ? 'Not available on this server' : 'Not connected'}
            action={
              user.google.linked ? (
                <button
                  className="btn btn-small"
                  disabled={!signedIn || !user.hasPassword}
                  title={user.hasPassword ? undefined : 'Add a password first, otherwise you could not sign in any more'}
                  onClick={async () => {
                    if (await confirmDialog({ title: 'Remove Google sign-in?', message: 'You will sign in with your email address and password only.', confirmLabel: 'Remove' })) {
                      await act(unlinkGoogle, 'Google sign-in removed');
                    }
                  }}
                >
                  Remove
                </button>
              ) : (
                <button className="btn btn-small" disabled={!signedIn || !server?.google.enabled} onClick={() => void act(() => startGoogle('link'))}>
                  Connect
                </button>
              )
            }
          />
        </div>
        {user.google.linked && !user.hasPassword && <p className="small muted" style={{ marginTop: 8 }}>Add a password before removing Google, so you can still sign in.</p>}

        <h2 className="section-label">Sync</h2>
        <div className="group">
          <Row
            title={<SyncChip />}
            detail={
              sync.error ??
              (sync.pending > 0
                ? `${sync.pending} change${sync.pending === 1 ? '' : 's'} waiting to be uploaded`
                : sync.lastSyncedAt
                  ? `Everything is saved to your account. Last checked ${ago(new Date(sync.lastSyncedAt).toISOString())}.`
                  : 'Your data is kept in step between your devices.')
            }
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => (syncNow(), toast('Syncing…'))}>
                <RefreshCw {...ICON_SMALL} aria-hidden />
                Sync now
              </button>
            }
          />
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          AI provider keys are not synced. They stay on the device where you typed them.
        </p>

        <h2 className="section-label">Devices</h2>
        <div className="group">
          {(devices ?? []).map((d) => (
            <Row
              key={d.id}
              icon={d.platform !== 'web' || /iOS|iPhone|iPad|Android/.test(d.deviceName) ? <Smartphone {...ICON} aria-hidden /> : <Laptop {...ICON} aria-hidden />}
              title={
                <>
                  {d.deviceName} {d.current && <span className="badge badge-good">This device</span>}
                </>
              }
              detail={`${d.authMethod === 'google' ? 'Signed in with Google' : 'Signed in'} ${fmtDate(d.createdAt)} · active ${ago(d.lastUsedAt)}`}
              action={
                !d.current && (
                  <button className="btn btn-small" onClick={() => void act(() => signOutDevice(d.id), `${d.deviceName} was signed out`)}>
                    Sign out
                  </button>
                )
              }
            />
          ))}
          {!devices && <Row title={signedIn ? 'Loading…' : 'Sign in to see your devices'} />}
        </div>
        <div className="row-wrap" style={{ marginTop: 10 }}>
          {(devices?.length ?? 0) > 1 && (
            <button className="btn btn-small" onClick={() => void act(signOutOtherDevices, 'All other devices were signed out')}>
              Sign out all other devices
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
            Recent activity
          </button>
        </div>

        <h2 className="section-label">Your data</h2>
        <div className="group">
          <Row
            icon={<Download {...ICON} aria-hidden />}
            title="Download my data"
            detail="Everything stored in your account, as a ZIP archive"
            action={
              <button className="btn btn-small" disabled={!signedIn} onClick={() => void act(exportAccount)}>
                Download
              </button>
            }
          />
          <Row
            icon={<LogOut {...ICON} aria-hidden />}
            title="Sign out"
            detail="Removes your data from this device. It stays in your account."
            action={
              <button className="btn btn-small" onClick={() => void leave()}>
                Sign out
              </button>
            }
          />
          <Row
            icon={<Trash2 {...ICON} aria-hidden />}
            title="Delete account"
            detail="Erases your account and everything in it, for good"
            action={
              <button className="btn btn-small btn-danger" disabled={!signedIn} onClick={() => setSheet('delete')}>
                Delete
              </button>
            }
          />
        </div>
        <p className="small muted" style={{ marginTop: 14 }}>
          Member since {fmtDate(user.createdAt)}
          {Capacitor.isNativePlatform() ? '' : ' · '}
          {!Capacitor.isNativePlatform() && (
            <button className="link-btn" onClick={() => navigate('/privacy')}>
              What is stored, and where
            </button>
          )}
        </p>
      </main>

      {sheet === 'password' && <PasswordSheet hasPassword={user.hasPassword} onClose={() => setSheet(undefined)} onDone={reload} />}
      {sheet === 'email' && <EmailSheet hasPassword={user.hasPassword} devMailbox={Boolean(server?.devMailbox)} onClose={() => setSheet(undefined)} onDone={reload} />}
      {sheet === 'delete' && <DeleteSheet hasPassword={user.hasPassword} email={user.email} onClose={() => setSheet(undefined)} />}
      {sheet === 'activity' && (
        <Sheet title="Recent activity" onClose={() => setSheet(undefined)}>
          <p className="small muted">Sign-ins and changes to your account. If something here was not you, change your password and sign out your other devices.</p>
          {!activity && <p className="muted">Loading…</p>}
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
      toast(props.hasPassword ? 'Password changed. Your other devices were signed out.' : 'Password added');
      props.onDone();
      props.onClose();
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title={props.hasPassword ? 'Change password' : 'Add a password'} onClose={props.onClose}>
      <form onSubmit={submit}>
        {error && <Notice tone="bad">{error}</Notice>}
        {props.hasPassword && <TextInput label="Current password" type="password" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />}
        <TextInput label="New password" type="password" value={next} onChange={setNext} autoComplete="new-password" hint="At least 10 characters. A few unrelated words work well." />
        <button className="btn btn-primary btn-block" disabled={busy || !next || (props.hasPassword && !current)}>
          {props.hasPassword ? 'Change password' : 'Add password'}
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
    <Sheet title="Change email address" onClose={props.onClose}>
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
          <TextInput label="New email address" type="email" value={email} onChange={setEmail} autoComplete="email" inputMode="email" autoFocus />
          {props.hasPassword && <TextInput label="Your password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />}
          <button className="btn btn-primary btn-block" disabled={busy || !email.trim() || (props.hasPassword && !password)}>
            Send confirmation code
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await confirmEmailChange(code);
              toast('Email address changed');
              props.onDone();
              props.onClose();
            });
          }}
        >
          <p>
            If <strong>{email}</strong> can be used, a 6-digit code is on its way to it. Your address changes once you enter the code.
          </p>
          {props.devMailbox && <Notice tone="info">Test server: read the code in the development mailbox (/dev/outbox).</Notice>}
          <label className="field">
            <span className="field-label">Code</span>
            <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" aria-label="Code" autoFocus />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6}>
            Confirm new address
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
  return (
    <Sheet title="Delete your account" onClose={props.onClose}>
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
          This erases the account {props.email} and everything in it: applications, vault, documents and drafts, on the server and on this device. It cannot be undone.
        </Notice>
        <p className="small">Want a copy first? Close this and choose “Download my data”.</p>
        {error && <Notice tone="bad">{error}</Notice>}
        {props.hasPassword && <TextInput label="Your password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />}
        <TextInput label="Type DELETE to confirm" value={word} onChange={setWord} autoComplete="off" />
        <button className="btn btn-danger btn-block" disabled={busy || word !== 'DELETE' || (props.hasPassword && !password)}>
          Delete my account for good
        </button>
      </form>
    </Sheet>
  );
}
