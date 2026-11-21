import { crc32, deflateRawSync } from 'node:zlib';
import type { Ctx } from './context.ts';
import { readBlob } from './blobs.ts';
import { EVENT_LABELS } from './audit.ts';
import { allRecords } from './sync/store.ts';
import { toAccountUser, type UserRow } from './auth/users.ts';

interface ZipEntry {
  name: string;
  data: Buffer;
}

/** DOS date/time fields used by the ZIP format. */
function dosTime(d: Date): { time: number; date: number } {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/**
 * Writes a ZIP archive piece by piece, so only one file is in memory at a time.
 * Plain ZIP (no ZIP64): fine for the per-account storage limit.
 */
export async function* zipStream(entries: Iterable<ZipEntry> | AsyncIterable<ZipEntry>): AsyncGenerator<Buffer> {
  const stamp = dosTime(new Date());
  const central: Buffer[] = [];
  let offset = 0;
  let count = 0;
  for await (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const deflated = deflateRawSync(entry.data);
    const useDeflate = deflated.length < entry.data.length;
    const body = useDeflate ? deflated : entry.data;
    const crc = crc32(entry.data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // names are UTF-8
    local.writeUInt16LE(useDeflate ? 8 : 0, 8);
    local.writeUInt16LE(stamp.time, 10);
    local.writeUInt16LE(stamp.date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);

    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt16LE(useDeflate ? 8 : 0, 10);
    dir.writeUInt16LE(stamp.time, 12);
    dir.writeUInt16LE(stamp.date, 14);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(body.length, 20);
    dir.writeUInt32LE(entry.data.length, 24);
    dir.writeUInt16LE(name.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, name);

    offset += local.length + name.length + body.length;
    count++;
    yield Buffer.concat([local, name, body]);
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  yield Buffer.concat([directory, end]);
}

const json = (value: unknown) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
const safeName = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 80) || 'file';

const README = `Applycator data export
======================

This archive holds everything the Applycator server stores for your account.

account.json     Your profile, sign-in methods, the terms you accepted and your signed-in devices.
activity.json    Security events for your account (sign-ins, password changes, ...).
data/*.json      Your records, one file per kind (applications, vault entries, drafts, ...).
files/           The documents and attachments you uploaded, as you uploaded them.

The JSON files are plain text and can be opened in any editor or imported elsewhere.
Not included: your password (the server only keeps a one-way hash) and AI provider API keys
(those never leave your devices).
`;

/** Everything held for one account, as archive entries. */
export function* exportEntries(ctx: Ctx, user: UserRow): Generator<ZipEntry> {
  const { db } = ctx;
  yield { name: 'README.txt', data: Buffer.from(README) };

  const sessions = db.all<{ device_name: string; platform: string; auth_method: string; created_at: number; last_used_at: number; ip: string; revoked_at: number | null }>(
    'SELECT device_name, platform, auth_method, created_at, last_used_at, ip, revoked_at FROM sessions WHERE user_id = ? ORDER BY created_at',
    user.id,
  );
  yield {
    name: 'account.json',
    data: json({
      exportedAt: new Date(ctx.now()).toISOString(),
      profile: toAccountUser(ctx, user),
      terms: { version: user.terms_version, acceptedAt: iso(user.terms_accepted_at) },
      lastSignInAt: iso(user.last_login_at),
      passwordChangedAt: iso(user.password_changed_at),
      storageBytes: user.storage_bytes,
      devices: sessions.map((s) => ({
        device: s.device_name,
        platform: s.platform,
        signedInWith: s.auth_method,
        signedInAt: iso(s.created_at),
        lastUsedAt: iso(s.last_used_at),
        ip: s.ip,
        signedOutAt: iso(s.revoked_at),
      })),
    }),
  };

  const events = db.all<{ at: number; event: string; ip: string | null; user_agent: string | null; detail: string | null }>(
    'SELECT at, event, ip, user_agent, detail FROM audit_log WHERE user_id = ? ORDER BY at',
    user.id,
  );
  yield {
    name: 'activity.json',
    data: json(events.map((e) => ({ at: iso(e.at), event: e.event, description: EVENT_LABELS[e.event] ?? e.event, ip: e.ip, device: e.user_agent, detail: e.detail ? JSON.parse(e.detail) : undefined }))),
  };

  const names = new Map<string, string>();
  for (const [collection, records] of allRecords(ctx, user.id)) {
    yield { name: `data/${collection}.json`, data: json(records) };
    for (const r of records) {
      const label = typeof r.name === 'string' ? r.name : typeof r.label === 'string' ? r.label : '';
      if (typeof r.id === 'string' && label) names.set(`${collection}/${r.id}`, label);
    }
  }

  const blobs = db.all<{ collection: string; id: string }>('SELECT collection, id FROM blobs WHERE user_id = ? ORDER BY collection, id', user.id);
  for (const b of blobs) {
    const data = readBlob(ctx, user.id, b.collection, b.id);
    if (!data) continue;
    const label = names.get(`${b.collection}/${b.id}`);
    yield { name: `files/${b.collection}/${b.id.slice(0, 8)}-${safeName(label ?? b.id)}`, data };
  }
}
