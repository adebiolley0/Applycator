import { DataBox, deriveKey } from './crypto.ts';
import type { Config } from './config.ts';
import { Db } from './db.ts';
import { writeAudit, type AuditEntry } from './audit.ts';
import { createMailer, type Mail, type Mailer } from './mail.ts';
import { ChangeHub } from './sync/hub.ts';

export interface Logger {
  info(obj: unknown, msg?: string): void;
  warn(obj: unknown, msg?: string): void;
  error(obj: unknown, msg?: string): void;
}

const silent: Logger = { info() {}, warn() {}, error() {} };

/** Everything a request handler needs, created once at start-up. Tests pass their own clock and mailer. */
export interface Ctx {
  config: Config;
  db: Db;
  box: DataBox;
  keys: {
    /** Signs access tokens. */
    access: Uint8Array;
    /** Authenticates refresh tokens. */
    refresh: Buffer;
    /** Hashes emailed codes, sign-in tickets and OAuth state before they are stored. */
    lookup: Buffer;
    /** Mixed into every password hash; a stolen database alone cannot be brute-forced. */
    pepper: Buffer;
  };
  mailer: Mailer;
  hub: ChangeHub;
  log: Logger;
  now(): number;
  audit(entry: AuditEntry): void;
  /** Sends in the background so response times do not reveal whether an address has an account. */
  mail(mail: Mail): void;
}

export interface CtxOptions {
  db?: Db;
  mailer?: Mailer;
  now?: () => number;
  log?: Logger;
}

export function createContext(config: Config, options: CtxOptions = {}): Ctx {
  const log = options.log ?? silent;
  const db = options.db ?? new Db(config.databaseFile);
  const mailer = options.mailer ?? createMailer(config, (line) => console.log(line));
  const now = options.now ?? (() => Date.now());
  return {
    config,
    db,
    box: new DataBox(config.dataKeys),
    keys: {
      access: deriveKey(config.appSecret, 'access-token'),
      refresh: deriveKey(config.appSecret, 'refresh-token'),
      lookup: deriveKey(config.appSecret, 'lookup-hash'),
      pepper: deriveKey(config.appSecret, 'password-pepper'),
    },
    mailer,
    hub: new ChangeHub(),
    log,
    now,
    audit: (entry) => writeAudit(db, now(), entry),
    mail: (mail) => {
      mailer.send(mail).catch((err) => log.error({ err, to: mail.to, subject: mail.subject }, 'Sending email failed'));
    },
  };
}
