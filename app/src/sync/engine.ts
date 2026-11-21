import { liveQuery } from 'dexie';
import {
  BLOB_COLLECTIONS,
  BLOB_REF_FIELD,
  LIMITS,
  SYNC_COLLECTIONS,
  type PullChange,
  type PullResponse,
  type PushChange,
  type PushResponse,
  type PushResult,
  type RecordData,
} from '../../../shared/protocol';
import { db, getLocal, setLocal } from '../db';
import { nowIso, uid } from '../core/domain';
import { ApiError, NoServerError, OfflineError, api, downloadFile, uploadFile } from './api';
import { markAsRemote, type OutboxEntry } from './tracking';

/**
 * Keeps this device's database and the account on the server in step.
 *
 *  upload: every local change is in the outbox (see tracking.ts). Changes are sent in small
 *          batches; the server merges them with what other devices did and says what came out.
 *  download: the server numbers every change of the account. The device remembers the last
 *          number it has seen and asks for everything after it, waiting when there is nothing.
 *
 * The app never waits for any of this: screens read and write the local database only.
 */

export interface SyncStatus {
  phase: 'off' | 'syncing' | 'idle' | 'offline' | 'error';
  /** When everything was last known to be in step. */
  lastSyncedAt?: number;
  error?: string;
}

interface SyncPosition {
  cursor: number;
  epoch: string;
}

const PUSH_BATCH = 50;
const PUSH_BYTES = 3_000_000;
/** How long a download request may wait at the server for news. Tests shorten it. */
let waitSeconds: number = LIMITS.pullWaitSeconds;
/** Tabs of one browser share a database, so only the tab holding this lock syncs. */
let lockName: string | null = 'applycator-sync';
export function configureSync(options: { waitSeconds?: number; lockName?: string | null }): void {
  if (options.waitSeconds !== undefined) waitSeconds = options.waitSeconds;
  if (options.lockName !== undefined) lockName = options.lockName;
}
const tables = [...SYNC_COLLECTIONS];
const hasFile = (table: string) => (BLOB_COLLECTIONS as readonly string[]).includes(table);
const bookkeeping = () => [...tables.map((t) => db.table(t)), db.outbox, db.seqs, db.local];
const key = (table: string, id: string): [string, string] => [table, id];

// ---------------------------------------------------------------------------------------------
// Status, for the UI. Kept in the local database so every open tab shows the same thing,
// including tabs that are not the one doing the syncing.
// ---------------------------------------------------------------------------------------------

export const SYNC_STATUS_KEY = 'syncStatus';
let status: SyncStatus = { phase: 'off' };

function setStatus(patch: Partial<SyncStatus>): void {
  const next = { ...status, ...patch };
  const changed = next.phase !== status.phase || next.error !== status.error || (next.lastSyncedAt ?? 0) - (status.lastSyncedAt ?? 0) > 60_000;
  status = next;
  if (changed) void setLocal(SYNC_STATUS_KEY, status).catch(() => undefined);
}

// ---------------------------------------------------------------------------------------------
// Records on the wire
// ---------------------------------------------------------------------------------------------

type LocalRecord = Record<string, unknown> & { blob?: Blob };

/** A record as sent to the server: the file stays behind, a note about it goes along. */
function toWire(table: string, record: LocalRecord): RecordData {
  if (!hasFile(table)) return record;
  const { blob, ...rest } = record;
  if (blob) rest[BLOB_REF_FIELD] = { size: blob.size, type: blob.type || String(record.mime ?? record.value ?? '') };
  return rest;
}

const idOf = (table: string, record: RecordData) => String(record[db.table(table).schema.primKey.keyPath as string]);

/**
 * Stores a record that came from the server, without losing edits made here that have not been
 * uploaded yet: the fields this device changed keep their local value.
 */
