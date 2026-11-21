import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Check, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import type { AuthResponse, ServerInfo } from '../../../shared/protocol';
import { ApiError, NoServerError, OfflineError, needsServerUrl, saveServerUrl, savedServerUrl, serverUrl } from '../sync/api';
import { setLocal } from '../db';
import { finishGoogle, startGoogle, type GoogleOutcome } from '../sync/google';
import { abandon, attach, canConfirm, forgotPassword, resendVerification, resetPassword, serverInfo, signIn, signUp, useSession, verifyEmail } from '../sync/session';
import { BrandMark, GoogleG, Wordmark } from './Brand';
import { ICON_SMALL, Notice, Sheet, TextInput, toast } from './common';

/** Turns any failure into a sentence for the person. */
export function explain(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'account_locked' && e.retryAfter) {
      const minutes = Math.ceil(e.retryAfter / 60);
      return `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or reset your password.`;
    }
    if (e.code === 'rate_limited') return 'Too many attempts. Wait a moment and try again.';
    return e.message;
  }
  if (e instanceof OfflineError) return 'Could not reach the server. Check your connection and try again.';
  if (e instanceof NoServerError) return 'Enter the address of your Applycator server first.';
  return e instanceof Error ? e.message : String(e);
}

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="row" style={{ gap: 10 }}>
          <span className="wordmark" style={{ fontSize: '1.9rem' }}>
            Applycator
          </span>
        </div>
        <blockquote>
          Every application, <em>in good order.</em>
        </blockquote>
        <ul>
          <li>
            <Check {...ICON_SMALL} aria-hidden />
            Paste a job link. Applycator reads the posting and lists what they ask for.
          </li>
          <li>
            <Check {...ICON_SMALL} aria-hidden />
            Keep your experience in one vault and reuse it in every application.
          </li>
          <li>
            <Check {...ICON_SMALL} aria-hidden />
            Write on your computer, check on your phone. Everything stays in step.
          </li>
        </ul>
      </aside>
      <main className="auth-main">
        <div className="auth-brand only-narrow">
          <BrandMark />
          <Wordmark />
        </div>
        <div className="auth-body">{children}</div>
        <footer className="auth-foot">
          <Link to="/privacy">What Applycator stores, and where</Link>
        </footer>
      </main>
    </div>
  );
}

/** What the server offers (Google sign-in, open sign-up). `undefined` while loading, `null` when it cannot be reached. */
function useServer(): { info: ServerInfo | null | undefined; retry: () => void } {
  const [info, setInfo] = useState<ServerInfo | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setInfo(undefined);
    serverInfo(controller.signal).then(setInfo, () => !controller.signal.aborted && setInfo(null));
    return () => controller.abort();
  }, [attempt]);
  return { info, retry: () => setAttempt((n) => n + 1) };
}

/** Phone builds (and local testing) can point the app at a server. */
function ServerAddress({ info, onSaved }: { info: ServerInfo | null | undefined; onSaved: () => void }) {
  const native = Capacitor.isNativePlatform();
  const [editing, setEditing] = useState(needsServerUrl());
  const [url, setUrl] = useState(savedServerUrl() || serverUrl() || '');
  if (!native && info !== null) return null;

  if (!editing) {
    return (
      <>
        {info === null && (
          <Notice tone="bad">
            Could not reach the server{serverUrl() ? ` at ${serverUrl()}` : ''}. Is it running?{' '}
            <button className="link-btn" onClick={onSaved}>
              Try again
            </button>
          </Notice>
        )}
        <p className="small muted">
          Server: {serverUrl() || 'this site'}{' '}
          <button className="link-btn" onClick={() => setEditing(true)}>
            Change
          </button>
        </p>
      </>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveServerUrl(url);
        setEditing(false);
        onSaved();
      }}
    >
      <TextInput
        label="Server address"
        type="url"
        value={url}
        onChange={setUrl}
        placeholder="https://applycator.example.com"
        hint="Where your Applycator server runs. For a server on your own computer, use its address on your network, for example http://192.168.1.20:8787."
      />
      <button className="btn btn-block" style={{ marginBottom: 18 }}>
        Use this server
      </button>
    </form>
  );
}

