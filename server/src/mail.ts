import type { Config } from './config.ts';
import { localeOf, t, type MessageKey, type Params } from './i18n/index.ts';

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

const groups = (code: string) => (code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : `${code.slice(0, 3)} ${code.slice(3)}`);

/** Who an email goes to, and the language it is written in (the account's). */
export interface Recipient {
  email: string;
  locale?: string | null;
}

type Kind = 'code' | 'alert' | 'none';

/**
 * Builds a message in the recipient's language. Plain text only: no tracking pixels, no remote content.
 * A code goes on its own line, indented by four spaces, in every language (devices and tests read it from there).
 */
function compose(to: Recipient, subject: MessageKey, parts: { intro: MessageKey; code?: string; after?: MessageKey; kind: Kind; params?: Params }): Mail {
  const locale = localeOf(to);
  const params = { ...parts.params, ...(parts.code ? { code: groups(parts.code) } : {}) };
  const paragraphs = [t(locale, parts.intro, params)];
  if (parts.code) paragraphs.push(`    ${groups(parts.code)}`);
  if (parts.after) paragraphs.push(t(locale, parts.after, params));
  let text = paragraphs.join('\n\n');
  if (parts.kind === 'code') text += `\n\n${t(locale, 'mail.codeFooter')}`;
  if (parts.kind === 'alert') text += `\n\n${t(locale, 'mail.alertFooter')}`;
  return { to: to.email, subject: t(locale, subject, params), text: `${text}\n\nApplycator` };
}

const METHOD: Record<'password' | 'google' | 'email_code', MessageKey> = { password: 'mail.methodPassword', google: 'mail.methodGoogle', email_code: 'mail.methodEmailCode' };

/** Every message the server sends, each in the language of the account it is about. */
export const mails = {
  verifyEmail: (to: Recipient, code: string, minutes: number): Mail =>
    compose(to, 'mail.verifySubject', { intro: 'mail.verifyIntro', code, after: 'mail.codeExpiry', kind: 'code', params: { minutes } }),
  alreadyRegistered: (to: Recipient): Mail => compose(to, 'mail.alreadyRegisteredSubject', { intro: 'mail.alreadyRegisteredText', kind: 'code' }),
  resetPassword: (to: Recipient, code: string, minutes: number): Mail =>
    compose(to, 'mail.resetSubject', { intro: 'mail.resetIntro', code, after: 'mail.resetExpiry', kind: 'code', params: { minutes } }),
  passwordChanged: (to: Recipient): Mail => compose(to, 'mail.passwordChangedSubject', { intro: 'mail.passwordChangedText', kind: 'alert' }),
  changeEmail: (to: Recipient, code: string, minutes: number): Mail =>
    compose(to, 'mail.changeEmailSubject', { intro: 'mail.changeEmailIntro', code, after: 'mail.codeExpiry', kind: 'code', params: { minutes } }),
  emailChanged: (to: Recipient, newEmail: string): Mail =>
    compose(to, 'mail.emailChangedSubject', { intro: 'mail.emailChangedText', kind: 'alert', params: { newEmail } }),
  newSignIn: (to: Recipient, device: string, method: 'password' | 'google' | 'email_code'): Mail => {
    const locale = localeOf(to);
    return compose(to, 'mail.newSignInSubject', {
      intro: 'mail.newSignInText',
      kind: 'alert',
      params: { device: device || t(locale, 'mail.unknownDevice'), method: t(locale, METHOD[method]) },
    });
  },
  googleLinked: (to: Recipient, googleEmail: string): Mail =>
    compose(to, 'mail.googleLinkedSubject', { intro: 'mail.googleLinkedText', kind: 'alert', params: { googleEmail } }),
  googleUnlinked: (to: Recipient): Mail => compose(to, 'mail.googleUnlinkedSubject', { intro: 'mail.googleUnlinkedText', kind: 'alert' }),
  accountDeleted: (to: Recipient): Mail => compose(to, 'mail.accountDeletedSubject', { intro: 'mail.accountDeletedText', kind: 'none' }),
};