async function applyServerRecord(table: string, id: string, data: RecordData, seq: number, confirmed: boolean): Promise<void> {
  const store = db.table(table);
  const [entry, local] = await Promise.all([db.outbox.get(key(table, id)), store.get(id) as Promise<LocalRecord | undefined>]);
  if (entry?.op === 'delete') {
    // Deleted here; that deletion is on its way up and wins.
    if (confirmed) await db.seqs.put({ table, id, seq });
    return;
  }
  let next: LocalRecord = { ...data, [store.schema.primKey.keyPath as string]: id };
  if (local?.blob) next.blob = local.blob;
  if (entry && local) {
    if (entry.fields === null) next = local;
    else {
      for (const field of entry.fields) {
        if (field in local) next[field] = local[field];
        else delete next[field];
      }
    }
  }
  await store.put(next);
  // With edits still pending, the old version number stays: the server then knows this device
  // has not seen the other change and reports a real conflict if both touched the same field.
  if (confirmed || !entry) await db.seqs.put({ table, id, seq });
}

async function applyServerDelete(table: string, id: string): Promise<void> {
  await db.table(table).delete(id);
  await db.outbox.delete(key(table, id));
  await db.seqs.delete(key(table, id));
}

// ---------------------------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------------------------

type Pending = OutboxEntry & { error?: string };

async function collectBatch(): Promise<{ changes: PushChange[]; sent: Pending[]; waiting: number }> {
  const entries = (await db.outbox.orderBy('at').limit(PUSH_BATCH * 2).toArray()) as Pending[];
  const changes: PushChange[] = [];
  const sent: Pending[] = [];
  let bytes = 0;
  let waiting = 0;
  for (const entry of entries) {
    if (entry.error) continue;
    if (sent.length >= PUSH_BATCH || bytes > PUSH_BYTES) {
      waiting++;
      continue;
    }
    const collection = entry.table as PushChange['collection'];
    const base = (await db.seqs.get(key(entry.table, entry.id)))?.seq ?? 0;
    if (entry.op === 'delete') {
      changes.push({ op: 'delete', collection, id: entry.id, base });
      sent.push(entry);
      continue;
    }
    const record = (await db.table(entry.table).get(entry.id)) as LocalRecord | undefined;
    if (!record) {
      await db.outbox.delete(key(entry.table, entry.id));
      continue;
    }
    // A record's file goes up before the record, so no device ever sees a record whose file is missing.
    if (hasFile(entry.table) && record.blob && base === 0) {
      try {
        await uploadFile(entry.table, entry.id, record.blob);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 413 || e.status === 409 || e.status === 400)) {
          await db.outbox.update(key(entry.table, entry.id), { error: e.code } as Partial<Pending>);
          continue;
        }
        throw e;
      }
    }
    const data = toWire(entry.table, record);
    bytes += JSON.stringify(data).length;
    changes.push({ op: 'put', collection, id: entry.id, base, fields: entry.fields, data });
    sent.push(entry);
  }
  return { changes, sent, waiting };
}

async function applyPushResults(sent: Pending[], results: PushResult[]): Promise<{ table: string; id: string; theirs: unknown; field: string }[]> {
  const conflicts: { table: string; id: string; theirs: unknown; field: string }[] = [];
  await db.transaction('rw', bookkeeping(), async (tx) => {
    markAsRemote(tx);
    for (let i = 0; i < sent.length; i++) {
      const entry = sent[i];
      const result = results[i];
      if (!result) continue;
      const k = key(entry.table, entry.id);
      const current = await db.outbox.get(k);
      // If the record changed again while the request was under way, its entry stays for the next round.
      const settled = current !== undefined && current.rev === entry.rev;

      if (result.status === 'rejected') {
        if (settled) await db.outbox.update(k, { error: result.error ?? 'rejected' } as Partial<Pending>);
      } else if (result.status === 'deleted') {
        await applyServerDelete(entry.table, entry.id);
      } else if (entry.op === 'delete') {
        await db.seqs.delete(k);
        if (settled) await db.outbox.delete(k);
      } else {
        if (result.status === 'merged' && result.data) await applyServerRecord(entry.table, entry.id, result.data, result.seq, true);
        else if (result.seq > 0) await db.seqs.put({ table: entry.table, id: entry.id, seq: result.seq });
        if (settled) await db.outbox.delete(k);
        for (const c of result.conflicts ?? []) conflicts.push({ table: entry.table, id: entry.id, ...c });
      }
    }
  });
  return conflicts;
}

