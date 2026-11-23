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
import { t } from '../i18n';
import { T } from '../i18n/T';
import { LanguagePicker } from './LanguagePicker';

/** Turns any failure into a sentence for the person. */
export function explain(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'account_locked' && e.retryAfter) {
      return t('errors.locked', { count: Math.ceil(e.retryAfter / 60) });
    }
    if (e.code === 'rate_limited') return t('errors.rateLimited');
    return e.message;
  }
  if (e instanceof OfflineError) return t('errors.offline');
  if (e instanceof NoServerError) return t('errors.noServer');
  return e instanceof Error ? e.message : String(e);
}

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="row" style={{ gap: 10 }}>
          <span className="wordmark" style={{ fontSize: '1.9rem' }}>
            {'Applycator' /* i18n-ignore: brand name */}
          </span>
        </div>
        <blockquote>
          <T k="auth.tagline" tags={{ em: (s) => <em>{s}</em> }} />
        </blockquote>
        <ul>
          <li>
            <Check {...ICON_SMALL} aria-hidden />
            {t('auth.featurePaste')}
          </li>
          <li>
            <Check {...ICON_SMALL} aria-hidden />
            {t('auth.featureVault')}
          </li>
          <li>
            <Check {...ICON_SMALL} aria-hidden />
            {t('auth.featureDevices')}
          </li>
        </ul>
      </aside>
      <main className="auth-main">
        <div className="auth-brand only-narrow">
          <BrandMark />
          <Wordmark />
        </div>
        <div className="auth-body">{children}</div>
        <footer className="auth-foot row-wrap" style={{ justifyContent: 'space-between', gap: 12 }}>
          <Link to="/privacy">{t('auth.privacyTitle')}</Link>
          <LanguagePicker compact />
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
            {serverUrl() ? t('auth.serverUnreachableAt', { url: serverUrl() ?? '' }) : t('auth.serverUnreachable')}{' '}
            <button className="link-btn" onClick={onSaved}>
              {t('auth.tryAgain')}
            </button>
          </Notice>
        )}
        <p className="small muted">
          {serverUrl() ? t('auth.serverIs', { url: serverUrl() ?? '' }) : t('auth.serverIsThisSite')}{' '}
          <button className="link-btn" onClick={() => setEditing(true)}>
            {t('auth.change')}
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
        label={t('auth.serverAddress')}
        type="url"
        value={url}
        onChange={setUrl}
        placeholder="https://applycator.example.com" // i18n-ignore: sample address
        hint={t('auth.serverAddressHint', { example: 'http://192.168.1.20:8787' })}
      />
      <button className="btn btn-block" style={{ marginBottom: 18 }}>
        {t('auth.useThisServer')}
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
        {t('auth.continueWithGoogle')}
      </button>
      <div className="divider">{t('auth.or')}</div>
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
    toast(finished.isNewUser ? t('auth.welcomeToast') : t('auth.signedInToast'));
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
    <Sheet title={same ? t('auth.keepDataTitle') : t('auth.otherAccountTitle')} onClose={cancel} dialog>
      <p>{same ? t('auth.keepDataSameAccount') : t('auth.keepDataOtherAccount', { previous: question.previousEmail, address: question.pending.user.email })}</p>
      <div className="stack" style={{ marginTop: 14 }}>
        <button className={`btn ${same ? 'btn-primary' : ''}`} disabled={busy} onClick={() => choose('merge')}>
          {same ? t('auth.keepAndAddToThisAccount') : t('auth.keepAndAddTo', { address: question.pending.user.email })}
        </button>
        <button className={`btn ${same ? '' : 'btn-primary'}`} disabled={busy} onClick={() => choose('replace')}>
          {t('auth.removeFromDevice')}
        </button>
        <button className="btn btn-quiet" disabled={busy} onClick={cancel}>
          {t('common.cancel')}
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
        <button type="button" className="icon-btn" aria-label={shown ? t('auth.hidePassword') : t('auth.showPassword')} aria-pressed={shown} onClick={() => setShown((v) => !v)}>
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

/** The test server's mailbox, where codes can be read without sending email. */
const mailboxLink = (text: string) => (
  <a href={`${serverUrl() ?? ''}/dev/outbox`} target="_blank" rel="noreferrer">
    {text}
  </a>
);

// ---------------------------------------------------------------------------------------------

