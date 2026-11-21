import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/instrument-sans/wght.css';
import { App } from './App';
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