/**
 * Two devices rewrote the same text. The newer one is kept as the text; the other is saved as a
 * named version next to it, so nothing either device wrote is lost.
 */
async function keepConflictCopies(conflicts: { table: string; id: string; theirs: unknown; field: string }[]): Promise<void> {
  for (const c of conflicts) {
    if (c.table !== 'submitItems' || c.field !== 'content' || typeof c.theirs !== 'string' || !c.theirs.trim()) continue;
    const item = await db.submitItems.get(c.id);
    if (!item || item.content === c.theirs) continue;
    await db.versions.add({
      id: uid(),
      itemId: item.id,
      applicationId: item.applicationId,
      name: 'From your other device',
      content: c.theirs,
      note: 'This text was changed on two devices at the same time. The other device’s version is kept here; restore it if it is the one you want.',
      locked: false,
      createdAt: nowIso(),
    });
  }
}

/** Uploads everything in the outbox. Returns how many entries could not be sent (too large, storage full). */
async function pushAll(deviceId: string): Promise<number> {
  for (;;) {
    const { changes, sent, waiting } = await collectBatch();
    if (changes.length === 0) break;
    const res = await api<PushResponse>('POST', '/v1/sync/push', { body: { deviceId, changes } });
    await keepConflictCopies(await applyPushResults(sent, res.results));
    if (waiting === 0 && changes.length < PUSH_BATCH) break;
  }
  return db.outbox.filter((e) => Boolean((e as Pending).error)).count();
}

// ---------------------------------------------------------------------------------------------
// Download
// ---------------------------------------------------------------------------------------------

const position = async (): Promise<SyncPosition> => (await getLocal<SyncPosition>('sync')) ?? { cursor: 0, epoch: '' };

async function applyPull(changes: PullChange[], next: SyncPosition, seen?: Map<string, Set<string>>): Promise<void> {
  await db.transaction('rw', bookkeeping(), async (tx) => {
    markAsRemote(tx);
    for (const change of changes) {
      if (!tables.includes(change.collection)) continue;
      if (!change.deleted) seen?.get(change.collection)?.add(change.id);
      const known = (await db.seqs.get(key(change.collection, change.id)))?.seq ?? 0;
      // Our own upload coming back, or something already applied.
      if (change.seq <= known) continue;
      if (change.deleted || !change.data) await applyServerDelete(change.collection, change.id);
      else await applyServerRecord(change.collection, change.id, change.data, change.seq, false);
    }
    // The position moves in the same transaction as the data it stands for.
    await setLocal('sync', next);
  });
}

/** Queues every local record for upload as "create if the server has none". Local edits already queued are kept. */
export async function queueEverything(): Promise<void> {
  await db.transaction('rw', bookkeeping(), async () => {
    await db.seqs.clear();
    const pending = new Set((await db.outbox.toArray()).map((e) => `${e.table}\n${e.id}`));
    const at = Date.now();
    for (const table of tables) {
      const ids = (await db.table(table).toCollection().primaryKeys()) as string[];
      const fresh = ids.filter((id) => !pending.has(`${table}\n${id}`));
      await db.outbox.bulkPut(fresh.map((id) => ({ table, id, op: 'put' as const, fields: [], rev: 1, at })));
    }
  });
}

/**
 * After a very long time offline the change feed alone is not enough (the server has forgotten
 * old deletions). Compare against a complete copy: whatever the server no longer has, and this
 * device has not changed, was deleted elsewhere.
 */
