import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { render, type Locale, type Text } from '../i18n/index.ts';

export interface ArgonParams {
  memoryKiB: number;
  passes: number;
  parallelism: number;
}

/** Hashing uses a lot of memory by design; a small queue keeps a burst of sign-ins from exhausting it. */
const MAX_CONCURRENT = 3;
let running = 0;
const waiting: (() => void)[] = [];

async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_CONCURRENT) await new Promise<void>((resolve) => waiting.push(resolve));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

function derive(password: string, salt: Buffer, p: ArgonParams, pepper: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2(
      'argon2id',
      {
        // NFKC so the same password typed on different keyboards hashes the same.
        message: Buffer.from(password.normalize('NFKC')),
        nonce: salt,
        parallelism: p.parallelism,
        tagLength: 32,
        memory: p.memoryKiB,
        passes: p.passes,
        secret: pepper,
      },
      (err, key) => (err ? reject(err) : resolve(Buffer.from(key))),
    );
  });
}

const b64 = (b: Buffer) => b.toString('base64').replace(/=+$/, '');

/** Returns a self-describing hash string: $argon2id$v=19$m=…,t=…,p=…$salt$hash */
export async function hashPassword(password: string, params: ArgonParams, pepper: Buffer): Promise<string> {
  const salt = randomBytes(16);
  const key = await withSlot(() => derive(password, salt, params, pepper));
  return `$argon2id$v=19$m=${params.memoryKiB},t=${params.passes},p=${params.parallelism}$${b64(salt)}$${b64(key)}`;
}

function parse(stored: string): { params: ArgonParams; salt: Buffer; key: Buffer } | null {
  const m = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(stored);
  if (!m) return null;
  return {
    params: { memoryKiB: Number(m[1]), passes: Number(m[2]), parallelism: Number(m[3]) },
    salt: Buffer.from(m[4], 'base64'),
    key: Buffer.from(m[5], 'base64'),
  };
}

export async function verifyPassword(
  password: string,
  stored: string,
  current: ArgonParams,
  pepper: Buffer,
): Promise<{ ok: boolean; needsRehash: boolean }> {
  const parsed = parse(stored);
  if (!parsed) return { ok: false, needsRehash: false };
  const key = await withSlot(() => derive(password, parsed.salt, parsed.params, pepper));
  const ok = key.length === parsed.key.length && timingSafeEqual(key, parsed.key);
  const p = parsed.params;
  const needsRehash = ok && (p.memoryKiB !== current.memoryKiB || p.passes !== current.passes || p.parallelism !== current.parallelism);
  return { ok, needsRehash };
}

/** Spends the same time as a real check, for sign-ins to addresses that have no password. */
export async function fakeVerify(password: string, params: ArgonParams, pepper: Buffer): Promise<void> {
  await withSlot(() => derive(password, Buffer.alloc(16, 1), params, pepper));
}

// The passwords people pick most often. A longer breach list can be added behind the same function.
const COMMON = new Set(
  `password password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword1 qwerty123 qwertyuiop 1q2w3e4r5t
  1qaz2wsx3edc 123456789 1234567890 12345678910 0123456789 0987654321 9876543210 1234512345 1111111111 0000000000
  iloveyou123 letmein123 welcome123 admin12345 administrator changeme123 football123 baseball123 superman123
  sunshine123 princess123 dragon12345 monkey12345 abc123456789 abcd123456 qazwsxedcrfv zxcvbnm123 asdfghjkl1
  1q2w3e4r5t6y q1w2e3r4t5 trustno1234 starwars123 whatever123 master12345 michael123 jennifer123 applycator
  applycator1 applycator123 jobsearch123 hireme12345 correcthorsebatterystaple`
    .split(/\s+/)
    .filter(Boolean),
);

/** Says why a password is not acceptable, as a message to write in the person's language, or null when it is fine. */
export function passwordIssue(password: string, minLength: number, context: { email?: string; name?: string } = {}): Text | null {
  const length = [...password].length;
  if (length < minLength) return { key: 'password.tooShort', params: { min: minLength } };
  if (length > 256) return { key: 'password.tooLong', params: { max: 256 } };
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return { key: 'password.common' };
  if (/^(.)\1+$/.test(password)) return { key: 'password.repeated' };
  const email = context.email?.toLowerCase() ?? '';
  const local = email.split('@')[0] ?? '';
  if (email && (lower === email || (local.length >= 4 && lower === local))) return { key: 'password.isEmail' };
  const name = context.name?.trim().toLowerCase() ?? '';
  if (name.length >= 4 && lower.replace(/\s+/g, '') === name.replace(/\s+/g, '')) return { key: 'password.isName' };
  return null;
}

/** Returns why a password is not acceptable, written in a language (English by default), or null when it is fine. */
export function passwordProblem(password: string, minLength: number, context: { email?: string; name?: string } = {}, locale: Locale = 'en'): string | null {
  const issue = passwordIssue(password, minLength, context);
  return issue ? render(locale, issue) : null;
}
