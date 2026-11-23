import { rmSync } from 'node:fs';
import {
  BLOB_COLLECTIONS,
  LIMITS,
  type FieldConflict,
  type PullChange,
  type PullResponse,
  type PushChange,
  type PushResponse,
  type PushResult,
  type RecordData,
  type SyncCollection,
} from '../../../shared/protocol.ts';
import type { Ctx } from '../context.ts';
import { blobPath } from '../blobs.ts';

/**
 * What is stored (encrypted) for each record: the record itself plus, per field, the change
 * number at which that field last changed. Fields not listed changed last when the record was created.
 * This is what lets two devices edit different fields of the same record without losing either edit.
 */
interface Envelope {
  d: RecordData;
  c: number;
  f: Record<string, number>;
}

interface RecordRow {
  seq: number;
  deleted: number;
  body: Uint8Array | null;
}

const context = (userId: string, collection: string, id: string) => `record|${userId}|${collection}|${id}`;
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isBlobCollection = (c: string) => (BLOB_COLLECTIONS as readonly string[]).includes(c);

export function pushChanges(ctx: Ctx, userId: string, deviceId: string, changes: PushChange[]): PushResponse {
  const { db, box } = ctx;
  const now = ctx.now();
  const filesToRemove: string[] = [];
  let wrote = false;

  const response = db.tx(() => {
    const nextSeq = () => db.get<{ change_seq: number }>('UPDATE users SET change_seq = change_seq + 1 WHERE id = ? RETURNING change_seq', userId)!.change_seq;
    let liveCount: number | undefined;
    const results: PushResult[] = [];

    const store = (collection: SyncCollection, id: string, seq: number, env: Envelope, insert: boolean) => {
      const plain = Buffer.from(JSON.stringify(env));
      const body = box.seal(plain, context(userId, collection, id));
      if (insert) {
        db.run(
          'INSERT INTO records (user_id, collection, id, seq, deleted, body, bytes, updated_at, updated_by) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)',
          userId,
          collection,
          id,
          seq,
          body,
          plain.length,
          now,
          deviceId,
        );
      } else {
        db.run(
          'UPDATE records SET seq = ?, deleted = 0, body = ?, bytes = ?, updated_at = ?, updated_by = ? WHERE user_id = ? AND collection = ? AND id = ?',
          seq,
          body,
          plain.length,
          now,
          deviceId,
          userId,
          collection,
          id,
        );
      }
      wrote = true;
    };

    for (const change of changes) {
      const { collection, id } = change;
      const done = (r: Omit<PushResult, 'collection' | 'id'>) => results.push({ collection, id, ...r });
      const row = db.get<RecordRow>('SELECT seq, deleted, body FROM records WHERE user_id = ? AND collection = ? AND id = ?', userId, collection, id);

      if (change.op === 'delete') {
        // Deleting always wins over a concurrent edit: the user asked for the record to go.
        if (!row) {
          done({ status: 'ok', seq: 0 });
        } else if (row.deleted) {
          done({ status: 'ok', seq: row.seq });
        } else {
          const seq = nextSeq();
          db.run('UPDATE records SET seq = ?, deleted = 1, body = NULL, bytes = 0, updated_at = ?, updated_by = ? WHERE user_id = ? AND collection = ? AND id = ?', seq, now, deviceId, userId, collection, id);
          wrote = true;
          if (isBlobCollection(collection)) {
            const blob = db.get<{ size: number }>('SELECT size FROM blobs WHERE user_id = ? AND collection = ? AND id = ?', userId, collection, id);
            if (blob) {
              db.run('DELETE FROM blobs WHERE user_id = ? AND collection = ? AND id = ?', userId, collection, id);
              db.run('UPDATE users SET storage_bytes = MAX(0, storage_bytes - ?) WHERE id = ?', blob.size, userId);
              filesToRemove.push(blobPath(ctx, userId, collection, id));
            }
          }
          done({ status: 'ok', seq });
        }
        continue;
      }

      if (Buffer.byteLength(JSON.stringify(change.data)) > LIMITS.recordBytes) {
        done({ status: 'rejected', seq: row?.seq ?? 0, error: 'too_large' });
        continue;
      }

      if (!row) {
        liveCount ??= db.get<{ n: number }>('SELECT COUNT(*) AS n FROM records WHERE user_id = ? AND deleted = 0', userId)!.n;
        if (liveCount >= ctx.config.limits.userRecords) {
          done({ status: 'rejected', seq: 0, error: 'quota_exceeded' });
          continue;
        }
        liveCount++;
        const seq = nextSeq();
        store(collection, id, seq, { d: change.data, c: seq, f: {} }, true);
        done({ status: 'ok', seq });
        continue;
      }

      if (row.deleted) {
        // Deleted on another device while this one was editing it.
        done({ status: 'deleted', seq: row.seq });
        continue;
      }

      const env = JSON.parse(box.open(row.body!, context(userId, collection, id)).toString()) as Envelope;
      const keys = (a: RecordData, b: RecordData) => [...new Set([...Object.keys(a), ...Object.keys(b)])];

      if (change.base === row.seq) {
        // The device had the latest version: take its record as is, and note which fields moved.
        const changed = keys(env.d, change.data).filter((k) => !same(env.d[k], change.data[k]));
        if (changed.length === 0) {
          done({ status: 'ok', seq: row.seq });
          continue;
        }
        const seq = nextSeq();
        for (const k of changed) env.f[k] = seq;
        env.d = change.data;
        store(collection, id, seq, env, false);
        done({ status: 'ok', seq });
        continue;
      }

      // Another device changed this record in the meantime: lay this device's changed fields over the stored record.
      const fields = change.fields ?? keys(env.d, change.data);
      const merged: RecordData = { ...env.d };
      const conflicts: FieldConflict[] = [];
      const moved: string[] = [];
      for (const k of fields) {
        const has = Object.hasOwn(change.data, k);
        const mine = has ? change.data[k] : undefined;
        if (same(env.d[k], mine)) continue;
        // The same field changed on both sides: the later arrival wins, and the device is told what it replaced.
        if ((env.f[k] ?? env.c) > change.base) conflicts.push({ field: k, theirs: env.d[k] ?? null });
        if (has) merged[k] = mine;
        else delete merged[k];
        moved.push(k);
      }
      if (moved.length === 0) {
        done({ status: 'merged', seq: row.seq, data: env.d });
        continue;
      }
      const seq = nextSeq();
      for (const k of moved) env.f[k] = seq;
      env.d = merged;
      store(collection, id, seq, env, false);
      done({ status: 'merged', seq, data: merged, ...(conflicts.length ? { conflicts } : {}) });
    }

    const user = db.get<{ change_seq: number; sync_epoch: string }>('SELECT change_seq, sync_epoch FROM users WHERE id = ?', userId)!;
    return { epoch: user.sync_epoch, head: user.change_seq, results } satisfies PushResponse;
  });

  for (const file of filesToRemove) rmSync(file, { force: true });
  if (wrote) ctx.hub.notify(userId);
  return response;
}