async function reconcile(epoch: string, signal: AbortSignal): Promise<void> {
  const seen = new Map(tables.map((t) => [t as string, new Set<string>()]));
  let cursor = 0;
  for (let more = true; more; ) {
    const page = await api<PullResponse>('GET', `/v1/sync/pull?since=${cursor}&limit=${LIMITS.pullPage}`, { signal });
    await applyPull(page.changes, { cursor: page.next, epoch }, seen);
    cursor = page.next;
    more = page.more;
  }
  await db.transaction('rw', bookkeeping(), async (tx) => {
    markAsRemote(tx);
    for (const table of tables) {
      const ids = (await db.table(table).toCollection().primaryKeys()) as string[];
      for (const id of ids) {
        if (seen.get(table)!.has(id) || (await db.outbox.get(key(table, id)))) continue;
        await db.table(table).delete(id);
        await db.seqs.delete(key(table, id));
      }
    }
  });
}

/** Fetches changes once. With `wait`, the request stays open until something changes. Returns true if more is waiting. */
async function pullOnce(waitSeconds: number, signal: AbortSignal): Promise<boolean> {
  const at = await position();
  const res = await api<PullResponse>('GET', `/v1/sync/pull?since=${at.cursor}&limit=${LIMITS.pullPage}&wait=${waitSeconds}`, { signal });
  if ((at.epoch && res.epoch !== at.epoch) || res.head < at.cursor) {
    // The server's copy was replaced (restored from a backup): give it back what this device holds.
    await queueEverything();
    await setLocal('sync', { cursor: 0, epoch: res.epoch });
    wakeUpload();
    return true;
  }
  if (res.reset) {
    await reconcile(res.epoch, signal);
    return false;
  }
  await applyPull(res.changes, { cursor: res.next, epoch: res.epoch });
  return res.more;
}

/** Downloads files of records that arrived from another device. */
async function fetchMissingFiles(signal: AbortSignal): Promise<void> {
  for (const table of BLOB_COLLECTIONS) {
    const missing = (await db.table(table).filter((r: LocalRecord) => !r.blob && Boolean(r[BLOB_REF_FIELD])).toArray()) as LocalRecord[];
    for (const record of missing) {
      if (signal.aborted) return;
      const id = idOf(table, record);
      const info = record[BLOB_REF_FIELD] as { type?: string };
      try {
        const blob = await downloadFile(table, id, info.type ?? '');
        await db.transaction('rw', bookkeeping(), async (tx) => {
          markAsRemote(tx);
          await db.table(table).update(id, { blob });
        });
      } catch (e) {
        // Not there yet (still uploading on the other device): try again on the next round.
        if (!(e instanceof ApiError && e.status === 404)) throw e;
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The loops
// ---------------------------------------------------------------------------------------------

let stop: AbortController | undefined;

/** A sleep that can be cut short. A wake-up that arrives while the loop is busy is remembered. */
function waker() {
  let requested = false;
  let cut: (() => void) | undefined;
  return {
    wake() {
      requested = true;
      cut?.();
    },
    /** Call before starting a round of work. */
    reset() {
      requested = false;
    },
    sleep(ms: number, signal: AbortSignal): Promise<void> {
      if (requested || signal.aborted) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer);
          signal.removeEventListener('abort', done);
          cut = undefined;
          resolve();
        };
        const timer = setTimeout(done, ms);
        signal.addEventListener('abort', done);
        cut = done;
      });
    },
  };
}

let uploads = waker();
let downloads = waker();
const wakeUpload = () => uploads.wake();

function describe(e: unknown): Partial<SyncStatus> {
  if (e instanceof OfflineError || e instanceof NoServerError) return { phase: 'offline', error: e.message };
  if (e instanceof ApiError && e.code === 'rate_limited') return { phase: 'error', error: 'The server is busy. Trying again shortly.' };
  return { phase: 'error', error: e instanceof Error ? e.message : String(e) };
}

