import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  // Layout around every sign-in screen
  tagline: 'Every application, <em>in good order.</em>',
  featurePaste: 'Paste a job link. Applycator reads the posting and lists what they ask for.',
  featureVault: 'Keep your experience in one vault and reuse it in every application.',
  featureDevices: 'Write on your computer, check on your phone. Everything stays in step.',
  privacyTitle: 'What Applycator stores, and where',

  // Server address (phone builds, local testing)
  serverUnreachable: 'Could not reach the server. Is it running?',
  serverUnreachableAt: 'Could not reach the server at {url}. Is it running?',
  tryAgain: 'Try again',
  serverIs: 'Server: {url}',
  serverIsThisSite: 'Server: this site',
  change: 'Change',
  serverAddress: 'Server address',
  serverAddressHint: 'Where your Applycator server runs. For a server on your own computer, use its address on your network, for example {example}.',
  useThisServer: 'Use this server',
  continueWithGoogle: 'Continue with Google',
  or: 'or',

  // Finishing a sign-in
  welcomeToast: 'Welcome to Applycator',
  signedInToast: 'Signed in. Your data is syncing.',
  keepDataTitle: 'Keep what is on this device?',
  otherAccountTitle: 'This device has another account’s data',
  keepDataSameAccount: 'This device was connected to an earlier account with the same address. You can keep what is stored here and add it to this account, or remove it.',
  keepDataOtherAccount: 'This device still holds the data of {previous}. You are signing in as {address}.',
  keepAndAddToThisAccount: 'Keep it and add it to this account',
  keepAndAddTo: 'Keep it and add it to {address}',
  removeFromDevice: 'Remove it from this device',
  showPassword: 'Show password',
  hidePassword: 'Hide password',

  // Welcome
  welcomeTitle: 'Your job search, in good order.',
  getStarted: 'Get started',
  welcomeLead: 'Track every application, keep your experience in one vault, and write better answers, on your phone and your computer.',
  createAnAccount: 'Create an account',
  haveAccount: 'I already have an account',
  useLocally: 'Use it on this device only',
  useLocallyHint: 'No account needed. Nothing leaves this device, and you can add an account later without losing anything.',

  // Sign in
  signInTitle: 'Welcome back',
  signInLead: 'Sign in to pick up where you left off.',
  email: 'Email',
  password: 'Password',
  forgotPassword: 'Forgot your password?',

  // Sign up
  signUpTitle: 'Create your account',
  signUpLead: 'Your applications and vault, safe and in step on all your devices.',
  signUpClosed: 'New accounts cannot be created on this server right now.',
  yourName: 'Your name',
  passwordHint: {
    one: 'At least {count} character. A few unrelated words work well.',
    other: 'At least {count} characters. A few unrelated words work well.',
  },
  acceptPrivacy: 'I have read <link>what Applycator stores and where</link>, and agree to it.',
  createAccount: 'Create account',
  haveAccountSignIn: 'Already have an account? <link>Sign in</link>',

  // Confirming the email address
  verifyTitle: 'Check your email',
  verifyLead: 'We sent a 6-digit code to <b>{address}</b>. Enter it here to confirm it is yours.',
  verifyLeadNoEmail: 'We sent a 6-digit code to <b>your address</b>. Enter it here to confirm it is yours.',
  devMailbox: 'This is a test server, so no email is sent. Read the code in the <link>development mailbox</link>.',
  confirmOnOtherDevice:
    'For your security the code only works on the device that asked for the account. <link>Sign in here</link> with your email and password first, and you will be brought back to enter it.',
  stillNotWorking:
    'Still not working? If an account was requested for this address more than once, only the most recent request can be confirmed. <link>Create the account again</link> to get a code that works here.',
  code: 'Code',
  nothingArrived: 'Nothing arrived? Check your spam folder, or <resend>send a new code</resend>. <link>Use a different address</link>',
  codeResent: 'If that address is waiting for a code, a new one is on its way.',

  // Forgotten password
  resetTitle: 'Reset your password',
  newPasswordTitle: 'Choose a new password',
  forgotLead: 'Enter the email address of your account and we will send you a code.',
  sendCode: 'Send code',
  passwordChanged: 'Password changed. Sign in with the new one.',
  resetCodeSent: 'If <b>{address}</b> has an account, an 8-digit code is on its way. It works for 15 minutes.',
  devMailboxShort: 'Test server: read the code in the <link>development mailbox</link>.',
  newPassword: 'New password',
  changePassword: 'Change password',
  resetSignsOut: 'Changing your password signs out all your devices.',
  backToSignIn: 'Back to sign in',

  // Coming back from Google
  googleAdded: 'Google sign-in was added to your account',
  didNotWork: 'That did not work',
  signingYouIn: 'Signing you in…',
  oneMoment: 'One moment.',

  // What is stored, and where (privacy and terms; drafts)
  privacyLead: 'The short version: your data is yours. It is kept to run the app for you, and for nothing else.',
  privacyDeviceTitle: 'On your device',
  privacyDevice: 'Everything you enter is stored on the device first, so the app works without a connection. Without an account, it never leaves that device.',
  privacyAccountTitle: 'With an account',
  privacyAccount:
    'A copy of your applications, vault entries, documents, drafts and settings is kept on the server so that your devices stay in step. It is encrypted where it is stored. The server also keeps what an account needs: your email address and name, a one-way hash of your password (never the password), and, if you use it, the identifier of your Google account.',
  privacyRecord: 'For your security the server records sign-ins and account changes (time, IP address, browser). You can see this record under Account. It is deleted after 180 days.',
  privacyNeverTitle: 'What never reaches the server',
  privacyNever: 'Keys for AI providers stay on the device where you typed them. When you use an AI feature, the text it needs goes straight from your device to the provider you chose, under your own key.',
  privacyNotDoneTitle: 'What is not done',
  privacyNotDone: 'No advertising, no analytics, no tracking, no selling or sharing of your data. Emails are plain text with no tracking.',
  privacyChoicesTitle: 'Your choices',
  privacyChoices:
    'Under Account you can download everything the server holds about you, sign out any device, and delete your account. Deleting it erases your data from the server at once. Sign-ups that are never confirmed are removed after 7 days.',
  termsTitle: 'Terms',
  terms: 'Use Applycator for your own job search. Do not try to access other people’s accounts or disrupt the service. The service is provided as it is, without a guarantee that it is always available: keep your own copies of documents that matter.',
  draftNote: 'Draft for testing. Before this is offered to the public, have these texts reviewed and name the operator and a contact address here.',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  glossary: {
    // "The short version" means "in short", not a saved version of a draft.
    privacyLead: ['version'],
  },
  same: {
    // "Server" is the everyday word in German, Dutch and Italian.
    serverIs: ['de', 'nl', 'it'],
    // "Code" is the usual word for a one-time code in French, German and Dutch.
    code: ['fr', 'de', 'nl'],
    // "Password" is the everyday word in Italian.
    password: ['it'],
  },
};