export function pullChanges(ctx: Ctx, userId: string, since: number, limit: number): PullResponse {
  const { db, box } = ctx;
  const user = db.get<{ change_seq: number; tombstone_floor: number; sync_epoch: string }>(
    'SELECT change_seq, tombstone_floor, sync_epoch FROM users WHERE id = ?',
    userId,
  )!;
  const base = { epoch: user.sync_epoch, head: user.change_seq };
  // Deletions older than the retention period are forgotten. A device that was away longer cannot
  // catch up from the change feed alone and has to compare against a full copy.
  if (since > 0 && since < user.tombstone_floor) return { ...base, changes: [], next: since, more: false, reset: true };

  const rows = db.all<RecordRow & { collection: SyncCollection; id: string }>(
    // A first pull has no use for records that are already deleted.
    `SELECT collection, id, seq, deleted, body FROM records WHERE user_id = ? AND seq > ? ${since === 0 ? 'AND deleted = 0' : ''} ORDER BY seq LIMIT ?`,
    userId,
    since,
    limit + 1,
  );
  const more = rows.length > limit;
  const page = more ? rows.slice(0, limit) : rows;
  const changes: PullChange[] = page.map((r) =>
    r.deleted || !r.body
      ? { collection: r.collection, id: r.id, seq: r.seq, deleted: true }
      : { collection: r.collection, id: r.id, seq: r.seq, deleted: false, data: (JSON.parse(box.open(r.body, context(userId, r.collection, r.id)).toString()) as Envelope).d },
  );
  return { ...base, changes, next: more ? page[page.length - 1].seq : user.change_seq, more, reset: false };
}

/** Every live record of an account, decrypted (for the data export). */
export function allRecords(ctx: Ctx, userId: string): Map<string, RecordData[]> {
  const out = new Map<string, RecordData[]>();
  const rows = ctx.db.all<{ collection: string; id: string; body: Uint8Array }>(
    'SELECT collection, id, body FROM records WHERE user_id = ? AND deleted = 0 ORDER BY collection, id',
    userId,
  );
  for (const r of rows) {
    const env = JSON.parse(ctx.box.open(r.body, context(userId, r.collection, r.id)).toString()) as Envelope;
    if (!out.has(r.collection)) out.set(r.collection, []);
    out.get(r.collection)!.push(env.d);
  }
  return out;
}
