import { Capacitor } from '@capacitor/core';
import type { ApiErrorBody, ApiErrorCode, AuthResponse, Platform, TokenTransport } from '../../../shared/protocol';
import { getLocale, t } from '../i18n';

/** The server answered, but with an error. `message` is safe to show. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly retryAfter?: number;
  readonly fields?: Record<string, string>;
  /** With `email_not_verified`: what to send back with the emailed code. */
  readonly pending?: string;

  constructor(status: number, body: ApiErrorBody['error']) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.retryAfter = body.retryAfter;
    this.fields = body.fields;
    this.pending = body.pending;
  }
}

/** The server could not be reached at all (no connection, wrong address, server not running). */
export class OfflineError extends Error {
  constructor(cause?: unknown) {
    super(t('errors.offline'));
    this.name = 'OfflineError';
    this.cause = cause;
  }
}

/** The app was built without a server address and none was entered. */
export class NoServerError extends Error {
  constructor() {
    super(t('errors.noServer'));
    this.name = 'NoServerError';
  }
}

/** Where the long-lived refresh token is kept. It never touches web storage that scripts can read. */
export interface TokenStore {
  transport: TokenTransport;
  load(): Promise<string | null>;
  save(token: string): Promise<void>;
  clear(): Promise<void>;
}

/** Browsers: the server keeps the token in an HttpOnly cookie; this code never sees it. */
const cookieStore: TokenStore = {
  transport: 'cookie',
  load: async () => null,
  save: async () => {},
  clear: async () => {},
};

/** Phone apps: the token lives in the iOS Keychain / Android Keystore. */
const keychainStore: TokenStore = {
  transport: 'body',
  async load() {
    const { SecureStorage } = await import('@aparajita/capacitor-secure-storage');
    const value = await SecureStorage.get(KEYCHAIN_KEY).catch(() => null);
    return typeof value === 'string' ? value : null;
  },
  async save(token) {
    const { SecureStorage, KeychainAccess } = await import('@aparajita/capacitor-secure-storage');
    // Not included in backups or copied to other devices: a session belongs to one device.
    await SecureStorage.set(KEYCHAIN_KEY, token, false, false, KeychainAccess.afterFirstUnlockThisDeviceOnly);
  },
  async clear() {
    const { SecureStorage } = await import('@aparajita/capacitor-secure-storage');
    await SecureStorage.remove(KEYCHAIN_KEY).catch(() => undefined);
  },
};
const KEYCHAIN_KEY = 'applycator.session';

export function memoryTokenStore(): TokenStore {
  let token: string | null = null;
  return {
    transport: 'body',
    load: async () => token,
    save: async (t) => void (token = t),
    clear: async () => void (token = null),
  };
}

const SERVER_KEY = 'applycator.server';

interface Options {
  fetch: typeof fetch;
  tokenStore: TokenStore;
  /** Set by tests; otherwise worked out from the build and the saved address. */
  baseUrl?: string;
  onSessionExpired: () => void;
}

const options: Options = {
  fetch: (...args) => globalThis.fetch(...args),
  tokenStore: Capacitor.isNativePlatform() ? keychainStore : cookieStore,
  onSessionExpired: () => {},
};

export function configureApi(patch: Partial<Options>): void {
  Object.assign(options, patch);
}

export const tokenTransport = (): TokenTransport => options.tokenStore.transport;
export const platform = (): Platform => {
  const p = Capacitor.getPlatform();
  return p === 'ios' || p === 'android' ? p : 'web';
};

/** A server address typed in on this device (phone builds, local testing). */
export function savedServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveServerUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (cleaned) localStorage.setItem(SERVER_KEY, cleaned);
  else localStorage.removeItem(SERVER_KEY);
}

/**
 * The server's address. The web app is served by the server itself, so it is the page's own
 * origin. The phone apps get it at build time (VITE_API_URL) or from the sign-in screen.
 */
export function serverUrl(): string | undefined {
  if (options.baseUrl !== undefined) return options.baseUrl;
  const saved = savedServerUrl();
  if (saved) return saved;
  const built = (import.meta.env?.VITE_API_URL as string | undefined)?.replace(/\/+$/, '');
  if (built) return built;
  return Capacitor.isNativePlatform() ? undefined : '';
}

export const needsServerUrl = () => serverUrl() === undefined;

// ---------------------------------------------------------------------------------------------
// Access token (memory only) and its renewal
// ---------------------------------------------------------------------------------------------

let accessToken: string | undefined;
let accessExpiresAt = 0;
let refreshing: Promise<void> | undefined;

