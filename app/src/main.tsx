import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { watchForReminderChanges } from './notify';
import './styles.css';

// Ask the browser/WebView not to evict our data under storage pressure.
void navigator.storage?.persist?.();
watchForReminderChanges();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
