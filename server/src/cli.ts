/**
 * Operator command line. Runs on the machine that holds the database; there is deliberately
 * no admin API or admin login to attack. Everything done here is written to the audit log.
 *
 *   npm run admin -- users
 *   npm run admin -- user <email>
 *   npm run admin -- verify <email>          (confirm an address without the emailed code)
 *   npm run admin -- disable <email> | enable <email>
 *   npm run admin -- signout <email>         (end every session of that account)
 *   npm run admin -- delete <email> --yes
 *   npm run admin -- audit [count]
 *   npm run admin -- maintenance
 *   npm run admin -- backup <file>
 *   npm run admin -- new-epoch               (after restoring a backup: makes devices re-upload what they hold)
 *   npm run admin -- rekey                   (after adding a new first key to DATA_ENCRYPTION_KEYS: re-encrypts everything with it)
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { backup, DatabaseSync } from 'node:sqlite';
import { blobPath } from './blobs.ts';
import { loadConfig } from './config.ts';
import { createContext } from './context.ts';
import { deleteAccount } from './account/routes.ts';
import { revokeAllSessions } from './auth/sessions.ts';
import { findUserByEmail } from './auth/users.ts';
import { randomToken } from './crypto.ts';
import { runMaintenance } from './jobs.ts';
import { DevMailer } from './mail.ts';

const [command, ...args] = process.argv.slice(2);
const config = loadConfig();
// The command line never sends email.
const ctx = createContext(config, { mailer: new DevMailer() });
const { db } = ctx;

const date = (ms: number | null) => (ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) : '-');
const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const userFor = (email: string | undefined) => {
  if (!email) fail('Give an email address.');
  return findUserByEmail(ctx, email!) ?? fail(`No account for ${email}.`);
};

switch (command) {
  case 'users': {
    const rows = db.all<{ email: string; status: string; email_verified_at: number | null; created_at: number; last_login_at: number | null; storage_bytes: number; records: number; sessions: number }>(
      `SELECT u.email, u.status, u.email_verified_at, u.created_at, u.last_login_at, u.storage_bytes,
         (SELECT COUNT(*) FROM records r WHERE r.user_id = u.id AND r.deleted = 0) AS records,
         (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.revoked_at IS NULL) AS sessions
       FROM users u ORDER BY u.created_at`,
    );
    console.table(
      rows.map((r) => ({
        email: r.email,
        status: r.status,
        confirmed: r.email_verified_at ? 'yes' : 'no',
        created: date(r.created_at),
        'last sign-in': date(r.last_login_at),
        records: r.records,
        'files (MB)': (r.storage_bytes / 1024 / 1024).toFixed(1),
        devices: r.sessions,
      })),
    );
    break;
  }
  case 'user': {
    const user = userFor(args[0]);
    const identities = db.all<{ provider: string; email: string | null }>('SELECT provider, email FROM identities WHERE user_id = ?', user.id);
    console.log({
      id: user.id,
      email: user.email,
      name: user.name,
      status: user.status,
      confirmed: date(user.email_verified_at),
      password: user.password_hash ? `set (changed ${date(user.password_changed_at)})` : 'none',
      signInWith: identities.map((i) => `${i.provider} (${i.email ?? '?'})`),
      terms: user.terms_version ? `${user.terms_version}, accepted ${date(user.terms_accepted_at)}` : 'not accepted',
      created: date(user.created_at),
      lastSignIn: date(user.last_login_at),
    });
    break;
  }
  case 'verify': {
    const user = userFor(args[0]);
    db.run('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?', ctx.now(), ctx.now(), user.id);
    ctx.audit({ event: 'admin_verified', userId: user.id, actor: 'operator' });
    console.log(`${user.email} is confirmed.`);
    break;
  }
  case 'disable':
  case 'enable': {
    const user = userFor(args[0]);
    db.run('UPDATE users SET status = ?, updated_at = ? WHERE id = ?', command === 'disable' ? 'disabled' : 'active', ctx.now(), user.id);
    if (command === 'disable') revokeAllSessions(ctx, user.id, 'disabled_by_operator');
    ctx.audit({ event: command === 'disable' ? 'admin_disabled' : 'admin_enabled', userId: user.id, actor: 'operator' });
    console.log(`${user.email} is now ${command}d.`);
    break;
  }
  case 'signout': {
    const user = userFor(args[0]);
    const n = revokeAllSessions(ctx, user.id, 'revoked_by_operator');
    ctx.audit({ event: 'admin_sessions_revoked', userId: user.id, actor: 'operator', detail: { count: n } });
    console.log(`Signed out ${n} device${n === 1 ? '' : 's'} of ${user.email}.`);
    break;
  }
  case 'delete': {
    const user = userFor(args[0]);
    if (!args.includes('--yes')) fail(`This erases ${user.email} and all their data for good. Repeat the command with --yes to confirm.`);
    deleteAccount(ctx, user, { actor: 'operator', reason: 'deleted by operator' });
    console.log(`${user.email} was deleted.`);
    break;
  }
  case 'audit': {
    const rows = db.all<{ at: number; actor: string; event: string; email: string | null; ip: string | null; detail: string | null }>(
      'SELECT a.at, a.actor, a.event, u.email, a.ip, a.detail FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT ?',
      Math.min(Number(args[0]) || 40, 1000),
    );
    console.table(rows.reverse().map((r) => ({ when: date(r.at), who: r.actor, event: r.event, account: r.email ?? '-', ip: r.ip ?? '-', detail: r.detail ?? '' })));
    break;
  }
  case 'maintenance':
    console.log(runMaintenance(ctx));
    break;
  case 'backup': {
    if (!args[0]) fail('Give a file name for the backup.');
    if (config.databaseFile === ':memory:') fail('There is no database file to back up.');
    // A consistent copy, safe to take while the server is running. Files under data/blobs are copied separately.
    const source = new DatabaseSync(config.databaseFile, { readOnly: true });
    const pages = await backup(source, args[0]);
    source.close();
    console.log(`Database copied to ${args[0]} (${pages} pages). Also copy ${config.dataDir}/blobs and keep the secrets from your environment: without them the backup cannot be read.`);
    break;
  }
  case 'new-epoch': {
    const n = db.run('UPDATE users SET sync_epoch = ?', randomToken(9)).changes;
    console.log(`Done for ${n} account${n === 1 ? '' : 's'}. Devices will upload anything the server is missing the next time they sync.`);
    break;
  }
  case 'rekey': {
    // Records and files written with an older key are rewritten with the current one, so the old key can be retired.
    let records = 0;
    for (const r of db.all<{ user_id: string; collection: string; id: string; body: Uint8Array }>('SELECT user_id, collection, id, body FROM records WHERE body IS NOT NULL')) {
      if (!ctx.box.needsRekey(r.body)) continue;
      const context = `record|${r.user_id}|${r.collection}|${r.id}`;
      db.run('UPDATE records SET body = ? WHERE user_id = ? AND collection = ? AND id = ?', ctx.box.seal(ctx.box.open(r.body, context), context), r.user_id, r.collection, r.id);
      records++;
    }
    let files = 0;
    for (const b of db.all<{ user_id: string; collection: string; id: string }>('SELECT user_id, collection, id FROM blobs')) {
      const file = blobPath(ctx, b.user_id, b.collection, b.id);
      const sealed = readFileSync(file);
      if (!ctx.box.needsRekey(sealed)) continue;
      const context = `blob|${b.user_id}|${b.collection}|${b.id}`;
      writeFileSync(`${file}.tmp`, ctx.box.seal(ctx.box.open(sealed, context), context), { mode: 0o600 });
      renameSync(`${file}.tmp`, file);
      files++;
    }
    console.log(`Re-encrypted ${records} record${records === 1 ? '' : 's'} and ${files} file${files === 1 ? '' : 's'} with key "${config.dataKeys[0].id}". Once this reports 0 and 0, older keys can be removed from DATA_ENCRYPTION_KEYS.`);
    break;
  }
  default:
    console.log('Commands: users | user <email> | verify <email> | disable <email> | enable <email> | signout <email> | delete <email> --yes | audit [count] | maintenance | backup <file> | new-epoch | rekey');
    process.exitCode = command ? 1 : 0;
}
db.close();