export async function adoptTokens(auth: AuthResponse): Promise<void> {
  accessToken = auth.accessToken;
  accessExpiresAt = Date.now() + auth.expiresIn * 1000;
  if (auth.refreshToken) await options.tokenStore.save(auth.refreshToken);
}

export async function forgetTokens(): Promise<void> {
  accessToken = undefined;
  accessExpiresAt = 0;
  await options.tokenStore.clear();
}

export const currentRefreshToken = () => options.tokenStore.load();

async function send(method: string, path: string, init: { body?: BodyInit | null; headers?: Record<string, string>; signal?: AbortSignal }): Promise<Response> {
  const base = serverUrl();
  if (base === undefined) throw new NoServerError();
  try {
    return await options.fetch(`${base}${path}`, {
      method,
      body: init.body,
      signal: init.signal,
      // The server answers (errors, emails it sends) in the language the app is shown in.
      headers: { 'x-applycator-client': platform(), 'accept-language': getLocale(), ...init.headers },
      // Only the browser build uses the cookie; the apps send their token explicitly.
      credentials: options.tokenStore.transport === 'cookie' ? 'include' : 'omit',
      cache: 'no-store',
    });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new OfflineError(e);
  }
}

async function failure(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
  return new ApiError(res.status, body?.error ?? { code: 'internal', message: `The server answered with an error (${res.status}).` });
}

/** Gets a new access token. Several callers at once share one request. */
export function refreshTokens(): Promise<void> {
  refreshing ??= (async () => {
    const stored = await options.tokenStore.load();
    if (options.tokenStore.transport === 'body' && !stored) throw new ApiError(401, { code: 'session_expired', message: t('errors.sessionEnded') });
    const res = await send('POST', '/v1/auth/refresh', {
      body: JSON.stringify(stored ? { refreshToken: stored } : {}),
      headers: { 'content-type': 'application/json' },
    });
    if (!res.ok) throw await failure(res);
    await adoptTokens((await res.json()) as AuthResponse);
  })().finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

export interface RequestOptions {
  body?: unknown;
  /** Send the access token (default) or call a public endpoint. */
  auth?: boolean;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Raw request body (files). */
  rawBody?: BodyInit;
}

async function authorized(method: string, path: string, o: RequestOptions): Promise<Response> {
  const attempt = async () => {
    const headers: Record<string, string> = { ...o.headers };
    if (o.body !== undefined) headers['content-type'] = 'application/json';
    if (o.auth !== false) {
      if (!accessToken || Date.now() > accessExpiresAt - 20_000) await refreshTokens();
      headers.authorization = `Bearer ${accessToken}`;
    }
    return send(method, path, { body: o.rawBody ?? (o.body === undefined ? undefined : JSON.stringify(o.body)), headers, signal: o.signal });
  };

  try {
    let res = await attempt();
    if (res.status === 401 && o.auth !== false) {
      // The token may have been ended early (signed out elsewhere). Try once with a fresh one.
      accessToken = undefined;
      res = await attempt();
    }
    if (!res.ok) throw await failure(res);
    return res;
  } catch (e) {
    if (o.auth !== false && e instanceof ApiError && e.status === 401) options.onSessionExpired();
    throw e;
  }
}

export async function api<T = void>(method: string, path: string, o: RequestOptions = {}): Promise<T> {
  const res = await authorized(method, path, o);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** For downloads: the response itself. */
export const apiRaw = (method: string, path: string, o: RequestOptions = {}) => authorized(method, path, o);

// ---------------------------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------------------------

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

function fromBase64(data: string, type: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

// The phone apps route requests through native code, which only carries text reliably.
const useBase64 = () => Capacitor.isNativePlatform();

export async function uploadFile(collection: string, id: string, blob: Blob): Promise<void> {
  const path = `/v1/blobs/${collection}/${encodeURIComponent(id)}`;
  const { exists } = await api<{ exists: boolean }>('GET', `${path}?format=meta`);
  if (exists) return;
  if (useBase64()) await api('PUT', path, { body: { data: await toBase64(blob) } });
  else await api('PUT', path, { rawBody: blob, headers: { 'content-type': 'application/octet-stream' } });
}

export async function downloadFile(collection: string, id: string, type: string): Promise<Blob> {
  const path = `/v1/blobs/${collection}/${encodeURIComponent(id)}`;
  if (useBase64()) {
    const { data } = await api<{ data: string }>('GET', `${path}?format=base64`);
    return fromBase64(data, type);
  }
  const res = await apiRaw('GET', path);
  return new Blob([await res.arrayBuffer()], { type });
}
