import { Capacitor } from '@capacitor/core';
import type { AuthResponse } from '../../../shared/protocol';
import { api, platform, serverUrl } from './api';
import { authContext } from './session';

/**
 * "Continue with Google". The browser (the same tab on the web, the system browser on a phone)
 * goes to the server, which sends it to Google and back. The app then receives a one-time
 * ticket and swaps it, together with a secret it made up beforehand, for a session.
 * See server/src/auth/google.ts for the server half.
 */

const PENDING_KEY = 'applycator.google';
const NATIVE_CALLBACK = 'applycator://auth/callback';

interface Pending {
  verifier: string;
  mode: 'signin' | 'link';
  at: number;
}

export type GoogleOutcome =
  | { status: 'signedIn'; auth: AuthResponse }
  | { status: 'linked' }
  | { status: 'error'; reason: string };

const REASONS: Record<string, string> = {
  access_denied: 'Google sign-in was cancelled.',
  state_mismatch: 'That sign-in attempt expired. Please try again.',
  google_failed: 'Google sign-in did not work. Please try again in a moment.',
  email_unverified: 'Google has not confirmed the email address of that account, so it cannot be used to sign in.',
  email_not_vouched:
    'That Google account uses an address that is not a Gmail or Google Workspace address, so Google cannot vouch for who owns it. Create your account with email and password instead; you can then connect Google under Settings → Account.',
  registration_closed: 'New accounts cannot be created on this server right now.',
  account_disabled: 'This account is disabled.',
  google_in_use: 'That Google account already signs in to a different Applycator account.',
  already_linked: 'Another Google account is already connected. Remove it first.',
  google_not_configured: 'Google sign-in is not set up on this server.',
};

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** SHA-256. Uses the browser's implementation, with a small fallback for pages served over plain http on a local network. */
export async function sha256(text: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  const K = new Uint32Array(64);
  const H = new Uint32Array(8);
  const isPrime = (n: number) => {
    for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  };
  for (let n = 2, i = 0; i < 64; n++) {
    if (!isPrime(n)) continue;
    if (i < 8) H[i] = (Math.sqrt(n) % 1) * 2 ** 32;
    K[i++] = (Math.cbrt(n) % 1) * 2 ** 32;
  }
  const length = data.length;
  const padded = new Uint8Array((((length + 8) >> 6) + 1) << 6);
  padded.set(data);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (length * 8) >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  H.forEach((value, i) => outView.setUint32(i * 4, value));
  return out;
}

function remember(pending: Pending): void {
  // Survives the trip to Google and back; removed as soon as it is used.
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
}

function recall(): Pending | undefined {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as Pending | null;
    localStorage.removeItem(PENDING_KEY);
    return pending && Date.now() - pending.at < 15 * 60_000 ? pending : undefined;
  } catch {
    return undefined;
  }
}

/** Opens Google's sign-in. `link` adds Google to the account that is signed in. */
export async function startGoogle(mode: 'signin' | 'link'): Promise<void> {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await sha256(verifier));
  const where = { platform: platform(), challenge, ...(Capacitor.isNativePlatform() ? {} : { origin: location.origin }) };

  let url: string;
  if (mode === 'link') {
    ({ url } = await api<{ url: string }>('POST', '/v1/account/google/link', { body: where }));
  } else {
    const base = serverUrl() || location.origin;
    url = `${base}/v1/auth/google/start?${new URLSearchParams(where).toString()}`;
  }
  remember({ verifier, mode, at: Date.now() });

  if (Capacitor.isNativePlatform()) {
    // The system browser: Google does not allow sign-in inside an app's own web view.
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url });
  } else {
    location.assign(url);
  }
}

/** Handles the address the browser came back with. */
export async function finishGoogle(params: URLSearchParams): Promise<GoogleOutcome> {
  const pending = recall();
  const error = params.get('error');
  if (error) return { status: 'error', reason: REASONS[error] ?? REASONS.google_failed };
  if (params.get('linked')) return { status: 'linked' };
  const ticket = params.get('ticket');
  if (!ticket || !pending) return { status: 'error', reason: REASONS.state_mismatch };
  try {
    const auth = await api<AuthResponse>('POST', '/v1/auth/exchange', { auth: false, body: { ticket, verifier: pending.verifier, ...(await authContext()) } });
    return { status: 'signedIn', auth };
  } catch (e) {
    return { status: 'error', reason: e instanceof Error ? e.message : REASONS.google_failed };
  }
}

/**
 * Phone apps: the system browser hands control back through the app's own link
 * (applycator://auth/callback?…). Returns a function that stops listening.
 */
export async function listenForGoogleReturn(onReturn: (params: URLSearchParams) => void): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {};
  const { App } = await import('@capacitor/app');
  const handle = await App.addListener('appUrlOpen', ({ url }) => {
    if (!url.startsWith(NATIVE_CALLBACK)) return;
    void import('@capacitor/browser').then(({ Browser }) => Browser.close().catch(() => undefined));
    onReturn(new URLSearchParams(url.slice(url.indexOf('?') + 1)));
  });
  return () => void handle.remove();
}
