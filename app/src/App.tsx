import { useEffect, useState } from 'react';
import { HashRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, Briefcase, ChartNoAxesColumn, Search, Settings } from 'lucide-react';
import { db, getLocal } from './db';
import { followSession, useSession, useSyncStatus, type Session } from './sync/session';
import { listenForGoogleReturn } from './sync/google';
import { ApplicationsPage } from './ui/ApplicationsPage';
import { NewApplicationPage } from './ui/NewApplicationPage';
import { ApplicationPage } from './ui/ApplicationPage';
import { WorkspacePage } from './ui/WorkspacePage';
import { VaultPage } from './ui/VaultPage';
import { DocumentPage } from './ui/DocumentPage';
import { CompanyPage, InsightsPage, SearchPage } from './ui/OtherPages';
import { SettingsPage } from './ui/SettingsPage';
import { AccountPage } from './ui/AccountPage';
import { AuthCallbackPage, EmailSignInPage, ForgotPasswordPage, PrivacyPage, SignInPage, SignUpPage, VerifyEmailPage, WelcomePage } from './ui/AuthPages';
import { accountsEnabled } from './features';
import { BrandMark, Wordmark } from './ui/Brand';
import { ConfirmHost, DockActionContext, ICON, PrimaryButton, ToastHost, type PrimaryAction } from './ui/common';
import { SyncChip } from './ui/SyncChip';
import { t } from './i18n';

const HOME_SCREENS = ['/', '/vault', '/settings'];

