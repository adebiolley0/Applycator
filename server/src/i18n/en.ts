import type { Exceptions } from '../../../shared/i18n/check.ts';

/**
 * Every message a person can see from the server, in English (the source). The other languages
 * translate all of it; see docs/I18N.md for the rules and shared/i18n/glossary.ts for the words.
 *
 * `{name}` is a parameter. Emails are plain text; the code in a code email is put on its own line
 * by mail.ts, so translations never contain it.
 */
const en = {
  // ------------------------------------------------------------------------------- API errors
  'error.signInToContinue': 'Sign in to continue.',
  'error.notAllowed': 'Not allowed.',
  'error.notFound': 'Not found.',
  'error.invalidInput': 'Some of the information sent is missing or not valid.',
  'error.badRequest': 'The request could not be understood.',
  'error.tooLarge': 'That is too large to send in one request.',
  'error.tooManyRequests': 'Too many requests. Wait a moment and try again.',
  'error.internal': 'Something went wrong on the server.',
  'error.notFromWebApp': 'This request did not come from the Applycator web app.',
  'error.invalidCredentials': 'The email address or password is not right.',
  'error.invalidCode': 'That code is not right or has expired. Request a new one and try again.',
  'error.registrationClosed': 'New accounts cannot be created on this server right now.',
  'error.accountLocked': 'Too many failed attempts. Wait a little and try again, or reset your password.',
  'error.accountLockedShort': 'Too many failed attempts. Wait a little and try again.',
  'error.accountDisabled': 'This account is disabled.',
  'error.accountDisabledContact': 'This account is disabled. Contact the person who runs this server.',
  'error.emailNotVerified': 'Confirm your email address first. We sent you a code.',
  'error.sessionExpired': 'Your session has ended. Sign in again.',
  'error.enterPassword': 'Enter your password to continue.',
  'error.wrongPassword': 'That password is not right.',
  'error.reauthRecent': 'For your security, sign out and sign in again, then retry within {minutes} minutes.',
  'error.sameEmail': 'That is already your email address.',
  'error.deviceNotSignedIn': 'That device is not signed in.',
  'error.fileEmpty': 'The file is empty.',
  'error.fileTooLarge': 'Files can be at most {size} MB.',
  'error.fileConflict': 'A different file is already stored for this record.',
  'error.quotaExceeded': 'Your file storage is full. Delete documents you no longer need.',
  'error.fileMissing': 'This file is not on the server.',
  'error.unknownWebAddress': 'Unknown web app address.',
  'error.googleAttemptExpired': 'This sign-in attempt has expired. Try again.',
  'error.googleNotConfigured': 'Google sign-in is not set up on this server.',
  'error.setPasswordFirst': 'Set a password first, otherwise you could no longer sign in.',

  // ------------------------------------------------------------------------------- form fields
  'field.validEmail': 'Enter a valid email address.',
  'field.acceptTerms': 'Accept the terms to continue.',
  'field.typeDelete': 'Type DELETE to confirm.',
  'field.sha256': 'Expected a SHA-256 value in base64url',
  'field.locale': 'Choose one of the supported languages.',

  // ------------------------------------------------------------------------------- password strength
  'password.tooShort': 'Use at least {min} characters.',
  'password.tooLong': 'Use at most {max} characters.',
  'password.common': 'This password is too common. Choose something harder to guess.',
  'password.repeated': 'Do not use one repeated character.',
  'password.isEmail': 'Do not use your email address as your password.',
  'password.isName': 'Do not use your name as your password.',

  // ------------------------------------------------------------------------------- pages shown in the browser
  'page.linkExpired': 'This sign-in link has expired or was already used. Go back to Applycator and try again.',

  // ------------------------------------------------------------------------------- devices
  'device.unknown': 'Unknown device',
  'device.browserOn': '{browser} on {os}',

  // ------------------------------------------------------------------------------- account activity
  'activity.signup': 'Account created',
  'activity.email_verified': 'Email address confirmed',
  'activity.login': 'Signed in',
  'activity.login_failed': 'Failed sign-in attempt',
  'activity.login_locked': 'Sign-in temporarily locked after repeated failures',
  'activity.logout': 'Signed out',
  'activity.session_revoked': 'A device was signed out',
  'activity.sessions_revoked_all': 'All other devices were signed out',
  'activity.refresh_reuse_detected': 'A sign-in token was used twice; that device was signed out',
  'activity.password_changed': 'Password changed',
  'activity.password_set': 'Password added',
  'activity.password_reset_requested': 'Password reset requested',
  'activity.password_reset': 'Password reset with an emailed code',
  'activity.email_change_requested': 'Email change requested',
  'activity.email_changed': 'Email address changed',
  'activity.google_login': 'Signed in with Google',
  'activity.google_linked': 'Google sign-in added',
  'activity.google_unlinked': 'Google sign-in removed',
  'activity.account_recovered_via_google': 'Unconfirmed password removed after Google sign-in',
  'activity.profile_updated': 'Profile updated',
  'activity.export': 'Data export downloaded',
  'activity.account_deleted': 'Account deleted',
  'activity.admin_disabled': 'Account disabled by the operator',
  'activity.admin_enabled': 'Account re-enabled by the operator',
  'activity.admin_sessions_revoked': 'All devices signed out by the operator',
  'activity.admin_verified': 'Email confirmed by the operator',

  // ------------------------------------------------------------------------------- emails
  'mail.codeFooter': 'If this was not you, you can ignore this message. Nobody can get into your account without the code.',
  'mail.alertFooter': 'If this was not you, change your password now and sign out your other devices under Settings → Account.',
  'mail.codeExpiry': 'It works for {minutes} minutes.',

  'mail.verifySubject': '{code} is your Applycator code',
  'mail.verifyIntro': 'Welcome to Applycator.\n\nEnter this code in the app to confirm your email address:',

  'mail.alreadyRegisteredSubject': 'You already have an Applycator account',
  'mail.alreadyRegisteredText':
    'Someone (probably you) tried to create an Applycator account with this address, but one already exists.\n\nSign in with your password, or choose "Forgot password" on the sign-in screen to set a new one.',

  'mail.resetSubject': '{code} is your Applycator password reset code',
  'mail.resetIntro': 'Enter this code in the app to choose a new password:',
  'mail.resetExpiry': 'It works for {minutes} minutes and can be used once.',

  'mail.passwordChangedSubject': 'Your Applycator password was changed',
  'mail.passwordChangedText': 'The password of your Applycator account was just changed, and other devices were signed out.',

  'mail.changeEmailSubject': '{code} confirms your new Applycator email',
  'mail.changeEmailIntro': 'Enter this code in the app to use this address for your Applycator account:',

  'mail.emailChangedSubject': 'Your Applycator email address was changed',
  'mail.emailChangedText': 'The email address of your Applycator account was changed to {newEmail}. This address no longer signs in.',

  'mail.newSignInSubject': 'New sign-in to your Applycator account',
  'mail.newSignInText': 'Your account was just used to sign in on a new device: {device} ({method}).',
  'mail.unknownDevice': 'unknown device',
  'mail.methodPassword': 'password',
  'mail.methodEmailCode': 'email code',
  'mail.methodGoogle': 'Google',

  'mail.googleLinkedSubject': 'Google sign-in was added to your Applycator account',
  'mail.googleLinkedText': 'You can now sign in to Applycator with the Google account {googleEmail}.',

  'mail.googleUnlinkedSubject': 'Google sign-in was removed from your Applycator account',
  'mail.googleUnlinkedText': 'Google sign-in was removed from your Applycator account. Use your email address and password to sign in.',

  'mail.accountDeletedSubject': 'Your Applycator account was deleted',
  'mail.accountDeletedText':
    'Your Applycator account and everything stored in it on our server (applications, vault, documents) were deleted. This cannot be undone.\n\nData that is still on your own devices is removed when you sign out there.',

  // ------------------------------------------------------------------------------- data export
  'export.readme': `Applycator data export
======================

This archive holds everything the Applycator server stores for your account.

account.json     Your profile, sign-in methods, the terms you accepted and your signed-in devices.
activity.json    Security events for your account (sign-ins, password changes, ...).
data/*.json      Your records, one file per kind (applications, vault entries, drafts, ...).
files/           The documents and attachments you uploaded, as you uploaded them.

The JSON files are plain text and can be opened in any editor or imported elsewhere.
Not included: your password (the server only keeps a one-way hash) and AI provider API keys
(those never leave your devices).
`,
};

export default en;

/** Messages a person has checked and accepted as they are (see check.ts). */
export const exceptions: Exceptions = {
  glossary: {},
  same: {
    // Italian uses the English word "password".
    'mail.methodPassword': ['it'],
  },
};
