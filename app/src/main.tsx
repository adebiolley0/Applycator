import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/instrument-sans/wght.css';
import { App } from './App';
import { initI18n, useLocale } from './i18n';
import { db } from './db';
import { watchForReminderChanges } from './notify';
import { initSession } from './sync/session';
import { registerServiceWorker } from './pwa';
import './styles.css';

// Ask the browser/WebView not to evict our data under storage pressure.
void navigator.storage?.persist?.();
// Another tab signed out and erased the local database: start over here too.
db.on('versionchange', () => {
  db.close();
  location.reload();
});
initSession();
watchForReminderChanges();
registerServiceWorker();

/** A change of language re-renders the whole app, so every text is looked up again. */
function Localized() {
  const locale = useLocale();
  return <App key={locale} />;
}

// The language is known before the first screen is drawn, so nothing flashes in English.
void initI18n().finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Localized />
    </StrictMode>,
  ),
);
