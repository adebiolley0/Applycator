import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  applications: 'Applications',
  vault: 'Vault',
  search: 'Search',
  insights: 'Insights',
  settings: 'Settings',
  mainNav: 'Main',
  yourAccount: 'Your account',
  localOnlyHint: 'Only on this device. Sign in to keep your data safe and in step everywhere.',
  signIn: 'Sign in',
  signedOutBanner: 'You are signed out on this device.',
  changesWaiting: { one: '{count} change is waiting to be uploaded.', other: '{count} changes are waiting to be uploaded.' },
  signInAgain: 'Sign in again',
  syncOff: 'Sync is off',
  syncing: 'Syncing…',
  inSync: 'In sync',
  offline: 'Offline',
  syncProblem: 'Sync problem',
  waiting: { one: '{count} waiting', other: '{count} waiting' },
  back: 'Back',
  close: 'Close',
  cancel: 'Cancel',
  confirm: 'Confirm',
  language: 'Language',
  languageAuto: 'Same as this device ({language})',
  signInHint: '<link>Sign in</link> to keep your data in step on all your devices.',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  // "Offline" is the everyday word in German and Dutch.
  same: { offline: ['de', 'nl'] },
};
