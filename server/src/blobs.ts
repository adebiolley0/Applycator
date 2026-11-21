import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { BLOB_COLLECTIONS } from '../../shared/protocol.ts';
import type { Ctx } from './context.ts';
import { ApiError, notFound } from './errors.ts';
import { parse, requireAuth } from './http.ts';

/**
 * Files that belong to synced records (CV PDFs, attachments). Stored on disk, encrypted, one
 * file per record, under the owner's folder. A file never changes once uploaded; it goes away
 * when its record is deleted.
 */

// Stricter than record ids: these values become part of a file path.
const SafeId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const Params = z.object({ collection: z.enum(BLOB_COLLECTIONS), id: SafeId });

export function blobPath(ctx: Ctx, userId: string, collection: string, id: string): string {
  return path.join(ctx.config.dataDir, 'blobs', userId, collection, `${id}.bin`);
}

const context = (userId: string, collection: string, id: string) => `blob|${userId}|${collection}|${id}`;

export function readBlob(ctx: Ctx, userId: string, collection: string, id: string): Buffer | undefined {
  if (!ctx.db.get('SELECT 1 FROM blobs WHERE user_id = ? AND collection = ? AND id = ?', userId, collection, id)) return undefined;
  try {
    return ctx.box.open(readFileSync(blobPath(ctx, userId, collection, id)), context(userId, collection, id));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw e;
  }
}

export function blobRoutes(app: FastifyInstance, ctx: Ctx): void {
  const { db, config } = ctx;
  const maxBytes = config.limits.blobBytes;

  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: maxBytes + 1024 }, (_req, body, done) => done(null, body));

  app.put(
    '/v1/blobs/:collection/:id',
    // Room for the base64 form the phone apps use.
    { bodyLimit: Math.ceil(maxBytes * 1.4) + 4096, config: { rateLimit: { max: 120, timeWindow: 60_000 } } },
    async (req, reply) => {
      const auth = await requireAuth(ctx, req);
      const { collection, id } = parse(Params, req.params);

      let data: Buffer;
      if (Buffer.isBuffer(req.body)) {
        data = req.body;
      } else {
        const body = parse(z.object({ data: z.string().regex(/^[A-Za-z0-9+/]*={0,2}$/, 'Expected base64') }), req.body);
        data = Buffer.from(body.data, 'base64');
      }
      if (data.length === 0) throw new ApiError(400, 'invalid_request', 'The file is empty.');
      if (data.length > maxBytes) throw new ApiError(413, 'payload_too_large', `Files can be at most ${Math.floor(maxBytes / 1024 / 1024)} MB.`);

      const sha256 = createHash('sha256').update(data).digest('hex');
      const existing = db.get<{ sha256: string }>('SELECT sha256 FROM blobs WHERE user_id = ? AND collection = ? AND id = ?', auth.userId, collection, id);
      if (existing) {
        if (existing.sha256 === sha256) return reply.code(204).send();
        throw new ApiError(409, 'conflict', 'A different file is already stored for this record.');
      }
      const user = db.get<{ storage_bytes: number }>('SELECT storage_bytes FROM users WHERE id = ?', auth.userId)!;
      if (user.storage_bytes + data.length > config.limits.userStorageBytes) {
        throw new ApiError(413, 'quota_exceeded', 'Your file storage is full. Delete documents you no longer need.');
      }

      const file = blobPath(ctx, auth.userId, collection, id);
      mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      const temp = `${file}.${process.pid}.tmp`;
      writeFileSync(temp, ctx.box.seal(data, context(auth.userId, collection, id)), { mode: 0o600 });
      renameSync(temp, file);
      try {
        db.tx(() => {
          db.run('INSERT INTO blobs (user_id, collection, id, size, sha256, created_at) VALUES (?, ?, ?, ?, ?, ?)', auth.userId, collection, id, data.length, sha256, ctx.now());
          db.run('UPDATE users SET storage_bytes = storage_bytes + ? WHERE id = ?', data.length, auth.userId);
        });
      } catch (e) {
        rmSync(file, { force: true });
        throw e;
      }
      return reply.code(201).send({ size: data.length, sha256 });
    },
  );

  app.head('/v1/blobs/:collection/:id', async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const { collection, id } = parse(Params, req.params);
    const row = db.get<{ size: number }>('SELECT size FROM blobs WHERE user_id = ? AND collection = ? AND id = ?', auth.userId, collection, id);
    return reply.code(row ? 200 : 404).send();
  });

  app.get('/v1/blobs/:collection/:id', { config: { rateLimit: { max: 300, timeWindow: 60_000 } } }, async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const { collection, id } = parse(Params, req.params);
    const { format } = parse(z.object({ format: z.enum(['raw', 'base64', 'meta']).default('raw') }), req.query);
    void reply.header('cache-control', 'private, no-store');
    if (format === 'meta') {
      // "Is it there?" without an error status, so a normal check does not litter the browser console.
      const row = db.get<{ size: number; sha256: string }>('SELECT size, sha256 FROM blobs WHERE user_id = ? AND collection = ? AND id = ?', auth.userId, collection, id);
      return row ? { exists: true, size: row.size, sha256: row.sha256 } : { exists: false };
    }
    const data = readBlob(ctx, auth.userId, collection, id);
    if (!data) throw notFound('This file is not on the server.');
    if (format === 'base64') return { data: data.toString('base64'), size: data.length };
    // Never let a browser interpret an uploaded file as a page.
    return reply
      .header('content-type', 'application/octet-stream')
      .header('content-disposition', 'attachment')
      .header('x-content-type-options', 'nosniff')
      .header('content-security-policy', "default-src 'none'; sandbox")
      .send(data);
  });
}

/** Removes everything stored on disk for an account. */
export function removeUserFiles(ctx: Ctx, userId: string): void {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Error('Unexpected account id');
  rmSync(path.join(ctx.config.dataDir, 'blobs', userId), { recursive: true, force: true });
}