async function run(signal: AbortSignal): Promise<void> {
  let deviceId = await getLocal<string>('deviceId');
  if (!deviceId) await setLocal('deviceId', (deviceId = uid()));
  uploads = waker();
  downloads = waker();
  let uploaded = false;
  let downloaded = false;
  let stuck = 0;
  const settle = () => {
    if (!uploaded || !downloaded) return;
    if (stuck > 0) setStatus({ phase: 'error', error: `${stuck} item${stuck === 1 ? '' : 's'} could not be uploaded (too large, or your storage is full).` });
    else setStatus({ phase: 'idle', lastSyncedAt: Date.now(), error: undefined });
  };

  const upload = async () => {
    let failures = 0;
    while (!signal.aborted) {
      uploads.reset();
      try {
        if ((await db.outbox.count()) > stuck) {
          uploaded = false;
          setStatus({ phase: 'syncing' });
        }
        stuck = await pushAll(deviceId!);
        uploaded = true;
        failures = 0;
        settle();
        await uploads.sleep(60_000, signal);
      } catch (e) {
        if (signal.aborted || (e instanceof ApiError && e.status === 401)) return;
        setStatus(describe(e));
        await uploads.sleep(Math.min(60_000, 2000 * 2 ** failures++), signal);
      }
    }
  };

  const download = async () => {
    let failures = 0;
    let caughtUp = false;
    while (!signal.aborted) {
      downloads.reset();
      try {
        const more = await pullOnce(caughtUp ? waitSeconds : 0, signal);
        caughtUp = !more;
        if (caughtUp) {
          await fetchMissingFiles(signal);
          downloaded = true;
          settle();
        }
        failures = 0;
      } catch (e) {
        if (signal.aborted || (e instanceof ApiError && e.status === 401)) return;
        caughtUp = false;
        setStatus(describe(e));
        await downloads.sleep(Math.min(60_000, 2000 * 2 ** failures++), signal);
      }
    }
  };

  // Any local change wakes the uploader shortly after (a burst of typing becomes one request).
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watcher = liveQuery(() => db.outbox.count()).subscribe({
    next: (n) => {
      if (n <= stuck) return;
      clearTimeout(timer);
      timer = setTimeout(() => uploads.wake(), 400);
    },
    error: () => {},
  });
  const nudge = () => {
    uploads.wake();
    downloads.wake();
  };
  const onVisible = () => {
    if (globalThis.document?.visibilityState === 'visible') nudge();
  };
  globalThis.addEventListener?.('online', nudge);
  globalThis.document?.addEventListener('visibilitychange', onVisible);
  try {
    await Promise.all([upload(), download()]);
  } finally {
    clearTimeout(timer);
    watcher.unsubscribe();
    globalThis.removeEventListener?.('online', nudge);
    globalThis.document?.removeEventListener('visibilitychange', onVisible);
  }
}

/** Starts syncing. With several tabs open, one of them does the work; the others share its database. */
export function startSync(): void {
  if (stop) return;
  const controller = (stop = new AbortController());
  setStatus({ phase: 'syncing', error: undefined });
  const locks = lockName ? globalThis.navigator?.locks : undefined;
  const work = () => run(controller.signal);
  const started = locks ? locks.request(lockName!, { signal: controller.signal }, work) : work();
  void Promise.resolve(started).catch((e) => {
    if (!controller.signal.aborted) setStatus(describe(e));
  });
}

export function stopSync(): void {
  stop?.abort();
  stop = undefined;
  setStatus({ phase: 'off', error: undefined });
}

/** Uploads what is pending right now and reports whether everything went up. Used before signing out. */
export async function flushNow(): Promise<boolean> {
  const deviceId = (await getLocal<string>('deviceId')) ?? uid();
  try {
    await pushAll(deviceId);
  } catch {
    // Offline or signed out elsewhere: the caller decides what to do with what is left.
  }
  return (await db.outbox.count()) === 0;
}

/** Asks both loops to run now (the "Sync now" button). */
export function syncNow(): void {
  uploads.wake();
  downloads.wake();
}

/** Forgets everything about the server side of sync; the data itself stays. */
export async function resetSyncState(): Promise<void> {
  await db.transaction('rw', db.outbox, db.seqs, db.local, async () => {
    await db.outbox.clear();
    await db.seqs.clear();
    await db.local.delete('sync');
  });
}
