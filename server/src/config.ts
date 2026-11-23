import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(here, '..');

export interface Config {
  env: 'development' | 'test' | 'production';
  host: string;
  port: number;
  /** Where the database file and the encrypted files live. */
  dataDir: string;
  /** `:memory:` in tests. */
  databaseFile: string;
  /** How browsers and Google reach this server, e.g. https://api.example.com (no trailing slash). */
  publicUrl: string;
  /** Browser origins allowed to use the API with cookies. */
  webOrigins: string[];
  /** Origins of the packaged apps' web views. They never get cookies. */
  nativeOrigins: string[];
  /** Where the system browser sends a phone back to the app after Google sign-in. */
  nativeCallbackUrl: string;
  trustProxy: boolean | number | string;
  logLevel: string;

  /** Master secret for tokens, cookies and the password pepper. */
  appSecret: Buffer;
  /** Keys for encryption at rest. The first one encrypts; all can decrypt. */
  dataKeys: { id: string; key: Buffer }[];

  signup: { mode: 'open' | 'allowlist' | 'closed'; allowlist: string[] };
  password: { minLength: number; argon: { memoryKiB: number; passes: number; parallelism: number } };
  legal: { termsVersion: string };
  session: { accessTtlSec: number; idleDays: number; absoluteDays: number; refreshGraceSec: number };
  google: { clientId: string; clientSecret: string; issuer: string } | null;
  mail: { smtpUrl: string | null; from: string; devMailbox: boolean };
  limits: { blobBytes: number; userStorageBytes: number; userRecords: number; jsonBodyBytes: number };
  retention: { auditDays: number; tombstoneDays: number; unverifiedDays: number };
  rateLimit: { enabled: boolean };
  /** Folder with the built web app to serve at `/`, or null. */
  webDir: string | null;
}

