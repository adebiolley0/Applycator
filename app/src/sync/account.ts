import type { AccountUser, ActivityEvent, SessionInfo } from '../../../shared/protocol';
import { saveOrShare } from '../core/export';
import { api, apiRaw, forgetTokens } from './api';
import { startSync, stopSync } from './engine';
import { rememberUser } from './session';
import { wipeDevice } from '../db';

/** Account management calls. Each one talks to the server directly: these need a connection. */

export async function loadAccount(): Promise<AccountUser> {
  const { user } = await api<{ user: AccountUser }>('GET', '/v1/account');
  await rememberUser(user);
  return user;
}

export async function updateName(name: string): Promise<void> {
  const { user } = await api<{ user: AccountUser }>('PATCH', '/v1/account', { body: { name } });
  await rememberUser(user);
}

export async function changePassword(currentPassword: string | undefined, newPassword: string): Promise<void> {
  await api('POST', '/v1/account/password', { body: { currentPassword: currentPassword || undefined, newPassword } });
  await loadAccount();
}

export const requestEmailChange = (newEmail: string, currentPassword: string | undefined) =>
  api('POST', '/v1/account/email', { body: { newEmail, currentPassword: currentPassword || undefined } });

export async function confirmEmailChange(code: string): Promise<void> {
  const { user } = await api<{ user: AccountUser }>('POST', '/v1/account/email/confirm', { body: { code } });
  await rememberUser(user);
}

export const listDevices = async () => (await api<{ sessions: SessionInfo[] }>('GET', '/v1/account/sessions')).sessions;
export const signOutDevice = (id: string) => api('DELETE', `/v1/account/sessions/${id}`);
export const signOutOtherDevices = () => api<{ revoked: number }>('POST', '/v1/account/sessions/revoke-others', { body: {} });
export const listActivity = async () => (await api<{ events: ActivityEvent[] }>('GET', '/v1/account/activity')).events;

/** Downloads everything the server holds for this account as a ZIP archive. */
export async function exportAccount(): Promise<void> {
  const res = await apiRaw('GET', '/v1/account/export');
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'applycator-export.zip';
  await saveOrShare(name, new Blob([await res.arrayBuffer()], { type: 'application/zip' }));
}

/** Erases the account on the server, then everything on this device. */
export async function deleteAccount(currentPassword: string | undefined): Promise<void> {
  // Stop syncing first, so no request is under way against an account that is about to disappear.
  stopSync();
  try {
    await api('POST', '/v1/account/delete', { body: { confirm: 'DELETE', currentPassword: currentPassword || undefined } });
  } catch (e) {
    startSync();
    throw e;
  }
  await forgetTokens();
  await wipeDevice();
}

export async function unlinkGoogle(): Promise<void> {
  await api('DELETE', '/v1/account/google');
  await loadAccount();
}
