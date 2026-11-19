import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { ApplicationsPage } from './ui/ApplicationsPage';
import { NewApplicationPage } from './ui/NewApplicationPage';
import { ApplicationPage } from './ui/ApplicationPage';
import { WorkspacePage } from './ui/WorkspacePage';
import { VaultPage } from './ui/VaultPage';
import { DocumentPage } from './ui/DocumentPage';
import { CompanyPage, InsightsPage, SearchPage, SettingsPage } from './ui/OtherPages';
import { ToastHost } from './ui/common';

function TabBar() {
  const { pathname } = useLocation();
  // Only the two top-level screens show the tab bar.
  if (pathname !== '/' && pathname !== '/vault') return null;
  return (
    <nav className="tabbar" aria-label="Main">
      <NavLink to="/" end>
        <span className="tab-icon" aria-hidden>▤</span>
        Applications
      </NavLink>
      <NavLink to="/vault">
        <span className="tab-icon" aria-hidden>▣</span>
        Vault
      </NavLink>
    </nav>
  );
}

export function App() {
  return (
    <HashRouter>
      <div className="app">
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
        </Routes>
        <TabBar />
        <ToastHost />
      </div>
    </HashRouter>
  );
}
