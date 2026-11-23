import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/** Derives an independent key for one purpose from the master secret. */
export function deriveKey(master: Buffer, purpose: string, length = 32): Buffer {
  return Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), `applycator/${purpose}`, length));
}

export const sha256Hex = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
export const hmacHex = (key: Buffer, data: string) => createHmac('sha256', key).update(data).digest('hex');
export const hmacB64 = (key: Buffer, data: string) => createHmac('sha256', key).update(data).digest('base64url');

/** URL-safe random token with `bytes` of entropy. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

/** Random decimal code, e.g. "042917". */
export function randomDigits(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += randomInt(0, 10);
  return out;
}

/** Compares two strings without leaking where they differ. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    // Still do a comparison so the time taken does not depend on the length check alone.
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export const pkceChallenge = (verifier: string) => createHash('sha256').update(verifier).digest('base64url');

/**
 * Encryption at rest (AES-256-GCM) for synced records and files.
 *
 * Sealed layout: [1 byte version = 1][1 byte key id length][key id][12 byte nonce][ciphertext][16 byte tag].
 * The key id lets old data be read after a new key becomes the active one.
 * `context` (account + record) is authenticated, so a ciphertext cannot be moved to another row.
 */
export class DataBox {
  private keys = new Map<string, Buffer>();
  private activeId: string;

  constructor(keys: { id: string; key: Buffer }[]) {
    if (keys.length === 0) throw new Error('At least one data key is required');
    for (const k of keys) {
      if (k.key.length !== 32) throw new Error(`Data key "${k.id}" must be 32 bytes`);
      this.keys.set(k.id, k.key);
    }
    this.activeId = keys[0].id;
  }

  seal(plain: Buffer, context: string): Buffer {
    const id = Buffer.from(this.activeId);
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.keys.get(this.activeId)!, nonce);
    cipher.setAAD(Buffer.from(context));
    const body = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([Buffer.from([1, id.length]), id, nonce, body, cipher.getAuthTag()]);
  }

  open(sealed: Uint8Array, context: string): Buffer {
    const buf = Buffer.from(sealed.buffer, sealed.byteOffset, sealed.byteLength);
    if (buf.length < 2 + 12 + 16 || buf[0] !== 1) throw new Error('Unreadable encrypted value');
    const idLength = buf[1];
    const id = buf.subarray(2, 2 + idLength).toString();
    const key = this.keys.get(id);
    if (!key) throw new Error(`No data key "${id}" is configured (was a key removed from DATA_ENCRYPTION_KEYS?)`);
    const nonce = buf.subarray(2 + idLength, 14 + idLength);
    const tag = buf.subarray(buf.length - 16);
    const body = buf.subarray(14 + idLength, buf.length - 16);
    const decipher = createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]);
  }

  /** True when `sealed` was written with a key that is no longer the active one. */
  needsRekey(sealed: Uint8Array): boolean {
    const idLength = sealed[1];
    return Buffer.from(sealed.subarray(2, 2 + idLength)).toString() !== this.activeId;
  }
}
