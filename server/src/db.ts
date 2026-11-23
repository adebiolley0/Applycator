import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { chmodSync, mkdirSync } from 'node:fs';
import path from 'node:path';

type Params = SQLInputValue[];

/**
 * Thin wrapper over the SQLite database that ships with Node. Calls are synchronous and the
 * database has a single writer, so each write transaction sees a consistent state and
 * per-account change numbers are handed out in a strict order.
 */
export class Db {
  private raw: DatabaseSync;
  private depth = 0;
  private statements = new Map<string, ReturnType<DatabaseSync['prepare']>>();

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    this.raw = new DatabaseSync(file);
    // Only the account running the server may read the database file.
    if (file !== ':memory:') chmodSync(file, 0o600);
    this.raw.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    migrate(this);
  }

  private prepare(sql: string) {
    let s = this.statements.get(sql);
    if (!s) {
      s = this.raw.prepare(sql);
      this.statements.set(sql, s);
    }
    return s;
  }

  get<T = Record<string, unknown>>(sql: string, ...params: Params): T | undefined {
    return this.prepare(sql).get(...params) as T | undefined;
  }

  all<T = Record<string, unknown>>(sql: string, ...params: Params): T[] {
    return this.prepare(sql).all(...params) as T[];
  }

  run(sql: string, ...params: Params): { changes: number } {
    const r = this.prepare(sql).run(...params);
    return { changes: Number(r.changes) };
  }

  exec(sql: string): void {
    this.raw.exec(sql);
  }

  /** Runs `fn` in one write transaction. Nested calls join the outer transaction. */
  tx<T>(fn: () => T): T {
    if (this.depth > 0) return fn();
    this.raw.exec('BEGIN IMMEDIATE');
    this.depth++;
    try {
      const result = fn();
      // The database is synchronous; a promise here would commit before the work is done.
      if (result instanceof Promise) throw new Error('Db.tx() callbacks must be synchronous');
      this.raw.exec('COMMIT');
      return result;
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    } finally {
      this.depth--;
    }
  }

  close(): void {
    this.statements.clear();
    this.raw.close();
  }
}

/** Schema changes, applied in order and recorded so each runs once. Never edit a released entry. */
const MIGRATIONS: { id: string; sql: string }[] = [
  {
    id: '001-initial',
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        email_verified_at INTEGER,
        password_hash TEXT,
        password_changed_at INTEGER,
        name TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        terms_version TEXT,
        terms_accepted_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        last_login_at INTEGER,
        -- sync bookkeeping
        change_seq INTEGER NOT NULL DEFAULT 0,
        tombstone_floor INTEGER NOT NULL DEFAULT 0,
        sync_epoch TEXT NOT NULL,
        storage_bytes INTEGER NOT NULL DEFAULT 0
      ) STRICT;

      CREATE TABLE identities (
        provider TEXT NOT NULL,
        subject TEXT NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email TEXT,
        created_at INTEGER NOT NULL,
        last_login_at INTEGER,
        PRIMARY KEY (provider, subject)
      ) STRICT;
      CREATE UNIQUE INDEX identities_user_provider ON identities(user_id, provider);

      CREATE TABLE sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        nonce BLOB NOT NULL,
        refresh_counter INTEGER NOT NULL DEFAULT 1,
        rotated_at INTEGER NOT NULL,
        transport TEXT NOT NULL CHECK (transport IN ('cookie', 'body')),
        auth_method TEXT NOT NULL CHECK (auth_method IN ('password', 'google', 'email_code')),
        device_id TEXT NOT NULL DEFAULT '',
        device_name TEXT NOT NULL DEFAULT '',
        platform TEXT NOT NULL DEFAULT 'unknown',
        app_version TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '',
        ip TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        last_used_at INTEGER NOT NULL,
        idle_expires_at INTEGER NOT NULL,
        absolute_expires_at INTEGER NOT NULL,
        revoked_at INTEGER,
        revoke_reason TEXT
      ) STRICT;
      CREATE INDEX sessions_user ON sessions(user_id);

      CREATE TABLE email_codes (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password', 'change_email')),
        code_hash TEXT NOT NULL,
        new_email TEXT,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        used_at INTEGER
      ) STRICT;
      CREATE INDEX email_codes_user ON email_codes(user_id, purpose, created_at);

      -- Failed sign-ins per email address, whether or not an account exists for it.
      CREATE TABLE login_throttle (
        email_hash TEXT PRIMARY KEY,
        failures INTEGER NOT NULL DEFAULT 0,
        locked_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      ) STRICT;

      CREATE TABLE oauth_states (
        state_hash TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        mode TEXT NOT NULL CHECK (mode IN ('login', 'link')),
        user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
        nonce TEXT NOT NULL,
        code_verifier_sealed BLOB NOT NULL,
        app_challenge TEXT NOT NULL,
        return_to TEXT NOT NULL,
        browser_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      ) STRICT;

      -- A signed-in user asked to add Google sign-in; carried through the browser redirect.
      CREATE TABLE link_intents (
        intent_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      ) STRICT;

      CREATE TABLE login_tickets (
        ticket_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        app_challenge TEXT NOT NULL,
        auth_method TEXT NOT NULL,
        is_new_user INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      ) STRICT;

      -- One row per synced record, holding its latest state. "seq" is the account-wide change number.
      CREATE TABLE records (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0,
        body BLOB,
        bytes INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        updated_by TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (user_id, collection, id)
      ) STRICT, WITHOUT ROWID;
      CREATE UNIQUE INDEX records_feed ON records(user_id, seq);

      CREATE TABLE blobs (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        size INTEGER NOT NULL,
        sha256 TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, collection, id)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at INTEGER NOT NULL,
        user_id TEXT,
        session_id TEXT,
        actor TEXT NOT NULL DEFAULT 'user',
        event TEXT NOT NULL,
        ip TEXT,
        user_agent TEXT,
        detail TEXT
      ) STRICT;
      CREATE INDEX audit_user ON audit_log(user_id, at);
      CREATE INDEX audit_at ON audit_log(at);
    `,
  },
  {
    // The language emails and server messages are written in (shared/i18n/locales.ts).
    id: '002-user-locale',
    sql: `ALTER TABLE users ADD COLUMN locale TEXT NOT NULL DEFAULT 'en';`,
  },
];

function migrate(db: Db): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT');
  const done = new Set(db.all<{ id: string }>('SELECT id FROM schema_migrations').map((r) => r.id));
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    db.tx(() => {
      db.exec(m.sql);
      db.run('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)', m.id, Date.now());
    });
  }
}