function GoogleButton({ info, onError }: { info: ServerInfo | null | undefined; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  if (!info?.google.enabled) return null;
  return (
    <>
      <button
        type="button"
        className="btn btn-google btn-block"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          startGoogle('signin').catch((e) => {
            setBusy(false);
            onError(explain(e));
          });
        }}
      >
        <GoogleG />
        Continue with Google
      </button>
      <div className="divider">or</div>
    </>
  );
}

/** Finishes any kind of sign-in, including the question that comes up when this device holds another account's data. */
function useFinishSignIn() {
  const navigate = useNavigate();
  const session = useSession();
  const [question, setQuestion] = useState<{ previousEmail: string; pending: AuthResponse }>();
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState<{ isNewUser: boolean }>();

  // Leave the sign-in screen once the rest of the app has seen the new session.
  useEffect(() => {
    if (!finished || session.status !== 'signedIn') return;
    toast(finished.isNewUser ? 'Welcome to Applycator' : 'Signed in. Your data is syncing.');
    navigate('/', { replace: true });
  }, [finished, session.status, navigate]);
  const done = (isNewUser: boolean) => setFinished({ isNewUser });
  const finish = async (auth: AuthResponse) => {
    const result = await attach(auth);
    if (result.status === 'ok') done(result.isNewUser);
    else setQuestion(result);
  };
  const choose = async (choice: 'merge' | 'replace') => {
    if (!question) return;
    setBusy(true);
    try {
      await attach(question.pending, choice);
      done(false);
    } finally {
      setBusy(false);
    }
  };
  const cancel = () => {
    if (question) void abandon(question.pending);
    setQuestion(undefined);
  };

  const same = question?.previousEmail === question?.pending.user.email;
  const dialog = question ? (
    <Sheet title={same ? 'Keep what is on this device?' : 'This device has another account’s data'} onClose={cancel} dialog>
      <p>
        {same
          ? 'This device was connected to an earlier account with the same address. You can keep what is stored here and add it to this account, or remove it.'
          : `This device still holds the data of ${question.previousEmail}. You are signing in as ${question.pending.user.email}.`}
      </p>
      <div className="stack" style={{ marginTop: 14 }}>
        <button className={`btn ${same ? 'btn-primary' : ''}`} disabled={busy} onClick={() => choose('merge')}>
          Keep it and add it to {same ? 'this account' : question.pending.user.email}
        </button>
        <button className={`btn ${same ? '' : 'btn-primary'}`} disabled={busy} onClick={() => choose('replace')}>
          Remove it from this device
        </button>
        <button className="btn btn-quiet" disabled={busy} onClick={cancel}>
          Cancel
        </button>
      </div>
    </Sheet>
  ) : null;
  return { finish, dialog };
}

function PasswordField(props: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; error?: string; hint?: ReactNode; meter?: boolean }) {
  const [shown, setShown] = useState(false);
  const length = [...props.value].length;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(props.value)).length;
  const score = length === 0 ? 0 : length < 10 ? 1 : Math.min(4, 2 + (length >= 14 ? 1 : 0) + (kinds >= 3 || length >= 20 ? 1 : 0));
  return (
    <div className="field">
      <label className="field-label" htmlFor={`pw-${props.autoComplete}`}>
        {props.label}
      </label>
      <div className="row" style={{ gap: 4 }}>
        <input
          id={`pw-${props.autoComplete}`}
          className="grow"
          type={shown ? 'text' : 'password'}
          value={props.value}
          autoComplete={props.autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={props.error ? true : undefined}
          onChange={(e) => props.onChange(e.target.value)}
        />
        <button type="button" className="icon-btn" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown((v) => !v)}>
          {shown ? <EyeOff size={20} strokeWidth={1.75} /> : <Eye size={20} strokeWidth={1.75} />}
        </button>
      </div>
      {props.meter && (
        <div className="strength" aria-hidden>
          {[1, 2, 3, 4].map((n) => (
            <i key={n} className={score >= n ? 'on' : ''} />
          ))}
        </div>
      )}
      {props.error ? <span className="field-error">{props.error}</span> : props.hint ? <span className="field-hint">{props.hint}</span> : null}
    </div>
  );
}

