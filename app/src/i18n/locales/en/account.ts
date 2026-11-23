import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  title: 'Account',
  justNow: 'just now',
  minutesAgo: { one: '{count} minute ago', other: '{count} minutes ago' },
  hoursAgo: { one: '{count} hour ago', other: '{count} hours ago' },
  expiredNotice: 'You are signed out on this device. Sign in again to manage your account and continue syncing.',

  // You
  you: 'You',
  name: 'Name',
  emailConfirmed: 'Your sign-in address, confirmed',
  emailNotConfirmed: 'Not confirmed yet',
  change: 'Change',

  // Signing in
  signingIn: 'Signing in',
  password: 'Password',
  passwordSet: 'Set',
  passwordNone: 'None yet. Add one to sign in without Google.',
  add: 'Add',
  googleConnectedAs: 'Connected as {address}',
  googleConnectedAsAccount: 'Connected as your Google account',
  googleUnavailable: 'Not available on this server',
  notConnected: 'Not connected',
  addPasswordFirst: 'Add a password first, otherwise you could not sign in any more',
  removeGoogleTitle: 'Remove Google sign-in?',
  removeGoogleMessage: 'You will sign in with your email address and password only.',
  remove: 'Remove',
  googleRemoved: 'Google sign-in removed',
  connect: 'Connect',
  addPasswordBeforeRemoving: 'Add a password before removing Google, so you can still sign in.',

  // Sync
  sync: 'Sync',
  changesWaiting: { one: '{count} change waiting to be uploaded', other: '{count} changes waiting to be uploaded' },
  allSaved: 'Everything is saved to your account. Last checked {when}.',
  syncIntro: 'Your data is kept in step between your devices.',
  syncNow: 'Sync now',
  keysNotSynced: 'AI provider keys are not synced. They stay on the device where you typed them.',

  // Devices
  devices: 'Devices',
  thisDevice: 'This device',
  deviceSignedIn: 'Signed in {date} · active {when}',
  deviceSignedInGoogle: 'Signed in with Google {date} · active {when}',
  deviceSignedOut: '{name} was signed out',
  signOut: 'Sign out',
  loading: 'Loading…',
  signInToSeeDevices: 'Sign in to see your devices',
  signOutOthers: 'Sign out all other devices',
  othersSignedOut: 'All other devices were signed out',
  recentActivity: 'Recent activity',
  activityIntro: 'Sign-ins and changes to your account. If something here was not you, change your password and sign out your other devices.',

  // Your data
  yourData: 'Your data',
  downloadData: 'Download my data',
  downloadDataDetail: 'Everything stored in your account, as a ZIP archive',
  download: 'Download',
  signOutDetail: 'Removes your data from this device. It stays in your account.',
  deleteAccount: 'Delete account',
  deleteAccountDetail: 'Erases your account and everything in it, for good',
  delete: 'Delete',
  memberSince: 'Member since {date}',
  whatIsStored: 'What is stored, and where',

  // Signing out with changes not uploaded
  signOutAnywayTitle: 'Sign out anyway?',
  signOutAnywayMessage: {
    one: '{count} change on this device could not be uploaded and will be lost.',
    other: '{count} changes on this device could not be uploaded and will be lost.',
  },
  signOutAndDiscard: 'Sign out and discard',

  // Password
  passwordChangedOthersOut: 'Password changed. Your other devices were signed out.',
  passwordAdded: 'Password added',
  changePassword: 'Change password',
  addAPassword: 'Add a password',
  currentPassword: 'Current password',
  newPassword: 'New password',
  addPassword: 'Add password',

  // Email address
  changeEmailTitle: 'Change email address',
  newEmail: 'New email address',
  yourPassword: 'Your password',
  sendConfirmationCode: 'Send confirmation code',
  emailChanged: 'Email address changed',
  emailCodeSent: 'If <b>{address}</b> can be used, a 6-digit code is on its way to it. Your address changes once you enter the code.',
  devMailbox: 'Test server: read the code in the development mailbox ({path}).',
  confirmNewAddress: 'Confirm new address',

  // Deleting the account
  deleteTitle: 'Delete your account',
  deleteWarning: 'This erases the account {address} and everything in it: applications, vault, documents and drafts, on the server and on this device. It cannot be undone.',
  copyFirst: 'Want a copy first? Close this and choose “{action}”.',
  /** The word to type, in capitals. */
  deleteWord: 'DELETE',
  typeToConfirm: 'Type {word} to confirm',
  deleteForGood: 'Delete my account for good',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "Account" is the everyday word in Dutch and Italian.
    title: ['nl', 'it'],
    // "Name" is the German word too.
    name: ['de'],
    // "Password" is the everyday word in Italian.
    password: ['it'],
  },
};
