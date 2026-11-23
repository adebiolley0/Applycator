import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  // Sync status
  serverBusy: 'The server is busy. Trying again shortly.',
  notUploaded: {
    one: '{count} item could not be uploaded (too large, or your storage is full).',
    other: '{count} items could not be uploaded (too large, or your storage is full).',
  },

  // A copy kept when two devices changed the same text (written into the person's data)
  conflictCopyName: 'From your other device',
  conflictCopyNote: 'This text was changed on two devices at the same time. The other device’s version is kept here; restore it if it is the one you want.',

  // Google sign-in
  googleCancelled: 'Google sign-in was cancelled.',
  googleExpired: 'That sign-in attempt expired. Please try again.',
  googleFailed: 'Google sign-in did not work. Please try again in a moment.',
  googleEmailUnverified: 'Google has not confirmed the email address of that account, so it cannot be used to sign in.',
  googleEmailNotVouched:
    'That Google account uses an address that is not a Gmail or Google Workspace address, so Google cannot vouch for who owns it. Create your account with email and password instead; you can then connect Google under Settings → Account.',
  accountDisabled: 'This account is disabled.',
  googleInUse: 'That Google account already signs in to a different Applycator account.',
  googleAlreadyLinked: 'Another Google account is already connected. Remove it first.',
  googleNotConfigured: 'Google sign-in is not set up on this server.',

  // The name this device is shown under in the list of devices
  deviceName: '{browser} on {os}',
  browser: 'Browser',
  androidPhone: 'Android phone',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "Browser" is the everyday word in German, Dutch and Italian.
    browser: ['de', 'nl', 'it'],
  },
};