const Busy = () => <LoaderCircle {...ICON_SMALL} className="spin" aria-hidden />;

// ---------------------------------------------------------------------------------------------

export function WelcomePage() {
  const { info, retry } = useServer();
  const [error, setError] = useState('');
  return (
    <AuthLayout>
      <h1 className="only-narrow">Your job search, in good order.</h1>
      <h1 className="only-wide">Get started</h1>
      <p className="auth-lead">Track every application, keep your experience in one vault, and write better answers, on your phone and your computer.</p>
      {error && <Notice tone="bad">{error}</Notice>}
      <ServerAddress info={info} onSaved={retry} />
      <GoogleButton info={info} onError={setError} />
      <div className="stack">
        <Link className="btn btn-primary btn-block" to="/signup">
          Create an account
        </Link>
        <Link className="btn btn-block" to="/signin">
          I already have an account
        </Link>
      </div>
      <div className="divider">or</div>
      <button
        className="btn btn-quiet btn-block"
        // The app opens as soon as this choice is stored.
        onClick={() => void setLocal('localOnly', true)}
      >
        Use it on this device only
      </button>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 8 }}>
        No account needed. Nothing leaves this device, and you can add an account later without losing anything.
      </p>
    </AuthLayout>
  );
}

export function SignInPage() {
  const navigate = useNavigate();
  const { info, retry } = useServer();
  const { finish, dialog } = useFinishSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await finish(await signIn(email, password));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'email_not_verified') navigate(`/verify?email=${encodeURIComponent(email.trim())}`);
      else setError(explain(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1>Welcome back</h1>
      <p className="auth-lead">Sign in to pick up where you left off.</p>
      {error && <Notice tone="bad">{error}</Notice>}
      <ServerAddress info={info} onSaved={retry} />
      <GoogleButton info={info} onError={setError} />
      <form onSubmit={submit}>
        <TextInput label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" required autoFocus />
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        <button className="btn btn-primary btn-block" disabled={busy || !email.trim() || !password}>
          {busy && <Busy />}
          Sign in
        </button>
      </form>
      <p className="small link-row">
        <Link to="/forgot">Forgot your password?</Link>
        <Link to="/signup">Create an account</Link>
      </p>
      <p className="small muted link-row">
        <Link to="/welcome">Back</Link>
      </p>
      {dialog}
    </AuthLayout>
  );
}

