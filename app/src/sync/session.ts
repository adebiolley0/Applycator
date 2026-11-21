import { useLiveQuery } from 'dexie-react-hooks';
import type { AccountUser, AuthResponse, DeviceInfo, ServerInfo } from '../../../shared/protocol';
import { db, getLocal, setLocal, wipeDevice } from '../db';
import { uid } from '../core/domain';
import { ApiError, adoptTokens, api, configureApi, currentRefreshToken, forgetTokens, platform, tokenTransport } from './api';
import { SYNC_STATUS_KEY, flushNow, queueEverything, resetSyncState, startSync, stopSync, type SyncStatus } from './engine';
import { markAsRemote } from './tracking';
import { SYNC_COLLECTIONS } from '../../../shared/protocol';

/** The account this device is connected to. Kept in the device-only part of the database. */
export interface StoredAccount {
  user: AccountUser;
  sessionId: string;
  /** The session ended (signed out elsewhere, expired). The data stays; signing in again resumes. */
  needsSignIn?: boolean;
}

export type Session =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'signedIn'; user: AccountUser; sessionId: string }
  | { status: 'expired'; user: AccountUser; sessionId: string };

const ACCOUNT_KEY = 'account';

function toSession(account: StoredAccount | undefined): Session {
  if (!account) return { status: 'guest' };
  return { status: account.needsSignIn ? 'expired' : 'signedIn', user: account.user, sessionId: account.sessionId };
}

/** The current session. Updates in every open tab when it changes in one. */
export function useSession(): Session {
  return useLiveQuery(async () => toSession(await getLocal<StoredAccount>(ACCOUNT_KEY)), [], { status: 'loading' } as Session);
}

export function useSyncStatus(): SyncStatus & { pending: number } {
  const status = useLiveQuery(() => getLocal<SyncStatus>(SYNC_STATUS_KEY), [], undefined);
  const pending = useLiveQuery(() => db.outbox.count(), [], 0);
  return { ...(status ?? { phase: 'off' }), pending };
}

async function markExpired(): Promise<void> {
  const account = await getLocal<StoredAccount>(ACCOUNT_KEY);
  if (!account || account.needsSignIn) return;
  await setLocal(ACCOUNT_KEY, { ...account, needsSignIn: true });
}

/** Call once at start-up. */
export function initSession(): void {
  configureApi({ onSessionExpired: () => void markExpired() });
}

/** Starts or stops syncing to follow the session (called by the app shell whenever the session changes). */
export function followSession(session: Session): void {
  if (session.status === 'signedIn') startSync();
  else if (session.status !== 'loading') stopSync();
}

export async function deviceInfo(): Promise<DeviceInfo> {
  let deviceId = await getLocal<string>('deviceId');
  if (!deviceId) await setLocal('deviceId', (deviceId = uid()));
  return { deviceId, name: deviceName(), platform: platform() };
}

function deviceName(): string {
  const ua = globalThis.navigator?.userAgent ?? '';
  const p = platform();
  if (p === 'ios') return /iPad/.test(ua) ? 'iPad' : 'iPhone';
  if (p === 'android') return /Android [\d.]+; ([^;)]+)/.exec(ua)?.[1]?.replace(/ Build.*/, '').trim() || 'Android phone';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return os ? `${browser} on ${os}` : browser;
}

export const authContext = async () => ({ device: await deviceInfo(), transport: tokenTransport() });

// ---------------------------------------------------------------------------------------------
// Connecting this device to an account
// ---------------------------------------------------------------------------------------------

export type AttachResult =
  | { status: 'ok'; isNewUser: boolean }
  /** This device already holds another account's data; the person must choose what happens to it. */
  | { status: 'other_account'; previousEmail: string; pending: AuthResponse };

async function clearSyncedData(): Promise<void> {
  const all = [...SYNC_COLLECTIONS.map((t) => db.table(t)), db.outbox, db.seqs, db.aiUsage];
  await db.transaction('rw', all, async (tx) => {
    markAsRemote(tx);
    for (const table of all) await table.clear();
  });
}

