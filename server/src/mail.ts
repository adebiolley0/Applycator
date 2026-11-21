import type { Config } from './config.ts';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

export interface StoredMail extends Mail {
  at: number;
}

/**
 * Development mailer: nothing leaves the machine. Messages are kept in memory (and printed),
 * so sign-in codes can be read from the terminal or from /dev/outbox while testing locally.
 */
export class DevMailer implements Mailer {
  readonly outbox: StoredMail[] = [];
  private print: (line: string) => void;

  constructor(print: (line: string) => void = () => {}) {
    this.print = print;
  }

  send(mail: Mail): Promise<void> {
    this.outbox.push({ ...mail, at: Date.now() });
    if (this.outbox.length > 200) this.outbox.shift();
    this.print(`\n--- email to ${mail.to} ---\nSubject: ${mail.subject}\n\n${mail.text}\n---`);
    return Promise.resolve();
  }

  latest(to: string): StoredMail | undefined {
    return this.outbox.findLast((m) => m.to === to.toLowerCase());
  }
}

/** Sends through any SMTP provider (SMTP_URL=smtps://user:pass@host:465). */
export class SmtpMailer implements Mailer {
  private transport: Promise<{ sendMail(options: Record<string, unknown>): Promise<unknown> }>;
  private from: string;

  constructor(smtpUrl: string, from: string) {
    this.from = from;
    this.transport = import('nodemailer').then((m) => m.default.createTransport(smtpUrl));
  }

  async send(mail: Mail): Promise<void> {
    await (await this.transport).sendMail({ from: this.from, to: mail.to, subject: mail.subject, text: mail.text });
  }
}

export function createMailer(config: Config, print: (line: string) => void): Mailer {
  if (config.mail.smtpUrl) return new SmtpMailer(config.mail.smtpUrl, config.mail.from);
  // Without SMTP, messages are only kept in memory. In production they are never printed: they contain sign-in codes.
  return new DevMailer(config.env === 'production' ? () => {} : print);
}

const footer = '\n\nIf this was not you, you can ignore this message. Nobody can get into your account without the code.\n\nApplycator';
const alertFooter = '\n\nIf this was not you, change your password now and sign out your other devices under Settings → Account.\n\nApplycator';
const groups = (code: string) => (code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : `${code.slice(0, 3)} ${code.slice(3)}`);

/** Every message the server sends. Plain text only: no tracking pixels, no remote content. */
export const mails = {
  verifyEmail: (to: string, code: string, minutes: number): Mail => ({
    to,
    subject: `${groups(code)} is your Applycator code`,
    text: `Welcome to Applycator.\n\nEnter this code in the app to confirm your email address:\n\n    ${groups(code)}\n\nIt works for ${minutes} minutes.${footer}`,
  }),
  alreadyRegistered: (to: string): Mail => ({
    to,
    subject: 'You already have an Applycator account',
    text: `Someone (probably you) tried to create an Applycator account with this address, but one already exists.\n\nSign in with your password, or choose "Forgot password" on the sign-in screen to set a new one.${footer}`,
  }),
  resetPassword: (to: string, code: string, minutes: number): Mail => ({
    to,
    subject: `${groups(code)} is your Applycator password reset code`,
    text: `Enter this code in the app to choose a new password:\n\n    ${groups(code)}\n\nIt works for ${minutes} minutes and can be used once.${footer}`,
  }),
  passwordChanged: (to: string): Mail => ({
    to,
    subject: 'Your Applycator password was changed',
    text: `The password of your Applycator account was just changed, and other devices were signed out.${alertFooter}`,
  }),
  changeEmail: (to: string, code: string, minutes: number): Mail => ({
    to,
    subject: `${groups(code)} confirms your new Applycator email`,
    text: `Enter this code in the app to use this address for your Applycator account:\n\n    ${groups(code)}\n\nIt works for ${minutes} minutes.${footer}`,
  }),
  emailChanged: (to: string, newEmail: string): Mail => ({
    to,
    subject: 'Your Applycator email address was changed',
    text: `The email address of your Applycator account was changed to ${newEmail}. This address no longer signs in.${alertFooter}`,
  }),
  newSignIn: (to: string, device: string, method: string): Mail => ({
    to,
    subject: 'New sign-in to your Applycator account',
    text: `Your account was just used to sign in on a new device: ${device || 'unknown device'} (${method}).${alertFooter}`,
  }),
  googleLinked: (to: string, googleEmail: string): Mail => ({
    to,
    subject: 'Google sign-in was added to your Applycator account',
    text: `You can now sign in to Applycator with the Google account ${googleEmail}.${alertFooter}`,
  }),
  googleUnlinked: (to: string): Mail => ({
    to,
    subject: 'Google sign-in was removed from your Applycator account',
    text: `Google sign-in was removed from your Applycator account. Use your email address and password to sign in.${alertFooter}`,
  }),
  accountDeleted: (to: string): Mail => ({
    to,
    subject: 'Your Applycator account was deleted',
    text: `Your Applycator account and everything stored in it on our server (applications, vault, documents) were deleted. This cannot be undone.\n\nData that is still on your own devices is removed when you sign out there.\n\nApplycator`,
  }),
};
