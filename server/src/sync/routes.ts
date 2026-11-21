import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { LIMITS, RECORD_ID_PATTERN, SYNC_COLLECTIONS, type PushRequest } from '../../../shared/protocol.ts';
import type { Ctx } from '../context.ts';
import { parse, requireAuth } from '../http.ts';
import { pullChanges, pushChanges } from './store.ts';

const Collection = z.enum(SYNC_COLLECTIONS);
const RecordId = z.string().regex(RECORD_ID_PATTERN);
const Base = z.number().int().min(0);
// Names that mean something to JavaScript objects themselves are not accepted as field names.
const RESERVED = new Set(['__proto__', 'constructor', 'prototype']);
const FieldName = z
  .string()
  .min(1)
  .max(64)
  .refine((name) => !RESERVED.has(name), 'Reserved name');

const PushBody = z.object({
  deviceId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  changes: z
    .array(
      z.discriminatedUnion('op', [
        z.object({
          op: z.literal('put'),
          collection: Collection,
          id: RecordId,
          base: Base,
          fields: z.array(FieldName).max(200).nullable(),
          // The server stores records without interpreting them; only the owner's own apps read them back.
          data: z.record(z.string(), z.unknown()).refine((data) => !Object.keys(data).some((name) => RESERVED.has(name)), 'Reserved field name'),
        }),
        z.object({ op: z.literal('delete'), collection: Collection, id: RecordId, base: Base }),
      ]),
    )
    .max(LIMITS.pushBatch),
}) satisfies z.ZodType<PushRequest>;

const PullQuery = z.object({
  since: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(LIMITS.pullPage).default(LIMITS.pullPage),
  wait: z.coerce.number().min(0).max(LIMITS.pullWaitSeconds).default(0),
});

export function syncRoutes(app: FastifyInstance, ctx: Ctx): void {
  app.post('/v1/sync/push', { bodyLimit: ctx.config.limits.jsonBodyBytes, config: { rateLimit: { max: 600, timeWindow: 60_000 } } }, async (req) => {
    const auth = await requireAuth(ctx, req);
    const body = parse(PushBody, req.body);
    return pushChanges(ctx, auth.userId, body.deviceId, body.changes);
  });

  /**
   * Returns changes after `since`. With `wait`, an empty answer is held back until something
   * changes (or the time is up), so other devices see an edit within a moment without polling fast.
   */
  app.get('/v1/sync/pull', { config: { rateLimit: { max: 600, timeWindow: 60_000 } } }, async (req, reply) => {
    const auth = await requireAuth(ctx, req);
    const query = parse(PullQuery, req.query);
    void reply.header('cache-control', 'no-store');

    let result = pullChanges(ctx, auth.userId, query.since, query.limit);
    if (result.changes.length === 0 && !result.reset && query.wait > 0) {
      const closed = new AbortController();
      req.raw.once('close', () => closed.abort());
      await ctx.hub.wait(auth.userId, query.wait * 1000, closed.signal);
      if (closed.signal.aborted) return reply;
      // The session may have been ended while this request was waiting.
      await requireAuth(ctx, req);
      result = pullChanges(ctx, auth.userId, query.since, query.limit);
    }
    return result;
  });
}