function Sidebar({ session }: { session: Session }) {
  const active = useLiveQuery(async () => (await db.applications.toArray()).filter((a) => !['accepted', 'rejected', 'withdrawn', 'ghosted', 'closed'].includes(a.status)).length, [], 0);
  const link = ({ isActive }: { isActive: boolean }) => `side-link${isActive ? ' active' : ''}`;
  return (
    <nav className="sidebar" aria-label={t('common.mainNav')}>
      <Link to="/" className="sidebar-brand">
        <BrandMark size={30} />
        <Wordmark />
      </Link>
      <NavLink to="/" end className={link}>
        <Briefcase {...ICON} aria-hidden />
        {t('common.applications')}
        {active > 0 && <span className="tab-count">{active}</span>}
      </NavLink>
      <NavLink to="/vault" className={link}>
        <Archive {...ICON} aria-hidden />
        {t('common.vault')}
      </NavLink>
      <NavLink to="/search" className={link}>
        <Search {...ICON} aria-hidden />
        {t('common.search')}
      </NavLink>
      <NavLink to="/insights" className={link}>
        <ChartNoAxesColumn {...ICON} aria-hidden />
        {t('common.insights')}
      </NavLink>
      <NavLink to="/settings" className={link}>
        <Settings {...ICON} aria-hidden />
        {t('common.settings')}
      </NavLink>
      <div className="sidebar-foot">
        {session.status === 'signedIn' || session.status === 'expired' ? (
          <>
            <SyncChip />
            <Link to="/account" className="sidebar-account">
              <span className="avatar" aria-hidden>
                {(session.user.name || session.user.email)[0].toUpperCase()}
              </span>
              <span className="grow">
                <span className="truncate small" style={{ display: 'block', fontWeight: 600 }}>
                  {session.user.name || t('common.yourAccount')}
                </span>
                <span className="truncate small muted" style={{ display: 'block' }}>
                  {session.user.email}
                </span>
              </span>
            </Link>
          </>
        ) : (
          <>
            <span className="small muted">{t('common.localOnlyHint')}</span>
            <Link to="/signin" className="btn btn-small">
              {t('common.signIn')}
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}

function Dock({ action }: { action: PrimaryAction | null }) {
  const link = ({ isActive }: { isActive: boolean }) => `dock-link${isActive ? ' active' : ''}`;
  return (
    <nav className="dock" aria-label={t('common.mainNav')}>
      <NavLink to="/" end className={link}>
        <Briefcase {...ICON} aria-hidden />
        <span className="dock-label">{t('common.applications')}</span>
      </NavLink>
      <NavLink to="/vault" className={link}>
        <Archive {...ICON} aria-hidden />
        <span className="dock-label">{t('common.vault')}</span>
      </NavLink>
      <NavLink to="/settings" className={link}>
        <Settings {...ICON} aria-hidden />
        <span className="dock-label">{t('common.settings')}</span>
      </NavLink>
      {action && <PrimaryButton action={action} className="dock-action" compact />}
    </nav>
  );
}

/** Shown when the server ended this device's session; the data is still here. */
function SessionBanner({ session }: { session: Session }) {
  const { pending } = useSyncStatus();
  if (session.status !== 'expired') return null;
  return (
    <div className="banner" role="status">
      <span>
        {t('common.signedOutBanner')}
        {pending > 0 ? ` ${t('common.changesWaiting', { count: pending })}` : ''}
      </span>
      <Link to="/signin" className="link-btn">
        {t('common.signInAgain')}
      </Link>
    </div>
  );
}

function Shell({ session }: { session: Session }) {
  const [dockAction, setDockAction] = useState<PrimaryAction | null>(null);
  const { pathname } = useLocation();
  return (
    <DockActionContext.Provider value={setDockAction}>
      <div className="shell">
        <Sidebar session={session} />
        <div className="shell-main">
          <SessionBanner session={session} />
          <Routes>
            <Route path="/" element={<ApplicationsPage />} />
            <Route path="/new" element={<NewApplicationPage />} />
            <Route path="/app/:id" element={<ApplicationPage />} />
            <Route path="/app/:id/write/:itemId" element={<WorkspacePage />} />
            <Route path="/company/:id" element={<CompanyPage />} />
            <Route path="/vault" element={<VaultPage />} />
            <Route path="/vault/doc/:id" element={<DocumentPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/account" element={session.status === 'guest' ? <Navigate to="/signin" replace /> : <AccountPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        {HOME_SCREENS.includes(pathname) && <Dock action={dockAction} />}
      </div>
    </DockActionContext.Provider>
  );
}

function Root() {
  const session = useSession();
  const navigate = useNavigate();
  // A first visit starts at the welcome screen. Anyone who has data here, or chose to stay local, goes straight in.
  const started = useLiveQuery(
    async () => Boolean(await getLocal('localOnly')) || (await db.applications.count()) + (await db.entries.count()) + (await db.documents.count()) + (await db.inbox.count()) > 0,
    [],
    undefined,
  );

  useEffect(() => followSession(session), [session.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Phone apps: the system browser hands back control after Google sign-in.
    let stop = () => {};
    void listenForGoogleReturn((params) => navigate(`/auth/callback?${params.toString()}`, { replace: true })).then((s) => (stop = s));
    return () => stop();
  }, [navigate]);

  if (session.status === 'loading' || started === undefined) return null;
  const signedIn = session.status === 'signedIn';
  const mayEnter = session.status !== 'guest' || started;

  return (
    <Routes>
      <Route path="/welcome" element={signedIn || started ? <Navigate to="/" replace /> : <WelcomePage />} />
      <Route path="/signin" element={signedIn ? <Navigate to="/" replace /> : <SignInPage />} />
      {/* Email and password accounts are not offered for now: only reachable with accounts turned on. */}
      <Route path="/signin/email" element={signedIn ? <Navigate to="/" replace /> : accountsEnabled() ? <EmailSignInPage /> : <Navigate to="/signin" replace />} />
      <Route path="/signup" element={signedIn ? <Navigate to="/" replace /> : accountsEnabled() ? <SignUpPage /> : <Navigate to="/signin" replace />} />
      <Route path="/verify" element={signedIn ? <Navigate to="/" replace /> : accountsEnabled() ? <VerifyEmailPage /> : <Navigate to="/signin" replace />} />
      <Route path="/forgot" element={accountsEnabled() ? <ForgotPasswordPage /> : <Navigate to="/signin" replace />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="*" element={mayEnter ? <Shell session={session} /> : <Navigate to="/welcome" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <HashRouter>
      <Root />
      <ConfirmHost />
      <ToastHost />
    </HashRouter>
  );
}