export function WelcomePage() {
  const { info, retry } = useServer();
  const [error, setError] = useState('');
  return (
    <AuthLayout>
      <h1 className="only-narrow">{t('auth.welcomeTitle')}</h1>
      <h1 className="only-wide">{t('auth.getStarted')}</h1>
      <p className="auth-lead">{t('auth.welcomeLead')}</p>
      {error && <Notice tone="bad">{error}</Notice>}
      <ServerAddress info={info} onSaved={retry} />
      <GoogleButton info={info} onError={setError} />
      <div className="stack">
        <Link className="btn btn-primary btn-block" to="/signup">
          {t('auth.createAnAccount')}
        </Link>
        <Link className="btn btn-block" to="/signin">
          {t('auth.haveAccount')}
        </Link>
      </div>
      <div className="divider">{t('auth.or')}</div>
      <button
        className="btn btn-quiet btn-block"
        // The app opens as soon as this choice is stored.
        onClick={() => void setLocal('localOnly', true)}
      >
        {t('auth.useLocally')}
      </button>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 8 }}>
        {t('auth.useLocallyHint')}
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
      <h1>{t('auth.signInTitle')}</h1>
      <p className="auth-lead">{t('auth.signInLead')}</p>
      {error && <Notice tone="bad">{error}</Notice>}
      <ServerAddress info={info} onSaved={retry} />
      <GoogleButton info={info} onError={setError} />
      <form onSubmit={submit}>
        <TextInput label={t('auth.email')} type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" required autoFocus />
        <PasswordField label={t('auth.password')} value={password} onChange={setPassword} autoComplete="current-password" />
        <button className="btn btn-primary btn-block" disabled={busy || !email.trim() || !password}>
          {busy && <Busy />}
          {t('common.signIn')}
        </button>
      </form>
      <p className="small link-row">
        <Link to="/forgot">{t('auth.forgotPassword')}</Link>
        <Link to="/signup">{t('auth.createAnAccount')}</Link>
      </p>
      <p className="small muted link-row">
        <Link to="/welcome">{t('common.back')}</Link>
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
      <h1>{t('auth.signUpTitle')}</h1>
      <p className="auth-lead">{t('auth.signUpLead')}</p>
      {info?.signup === 'closed' && <Notice>{t('auth.signUpClosed')}</Notice>}
      {error && <Notice tone="bad">{error}</Notice>}
      <ServerAddress info={info} onSaved={retry} />
      <GoogleButton info={info} onError={setError} />
      <form onSubmit={submit}>
        <TextInput label={t('auth.yourName')} value={name} onChange={setName} autoComplete="name" error={fields.name} />
        <TextInput label={t('auth.email')} type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" required error={fields.email} />
        <PasswordField
          label={t('auth.password')}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          meter
          error={fields.password}
          hint={t('auth.passwordHint', { count: minLength })}
        />
        <label className="check-row" style={{ marginBottom: 10 }}>
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          <span className="small">
            <T k="auth.acceptPrivacy" tags={{ link: (s) => <Link to="/privacy">{s}</Link> }} />
          </span>
        </label>
        <button className="btn btn-primary btn-block" disabled={busy || !email.trim() || [...password].length < minLength || !accepted}>
          {busy && <Busy />}
          {t('auth.createAccount')}
        </button>
      </form>
      <p className="small" style={{ marginTop: 16 }}>
        <T k="auth.haveAccountSignIn" tags={{ link: (s) => <Link to="/signin">{s}</Link> }} />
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
      <h1>{t('auth.verifyTitle')}</h1>
      <p className="auth-lead">
        <T k={email ? 'auth.verifyLead' : 'auth.verifyLeadNoEmail'} params={{ address: email }} tags={{ b: (s) => <strong>{s}</strong> }} />
      </p>
      {info?.devMailbox && (
        <Notice tone="info">
          <T k="auth.devMailbox" tags={{ link: mailboxLink }} />
        </Notice>
      )}
      {!mayConfirm && (
        <Notice tone="warn">
          <T k="auth.confirmOnOtherDevice" tags={{ link: (s) => <Link to="/signin">{s}</Link> }} />
        </Notice>
      )}
      {error && <Notice tone="bad">{error}</Notice>}
      {failures >= 2 && (
        <p className="small muted">
          <T k="auth.stillNotWorking" tags={{ link: (s) => <Link to="/signup">{s}</Link> }} />
        </p>
      )}
      <form onSubmit={submit}>
        <label className="field">
          <span className="field-label">{t('auth.code')}</span>
          <input
            className="code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            aria-label={t('auth.code')}
            autoFocus
          />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6}>
          {busy && <Busy />}
          {t('common.confirm')}
        </button>
      </form>
      <p className="small muted" style={{ marginTop: 16 }}>
        <T
          k="auth.nothingArrived"
          tags={{
            resend: (s) => (
              <button
                className="link-btn"
                disabled={resent}
                onClick={async () => {
                  await resendVerification(email).catch(() => undefined);
                  setResent(true);
                  toast(t('auth.codeResent'));
                  setTimeout(() => setResent(false), 45_000);
                }}
              >
                {s}
              </button>
            ),
            link: (s) => <Link to="/signup">{s}</Link>,
          }}
        />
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
      <h1>{step === 'ask' ? t('auth.resetTitle') : t('auth.newPasswordTitle')}</h1>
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
          <p className="auth-lead">{t('auth.forgotLead')}</p>
          <TextInput label={t('auth.email')} type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" required autoFocus />
          <button className="btn btn-primary btn-block" disabled={busy || !email.trim()}>
            {busy && <Busy />}
            {t('auth.sendCode')}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await resetPassword(email, code, password);
              toast(t('auth.passwordChanged'));
              navigate('/signin', { replace: true });
            });
          }}
        >
          <p className="auth-lead">
            <T k="auth.resetCodeSent" params={{ address: email }} tags={{ b: (s) => <strong>{s}</strong> }} />
          </p>
          {info?.devMailbox && (
            <Notice tone="info">
              <T k="auth.devMailboxShort" tags={{ link: mailboxLink }} />
            </Notice>
          )}
          <label className="field">
            <span className="field-label">{t('auth.code')}</span>
            <input className="code-input" style={{ letterSpacing: '0.18em' }} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" aria-label={t('auth.code')} autoFocus />
          </label>
          <PasswordField label={t('auth.newPassword')} value={password} onChange={setPassword} autoComplete="new-password" meter error={fields.password} />
          <button className="btn btn-primary btn-block" disabled={busy || code.length !== 8 || !password}>
            {busy && <Busy />}
            {t('auth.changePassword')}
          </button>
          <p className="small muted" style={{ marginTop: 12 }}>
            {t('auth.resetSignsOut')}
          </p>
        </form>
      )}
      <p className="small link-row">
        <Link to="/signin">{t('auth.backToSignIn')}</Link>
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
        toast(t('auth.googleAdded'));
        navigate('/account', { replace: true });
      } else setError(result.reason);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthLayout>
      {error ? (
        <>
          <h1>{t('auth.didNotWork')}</h1>
          <Notice tone="bad">{error}</Notice>
          <Link className="btn btn-primary btn-block" to="/signin" replace>
            {t('auth.backToSignIn')}
          </Link>
        </>
      ) : (
        <>
          <h1>{t('auth.signingYouIn')}</h1>
          <p className="auth-lead row">
            <Busy /> {t('auth.oneMoment')}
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
        <h1>{t('auth.privacyTitle')}</h1>
        <p className="auth-lead">{t('auth.privacyLead')}</p>

        <h2 className="section-label">{t('auth.privacyDeviceTitle')}</h2>
        <p>{t('auth.privacyDevice')}</p>

        <h2 className="section-label">{t('auth.privacyAccountTitle')}</h2>
        <p>{t('auth.privacyAccount')}</p>
        <p>{t('auth.privacyRecord')}</p>

        <h2 className="section-label">{t('auth.privacyNeverTitle')}</h2>
        <p>{t('auth.privacyNever')}</p>

        <h2 className="section-label">{t('auth.privacyNotDoneTitle')}</h2>
        <p>{t('auth.privacyNotDone')}</p>

        <h2 className="section-label">{t('auth.privacyChoicesTitle')}</h2>
        <p>{t('auth.privacyChoices')}</p>

        <h2 className="section-label">{t('auth.termsTitle')}</h2>
        <p>{t('auth.terms')}</p>
        <p className="small muted">{t('auth.draftNote')}</p>

        <button className="btn" style={{ alignSelf: 'flex-start', marginTop: 12 }} onClick={() => navigate(-1)}>
          {t('common.back')}
        </button>
      </main>
    </div>
  );
}
