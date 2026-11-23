import { Capacitor } from '@capacitor/core';

/**
 * Web only: a service worker keeps the app's own files on the device, so the web app opens
 * without a connection (the data is already local). The phone apps ship those files inside the app.
 */
export function registerServiceWorker(): void {
  if (Capacitor.isNativePlatform() || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