const bool = (v: string | undefined, fallback: boolean) => (v === undefined || v === '' ? fallback : /^(1|true|yes|on)$/i.test(v));
const int = (v: string | undefined, fallback: number) => {
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Expected a number, got "${v}"`);
  return n;
};
const list = (v: string | undefined) =>
  (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const originOf = (url: string) => new URL(url).origin;

/** Reads a secret given as base64, base64url or hex and requires at least 32 bytes. */
function decodeSecret(name: string, value: string): Buffer {
  const v = value.trim();
  const buf = /^[0-9a-f]+$/i.test(v) && v.length % 2 === 0 ? Buffer.from(v, 'hex') : Buffer.from(v, 'base64');
  if (buf.length < 32) throw new Error(`${name} must be at least 32 random bytes (try: openssl rand -base64 48)`);
  return buf;
}

interface DevSecrets {
  appSecret: string;
  dataKey: string;
}

/** Development only: create secrets once and keep them next to the database so restarts keep sessions valid. */
function loadDevSecrets(dataDir: string): DevSecrets {
  const file = path.join(dataDir, 'dev-secrets.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as DevSecrets;
  const secrets: DevSecrets = { appSecret: randomBytes(48).toString('base64'), dataKey: randomBytes(32).toString('base64') };
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(file, JSON.stringify(secrets, null, 2), { mode: 0o600 });
  chmodSync(file, 0o600);
  return secrets;
}

const EnvName = z.enum(['development', 'test', 'production']);

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const mode = EnvName.parse(env.NODE_ENV ?? 'development');
  const production = mode === 'production';
  const dataDir = path.resolve(env.DATA_DIR ?? path.join(serverRoot, 'data'));
  const port = int(env.PORT, 8787);
  const publicUrl = (env.PUBLIC_URL ?? `http://localhost:${port}`).replace(/\/+$/, '');

  let appSecret: Buffer;
  let dataKeys: Config['dataKeys'];
  if (env.APP_SECRET && env.DATA_ENCRYPTION_KEYS) {
    appSecret = decodeSecret('APP_SECRET', env.APP_SECRET);
    dataKeys = list(env.DATA_ENCRYPTION_KEYS).map((entry) => {
      const at = entry.indexOf(':');
      if (at < 1) throw new Error('DATA_ENCRYPTION_KEYS must look like "k1:<base64 key>[,k2:<base64 key>]"');
      const id = entry.slice(0, at);
      if (!/^[a-z0-9]{1,16}$/i.test(id)) throw new Error('Key ids in DATA_ENCRYPTION_KEYS must be 1-16 letters or digits');
      const key = decodeSecret(`DATA_ENCRYPTION_KEYS (${id})`, entry.slice(at + 1));
      if (key.length !== 32) throw new Error(`Data key "${id}" must be exactly 32 bytes`);
      return { id, key };
    });
  } else if (production) {
    throw new Error('APP_SECRET and DATA_ENCRYPTION_KEYS are required when NODE_ENV=production. See server/.env.example.');
  } else {
    const dev = loadDevSecrets(dataDir);
    appSecret = decodeSecret('dev appSecret', dev.appSecret);
    dataKeys = [{ id: 'dev', key: decodeSecret('dev dataKey', dev.dataKey) }];
  }

  const webOrigins = list(env.WEB_ORIGINS);
  if (webOrigins.length === 0) {
    webOrigins.push(originOf(publicUrl));
    if (!production) webOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173', `http://127.0.0.1:${port}`);
  }
  for (const o of webOrigins) if (originOf(o) !== o) throw new Error(`WEB_ORIGINS entries must be origins like https://app.example.com (got "${o}")`);

  if (production && !publicUrl.startsWith('https://')) {
    throw new Error('PUBLIC_URL must be an https:// address in production (cookies and Google sign-in require it).');
  }

  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          clientId: env.GOOGLE_CLIENT_ID.trim(),
          clientSecret: env.GOOGLE_CLIENT_SECRET.trim(),
          // The issuer can only be changed outside production, to test against a stand-in.
          issuer: (!production && env.GOOGLE_ISSUER ? env.GOOGLE_ISSUER : 'https://accounts.google.com').replace(/\/+$/, ''),
        }
      : null;

  const defaultWebDir = path.resolve(serverRoot, '..', 'app', 'dist');
  const webDirSetting = env.WEB_DIR ?? (existsSync(path.join(defaultWebDir, 'index.html')) ? defaultWebDir : '');

  const signupMode = z.enum(['open', 'allowlist', 'closed']).parse(env.SIGNUP_MODE ?? 'open');

  return {
    env: mode,
    host: env.HOST ?? (production ? '0.0.0.0' : '127.0.0.1'),
    port,
    dataDir,
    databaseFile: env.DATABASE_FILE ?? path.join(dataDir, 'applycator.db'),
    publicUrl,
    webOrigins,
    nativeOrigins: ['capacitor://localhost', 'https://localhost', 'http://localhost'],
    nativeCallbackUrl: env.NATIVE_CALLBACK_URL ?? 'applycator://auth/callback',
    trustProxy: env.TRUST_PROXY ? (/^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : bool(env.TRUST_PROXY, false) || env.TRUST_PROXY) : false,
    logLevel: env.LOG_LEVEL ?? (mode === 'test' ? 'silent' : 'info'),
    appSecret,
    dataKeys,
    signup: { mode: signupMode, allowlist: list(env.SIGNUP_ALLOWLIST).map((e) => e.toLowerCase()) },
    password: {
      minLength: int(env.PASSWORD_MIN_LENGTH, 10),
      argon: { memoryKiB: int(env.ARGON2_MEMORY_KIB, 65536), passes: int(env.ARGON2_PASSES, 3), parallelism: 1 },
    },
    legal: { termsVersion: env.TERMS_VERSION ?? '2026-11-draft' },
    session: {
      accessTtlSec: int(env.ACCESS_TOKEN_TTL_SEC, 600),
      idleDays: int(env.SESSION_IDLE_DAYS, 30),
      absoluteDays: int(env.SESSION_MAX_DAYS, 180),
      refreshGraceSec: 60,
    },
    google,
    mail: {
      smtpUrl: env.SMTP_URL || null,
      from: env.MAIL_FROM ?? 'Applycator <no-reply@applycator.local>',
      // The development mailbox shows sign-in codes at /dev/outbox. Never available in production.
      devMailbox: !production && bool(env.DEV_MAILBOX, !env.SMTP_URL),
    },
    limits: {
      blobBytes: int(env.MAX_FILE_MB, 25) * 1024 * 1024,
      userStorageBytes: int(env.USER_STORAGE_MB, 1024) * 1024 * 1024,
      userRecords: int(env.USER_MAX_RECORDS, 100_000),
      jsonBodyBytes: 8 * 1024 * 1024,
    },
    retention: {
      auditDays: int(env.AUDIT_RETENTION_DAYS, 180),
      tombstoneDays: int(env.TOMBSTONE_RETENTION_DAYS, 180),
      unverifiedDays: int(env.UNVERIFIED_ACCOUNT_DAYS, 7),
    },
    rateLimit: { enabled: bool(env.RATE_LIMIT, mode !== 'test') },
    webDir: webDirSetting ? path.resolve(webDirSetting) : null,
  };
}

/** A complete configuration for tests, with fast password hashing and nothing on disk. */
export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    env: 'test',
    host: '127.0.0.1',
    port: 0,
    dataDir: '',
    databaseFile: ':memory:',
    publicUrl: 'http://localhost:8787',
    webOrigins: ['http://localhost:8787', 'http://localhost:5173'],
    nativeOrigins: ['capacitor://localhost', 'https://localhost', 'http://localhost'],
    nativeCallbackUrl: 'applycator://auth/callback',
    trustProxy: false,
    logLevel: 'silent',
    appSecret: Buffer.alloc(48, 7),
    dataKeys: [{ id: 't1', key: Buffer.alloc(32, 9) }],
    signup: { mode: 'open', allowlist: [] },
    password: { minLength: 10, argon: { memoryKiB: 1024, passes: 1, parallelism: 1 } },
    legal: { termsVersion: 'test-1' },
    session: { accessTtlSec: 600, idleDays: 30, absoluteDays: 180, refreshGraceSec: 60 },
    google: null,
    mail: { smtpUrl: null, from: 'Applycator <no-reply@test>', devMailbox: true },
    limits: { blobBytes: 1024 * 1024, userStorageBytes: 3 * 1024 * 1024, userRecords: 1000, jsonBodyBytes: 8 * 1024 * 1024 },
    retention: { auditDays: 180, tombstoneDays: 180, unverifiedDays: 7 },
    rateLimit: { enabled: false },
    webDir: null,
    ...overrides,
  };
}