export function SignUpPage() {
  const navigate = useNavigate();
  const { info, retry } = useServer();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const minLength = info?.password.minLength ?? 10;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      await signUp({ email, password, name });
      navigate(`/verify?email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setFields(err.fields);
      if (!(err instanceof ApiError && err.code === 'weak_password')) setError(explain(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1>Create your account</h1>
      <p className="auth-lead">Your applications and vault, safe and in step on all your devices.</p>
      {info?.signup === 'closed' && <Notice>New accounts cannot be created on this server right now.</Notice>}
      {error && <Notice tone="bad">{error}</Notice>}
      <ServerAddress info={info} onSaved={retry} />
      <GoogleButton info={info} onError={setError} />
      <form onSubmit={submit}>
        <TextInput label="Your name" value={name} onChange={setName} autoComplete="name" error={fields.name} />
        <TextInput label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" required error={fields.email} />
        <PasswordField
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          meter
          error={fields.password}
          hint={`At least ${minLength} characters. A few unrelated words work well.`}
        />
        <label className="check-row" style={{ marginBottom: 10 }}>
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          <span className="small">
            I have read <Link to="/privacy">what Applycator stores and where</Link>, and agree to it.
          </span>
        </label>
        <button className="btn btn-primary btn-block" disabled={busy || !email.trim() || [...password].length < minLength || !accepted}>
          {busy && <Busy />}
          Create account
        </button>
      </form>
      <p className="small" style={{ marginTop: 16 }}>
        Already have an account? <Link to="/signin">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const { info } = useServer();
  const { finish, dialog } = useFinishSignIn();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  const [failures, setFailures] = useState(0);
  // An address can only be confirmed from the device that asked for the account (or signed in to it).
  const mayConfirm = canConfirm(email);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await finish(await verifyEmail(email, code));
    } catch (err) {
      setError(explain(err));
      setFailures((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1>Check your email</h1>
      <p className="auth-lead">
        We sent a 6-digit code to <strong>{email || 'your address'}</strong>. Enter it here to confirm it is yours.
      </p>
      {info?.devMailbox && (
        <Notice tone="info">
          This is a test server, so no email is sent. Read the code in the{' '}
          <a href={`${serverUrl() ?? ''}/dev/outbox`} target="_blank" rel="noreferrer">
            development mailbox
          </a>
          .
        </Notice>
      )}
      {!mayConfirm && (
        <Notice tone="warn">
          For your security the code only works on the device that asked for the account. <Link to="/signin">Sign in here</Link> with your email and password first, and you will be
          brought back to enter it.
        </Notice>
      )}
      {error && <Notice tone="bad">{error}</Notice>}
      {failures >= 2 && (
        <p className="small muted">
          Still not working? If an account was requested for this address more than once, only the most recent request can be confirmed.{' '}
          <Link to="/signup">Create the account again</Link> to get a code that works here.
        </p>
      )}
      <form onSubmit={submit}>
        <label className="field">
          <span className="field-label">Code</span>
          <input
            className="code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            aria-label="Code"
            autoFocus
          />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6}>
          {busy && <Busy />}
          Confirm
        </button>
      </form>
      <p className="small muted" style={{ marginTop: 16 }}>
        Nothing arrived? Check your spam folder, or{' '}
        <button
          className="link-btn"
          disabled={resent}
          onClick={async () => {
            await resendVerification(email).catch(() => undefined);
            setResent(true);
            toast('If that address is waiting for a code, a new one is on its way.');
            setTimeout(() => setResent(false), 45_000);
          }}
        >
          send a new code
        </button>
        . <Link to="/signup">Use a different address</Link>
      </p>
      {dialog}
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { info } = useServer();
  const [step, setStep] = useState<'ask' | 'reset'>('ask');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setFields({});
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'weak_password' && err.fields) setFields({ password: err.fields.password ?? err.message });
      else setError(explain(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1>{step === 'ask' ? 'Reset your password' : 'Choose a new password'}</h1>
      {error && <Notice tone="bad">{error}</Notice>}
      {step === 'ask' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await forgotPassword(email);
              setStep('reset');
            });
          }}
        >
          <p className="auth-lead">Enter the email address of your account and we will send you a code.</p>
          <TextInput label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" required autoFocus />
          <button className="btn btn-primary btn-block" disabled={busy || !email.trim()}>
            {busy && <Busy />}
            Send code
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await resetPassword(email, code, password);
              toast('Password changed. Sign in with the new one.');
              navigate('/signin', { replace: true });
            });
          }}
        >
          <p className="auth-lead">
            If <strong>{email}</strong> has an account, an 8-digit code is on its way. It works for 15 minutes.
          </p>
          {info?.devMailbox && (
            <Notice tone="info">
              Test server: read the code in the{' '}
              <a href={`${serverUrl() ?? ''}/dev/outbox`} target="_blank" rel="noreferrer">
                development mailbox
              </a>
              .
            </Notice>
          )}
          <label className="field">
            <span className="field-label">Code</span>
            <input className="code-input" style={{ letterSpacing: '0.18em' }} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" aria-label="Code" autoFocus />
          </label>
          <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" meter error={fields.password} />
          <button className="btn btn-primary btn-block" disabled={busy || code.length !== 8 || !password}>
            {busy && <Busy />}
            Change password
          </button>
          <p className="small muted" style={{ marginTop: 12 }}>
            Changing your password signs out all your devices.
          </p>
        </form>
      )}
      <p className="small link-row">
        <Link to="/signin">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}

// One-time tickets must be used exactly once, even though effects can run twice during development.
const exchanges = new Map<string, Promise<GoogleOutcome>>();

export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { finish, dialog } = useFinishSignIn();
  const [error, setError] = useState('');
  const handled = useRef(false);

  useEffect(() => {
    const key = params.toString();
    let outcome = exchanges.get(key);
    if (!outcome) exchanges.set(key, (outcome = finishGoogle(params)));
    void outcome.then(async (result) => {
      if (handled.current) return;
      handled.current = true;
      if (result.status === 'signedIn') await finish(result.auth);
      else if (result.status === 'linked') {
        toast('Google sign-in was added to your account');
        navigate('/account', { replace: true });
      } else setError(result.reason);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthLayout>
      {error ? (
        <>
          <h1>That did not work</h1>
          <Notice tone="bad">{error}</Notice>
          <Link className="btn btn-primary btn-block" to="/signin" replace>
            Back to sign in
          </Link>
        </>
      ) : (
        <>
          <h1>Signing you in…</h1>
          <p className="auth-lead row">
            <Busy /> One moment.
          </p>
        </>
      )}
      {dialog}
    </AuthLayout>
  );
}

export function PrivacyPage() {
  const navigate = useNavigate();
  return (
    <div className="auth">
      <main className="auth-main" style={{ maxWidth: 680, width: '100%', flex: 1, margin: '0 auto', justifyContent: 'flex-start' }}>
        <div className="auth-brand">
          <BrandMark />
          <Wordmark />
        </div>
        <h1>What Applycator stores, and where</h1>
        <p className="auth-lead">The short version: your data is yours. It is kept to run the app for you, and for nothing else.</p>

        <h2 className="section-label">On your device</h2>
        <p>Everything you enter is stored on the device first, so the app works without a connection. Without an account, it never leaves that device.</p>

        <h2 className="section-label">With an account</h2>
        <p>
          A copy of your applications, vault entries, documents, drafts and settings is kept on the server so that your devices stay in step. It is encrypted where it is stored. The server also keeps what an account needs: your
          email address and name, a one-way hash of your password (never the password), and, if you use it, the identifier of your Google account.
        </p>
        <p>For your security the server records sign-ins and account changes (time, IP address, browser). You can see this record under Account. It is deleted after 180 days.</p>

        <h2 className="section-label">What never reaches the server</h2>
        <p>Keys for AI providers stay on the device where you typed them. When you use an AI feature, the text it needs goes straight from your device to the provider you chose, under your own key.</p>

        <h2 className="section-label">What is not done</h2>
        <p>No advertising, no analytics, no tracking, no selling or sharing of your data. Emails are plain text with no tracking.</p>

        <h2 className="section-label">Your choices</h2>
        <p>
          Under Account you can download everything the server holds about you, sign out any device, and delete your account. Deleting it erases your data from the server at once. Sign-ups that are never confirmed are removed
          after 7 days.
        </p>

        <h2 className="section-label">Terms</h2>
        <p>Use Applycator for your own job search. Do not try to access other people’s accounts or disrupt the service. The service is provided as it is, without a guarantee that it is always available: keep your own copies of documents that matter.</p>
        <p className="small muted">Draft for testing. Before this is offered to the public, have these texts reviewed and name the operator and a contact address here.</p>

        <button className="btn" style={{ alignSelf: 'flex-start', marginTop: 12 }} onClick={() => navigate(-1)}>
          Back
        </button>
      </main>
    </div>
  );
}