/**
 * Finishes any kind of sign-in. A device without an account keeps its data and adds it to the
 * account ("create if the account does not have it"); nothing on the server is overwritten.
 */
export async function attach(auth: AuthResponse, onOtherAccount?: 'merge' | 'replace'): Promise<AttachResult> {
  const existing = await getLocal<StoredAccount>(ACCOUNT_KEY);
  const different = existing !== undefined && existing.user.id !== auth.user.id;
  if (different && !onOtherAccount) return { status: 'other_account', previousEmail: existing.user.email, pending: auth };

  await adoptTokens(auth);
  if (!existing || different) {
    if (different && onOtherAccount === 'replace') await clearSyncedData();
    await resetSyncState();
    await queueEverything();
  }
  await setLocal(ACCOUNT_KEY, { user: auth.user, sessionId: auth.sessionId } satisfies StoredAccount);
  return { status: 'ok', isNewUser: Boolean(auth.isNewUser) };
}

/** The person backed out of the "other account" question: end the session that was just created. */
export async function abandon(pending: AuthResponse): Promise<void> {
  await api('POST', '/v1/auth/logout', { auth: false, body: pending.refreshToken ? { refreshToken: pending.refreshToken } : {} }).catch(() => undefined);
}

export async function rememberUser(user: AccountUser): Promise<void> {
  const account = await getLocal<StoredAccount>(ACCOUNT_KEY);
  if (account && account.user.id === user.id) await setLocal(ACCOUNT_KEY, { ...account, user });
}

// ---------------------------------------------------------------------------------------------
// Sign-up, sign-in, sign-out
// ---------------------------------------------------------------------------------------------

export const serverInfo = (signal?: AbortSignal) => api<ServerInfo>('GET', '/v1/info', { auth: false, signal });

export const signUp = (input: { email: string; password: string; name: string }) =>
  api('POST', '/v1/auth/signup', { auth: false, body: { ...input, acceptTerms: true } });

export const resendVerification = (email: string) => api('POST', '/v1/auth/resend-verification', { auth: false, body: { email } });

export async function verifyEmail(email: string, code: string): Promise<AuthResponse> {
  return api<AuthResponse>('POST', '/v1/auth/verify-email', { auth: false, body: { email, code, ...(await authContext()) } });
}

export async function signIn(email: string, password: string): Promise<AuthResponse> {
  return api<AuthResponse>('POST', '/v1/auth/login', { auth: false, body: { email, password, ...(await authContext()) } });
}

export const forgotPassword = (email: string) => api('POST', '/v1/auth/password/forgot', { auth: false, body: { email } });
export const resetPassword = (email: string, code: string, newPassword: string) =>
  api('POST', '/v1/auth/password/reset', { auth: false, body: { email, code, newPassword } });

/**
 * Signs out and removes the account's data from this device (it stays in the account).
 * Without `force`, refuses when some changes could not be uploaded first.
 */
export async function signOut(options: { force?: boolean } = {}): Promise<{ done: true } | { done: false; pending: number }> {
  stopSync();
  const account = await getLocal<StoredAccount>(ACCOUNT_KEY);
  const clean = account?.needsSignIn ? (await db.outbox.count()) === 0 : await flushNow();
  if (!clean && !options.force) {
    if (account && !account.needsSignIn) startSync();
    return { done: false, pending: await db.outbox.count() };
  }
  const refreshToken = await currentRefreshToken();
  await api('POST', '/v1/auth/logout', { auth: false, body: refreshToken ? { refreshToken } : {} }).catch(() => undefined);
  await forgetTokens();
  await wipeDevice();
  return { done: true };
}

/** For a device that is not connected to an account: start again with an empty app. */
export async function eraseThisDevice(): Promise<void> {
  stopSync();
  await forgetTokens();
  await wipeDevice();
}

export const isApiError = (e: unknown, code?: ApiError['code']): e is ApiError => e instanceof ApiError && (!code || e.code === code);
