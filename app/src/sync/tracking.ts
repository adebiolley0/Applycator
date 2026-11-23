import Dexie, { type DBCore, type DBCoreTable, type DBCoreTransaction, type Middleware } from 'dexie';
import { SYNC_COLLECTIONS } from '../../../shared/protocol';

/**
 * One pending upload per changed record. Written by the middleware below in the same
 * transaction as the change itself, so an edit and its "needs uploading" note can never
 * get separated (a crash loses both or neither).
 */
export interface OutboxEntry {
  table: string;
  id: string;
  op: 'put' | 'delete';
  /** Fields changed since the last upload. null = the whole record. [] = only create it if the server has none. */
  fields: string[] | null;
  /** Goes up with every further local change, so an upload can tell if the record moved on meanwhile. */
  rev: number;
  at: number;
}

/** The server version of a record that this device last saw. Present only for records the server has. */
export interface SeqEntry {
  table: string;
  id: string;
  seq: number;
}

const TRACKED = new Set<string>(SYNC_COLLECTIONS);
/** Files are uploaded separately; the Blob itself is never part of the synced record. */
const LOCAL_ONLY_FIELDS = new Set(['blob']);
const BOOKKEEPING = ['outbox', 'seqs'];

const remoteTransactions = new WeakSet<object>();

/** Call inside a transaction that stores data received from the server: its writes are not queued for upload. */
export function markAsRemote(transaction: { idbtrans: unknown }): void {
  remoteTransactions.add(transaction.idbtrans as object);
}

const equal = (a: unknown, b: unknown) =>
  a === b || (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b));

/** Top-level fields that differ between two versions of a record. */
export function changedFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!LOCAL_ONLY_FIELDS.has(key) && !equal(before[key], after[key])) out.push(key);
  }
  return out;
}

function track(name: string, table: DBCoreTable, core: DBCore): DBCoreTable {
  const outbox = core.table('outbox');
  const seqs = core.table('seqs');
  const keyOf = table.schema.primaryKey.extractKey!;

  /** Updates the outbox for the records a write touched. `after[i]` is undefined for deletions. */
  function record(trans: DBCoreTransaction, ids: string[], before: unknown[], after: unknown[]) {
    if (ids.length === 0) return Dexie.Promise.resolve();
    const keys = ids.map((id) => [name, id]);
    return outbox.getMany({ trans, keys }).then((entries: (OutboxEntry | undefined)[]) =>
      seqs.getMany({ trans, keys }).then((known: (SeqEntry | undefined)[]) => {
        const puts: OutboxEntry[] = [];
        const removals: unknown[] = [];
        const at = Date.now();
        ids.forEach((id, i) => {
          const entry = entries[i];
          const old = before[i] as Record<string, unknown> | undefined;
          const next = after[i] as Record<string, unknown> | undefined;
          const rev = (entry?.rev ?? 0) + 1;

          if (next === undefined) {
            // Deleted. If the server never had the record there is nothing to tell it.
            if (known[i]) puts.push({ table: name, id, op: 'delete', fields: null, rev, at });
            else if (entry) removals.push(keys[i]);
            return;
          }
          if (!old || entry?.op === 'delete') {
            // A new record, or one re-created after a delete that was not uploaded yet: send all of it.
            puts.push({ table: name, id, op: 'put', fields: null, rev, at });
            return;
          }
          const fields = changedFields(old, next);
          if (fields.length === 0) return;
          const all = !entry ? fields : entry.fields === null ? null : [...new Set([...entry.fields, ...fields])];
          puts.push({ table: name, id, op: 'put', fields: all, rev, at });
        });
        const write = puts.length ? outbox.mutate({ trans, type: 'put', values: puts }) : Dexie.Promise.resolve();
        return write.then(() => (removals.length ? outbox.mutate({ trans, type: 'delete', keys: removals }) : undefined));
      }),
    );
  }

  return {
    ...table,
    mutate(req) {
      const trans = req.trans;
      if (remoteTransactions.has(trans)) return table.mutate(req);

      if (req.type === 'deleteRange') {
        return table
          .query({ trans, values: false, query: { index: table.schema.primaryKey, range: req.range } })
          .then(({ result }) => table.mutate(req).then((res) => record(trans, result as string[], [], []).then(() => res)));
      }
      if (req.type === 'delete') {
        return table.mutate(req).then((res) => record(trans, req.keys as string[], [], []).then(() => res));
      }
      const ids = req.values.map((value, i) => (req.keys?.[i] ?? keyOf(value)) as string);
      return table.getMany({ trans, keys: ids, cache: 'immutable' }).then((before) =>
        table.mutate(req).then((res) => {
          // An item can fail on its own (adding a key that exists); the others still went through.
          const ok = ids.map((_, i) => !res.failures[i]);
          return record(
            trans,
            ids.filter((_, i) => ok[i]),
            before.filter((_, i) => ok[i]),
            req.values.filter((_, i) => ok[i]),
          ).then(() => res);
        }),
      );
    },
  };
}

/**
 * Database middleware: every change to a synced table also updates the outbox, whichever
 * part of the app made it. Screens keep using the tables directly and never think about sync.
 */
export const changeTracking: Middleware<DBCore> = {
  stack: 'dbcore',
  name: 'applycator-change-tracking',
  create(core) {
    const tables = new Map<string, DBCoreTable>();
    return {
      ...core,
      transaction(stores, mode, options) {
        // The outbox must be writable in every transaction that can change a synced table.
        if (mode === 'readwrite' && stores.some((s) => TRACKED.has(s))) {
          const missing = BOOKKEEPING.filter((s) => !stores.includes(s));
          if (missing.length) stores = [...stores, ...missing];
        }
        return core.transaction(stores, mode, options);
      },
      table(name) {
        const table = core.table(name);
        if (!TRACKED.has(name)) return table;
        let tracked = tables.get(name);
        if (!tracked) tables.set(name, (tracked = track(name, table, core)));
        return tracked;
      },
    };
  },
};
