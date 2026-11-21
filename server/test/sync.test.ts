import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import type { PullResponse, PushChange, PushResponse } from '../../shared/protocol.ts';
import { blobPath } from '../src/blobs.ts';
import { runMaintenance } from '../src/jobs.ts';
import { Client, signIn, signUp, startServer, type TestServer } from './helpers.ts';

const DAY = 86_400_000;

const push = (c: Client, changes: PushChange[], deviceId = 'device-1-abcdefgh') => c.post<PushResponse>('/v1/sync/push', { deviceId, changes });
const pull = (c: Client, since = 0, extra = '') => c.get<PullResponse>(`/v1/sync/pull?since=${since}${extra}`);
const put = (collection: PushChange['collection'], id: string, data: Record<string, unknown>, base = 0, fields: string[] | null = null): PushChange => ({
  op: 'put',
  collection,
  id,
  base,
  fields,
  data: { id, ...data },
});

describe('sync', () => {
  let s: TestServer;
  let phone: Client;
  let laptop: Client;
  before(async () => {
    s = await startServer();
    phone = await signUp(s, 'sync@example.com');
    laptop = await signIn(s, 'sync@example.com', 2);
  });
  after(() => s.close());

  test('a record pushed from one device arrives on the other', async () => {
    const res = await push(phone, [put('notes', 'n1', { applicationId: 'a1', text: 'Call back on Monday' })]);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.results, [{ collection: 'notes', id: 'n1', status: 'ok', seq: 1 }]);
    assert.equal(res.body.head, 1);

    const got = await pull(laptop);
    assert.equal(got.status, 200);
    assert.deepEqual(got.body.changes, [{ collection: 'notes', id: 'n1', seq: 1, deleted: false, data: { id: 'n1', applicationId: 'a1', text: 'Call back on Monday' } }]);
    assert.equal(got.body.next, 1);
    assert.equal(got.body.more, false);

    const again = await pull(laptop, got.body.next);
    assert.deepEqual(again.body.changes, []);
    assert.equal(again.body.next, 1);
  });

  test('names that mean something to JavaScript itself are refused as field names', async () => {
    for (const name of ['__proto__', 'constructor', 'prototype']) {
      const res = await push(phone, [put('notes', 'n-reserved', { applicationId: 'a1', text: 'x' }, 0, [name])]);
      assert.equal(res.status, 400, name);
    }
    // The same inside the record itself. (Sent as text: in JavaScript source such a key would not be an ordinary one.)
    const raw = `{"deviceId":"device-1-abcdefgh","changes":[{"op":"put","collection":"notes","id":"n-reserved","base":0,"fields":null,"data":{"id":"n-reserved","text":"x","__proto__":{"polluted":true}}}]}`;
    const res = await s.app.inject({ method: 'POST', url: '/v1/sync/push', headers: { authorization: `Bearer ${phone.token}`, 'content-type': 'application/json' }, payload: raw });
    assert.equal(res.statusCode, 400);
    assert.equal((await pull(phone)).body.changes.some((c) => c.id === 'n-reserved'), false, 'nothing was stored');
    assert.equal(({} as Record<string, unknown>).polluted, undefined, 'nothing leaked into every object');
  });

  test('an update from the device that has the latest version replaces the record', async () => {
    const res = await push(laptop, [put('notes', 'n1', { applicationId: 'a1', text: 'Call back on Tuesday' }, 1, ['text'])]);
    assert.deepEqual(res.body.results, [{ collection: 'notes', id: 'n1', status: 'ok', seq: 2 }]);
    const got = await pull(phone, 1);
    assert.equal(got.body.changes[0].data!.text, 'Call back on Tuesday');

    // Sending the same content again changes nothing and does not wake other devices.
    const same = await push(laptop, [put('notes', 'n1', { applicationId: 'a1', text: 'Call back on Tuesday' }, 2, ['text'])]);
    assert.deepEqual(same.body.results, [{ collection: 'notes', id: 'n1', status: 'ok', seq: 2 }]);
    assert.equal(same.body.head, 2);
  });

  test('edits to different fields on two devices are both kept', async () => {
    const created = await push(phone, [put('applications', 'app1', { title: 'Engineer', status: 'saved', location: '', nextAction: '' })]);
    const seq = created.body.results[0].seq;
    // Both devices have version `seq`. The phone changes the status, the laptop (offline meanwhile) the location.
    const a = await push(phone, [put('applications', 'app1', { title: 'Engineer', status: 'applied', location: '', nextAction: '' }, seq, ['status'])]);
    assert.equal(a.body.results[0].status, 'ok');
    const b = await push(laptop, [put('applications', 'app1', { title: 'Engineer', status: 'saved', location: 'Berlin', nextAction: '' }, seq, ['location'])]);
    assert.equal(b.body.results[0].status, 'merged');
    assert.deepEqual(b.body.results[0].data, { id: 'app1', title: 'Engineer', status: 'applied', location: 'Berlin', nextAction: '' });
    assert.equal(b.body.results[0].conflicts, undefined);

    const got = await pull(phone, a.body.results[0].seq);
    assert.deepEqual(got.body.changes[0].data, { id: 'app1', title: 'Engineer', status: 'applied', location: 'Berlin', nextAction: '' });
  });

  test('when both devices change the same field, the later one wins and learns what it replaced', async () => {
    const created = await push(phone, [put('submitItems', 'item1', { label: 'Cover letter', content: 'Draft zero' })]);
    const seq = created.body.results[0].seq;
    await push(phone, [put('submitItems', 'item1', { label: 'Cover letter', content: 'Written on the phone' }, seq, ['content'])]);
    const late = await push(laptop, [put('submitItems', 'item1', { label: 'Cover letter', content: 'Written on the laptop' }, seq, ['content'])]);
    const result = late.body.results[0];
    assert.equal(result.status, 'merged');
    assert.equal(result.data!.content, 'Written on the laptop');
    assert.deepEqual(result.conflicts, [{ field: 'content', theirs: 'Written on the phone' }]);
  });

  test('a field removed on one device is removed everywhere', async () => {
    const created = await push(phone, [put('applications', 'app2', { title: 'Analyst', deadline: '2027-01-01' })]);
    const seq = created.body.results[0].seq;
    await push(laptop, [put('applications', 'app2', { title: 'Senior analyst', deadline: '2027-01-01' }, seq, ['title'])]);
    const cleared = await push(phone, [put('applications', 'app2', { title: 'Analyst' }, seq, ['deadline'])]);
    assert.deepEqual(cleared.body.results[0].data, { id: 'app2', title: 'Senior analyst' });
  });

  test('deleting wins over an edit made elsewhere at the same time', async () => {
    const created = await push(phone, [put('tasks', 't1', { text: 'Ask for referral', done: false })]);
    const seq = created.body.results[0].seq;
    const removed = await push(phone, [{ op: 'delete', collection: 'tasks', id: 't1', base: seq }]);
    assert.equal(removed.body.results[0].status, 'ok');

    const stale = await push(laptop, [put('tasks', 't1', { text: 'Ask for referral', done: true }, seq, ['done'])]);
    assert.equal(stale.body.results[0].status, 'deleted');

    const got = await pull(laptop, seq);
    assert.deepEqual(got.body.changes.filter((c) => c.id === 't1'), [{ collection: 'tasks', id: 't1', seq: removed.body.results[0].seq, deleted: true }]);
    // Deleting something the server never saw, or deleting twice, is fine.
    const noop = await push(laptop, [
      { op: 'delete', collection: 'tasks', id: 'never-existed', base: 0 },
      { op: 'delete', collection: 'tasks', id: 't1', base: seq },
    ]);
    assert.deepEqual(noop.body.results.map((r) => r.status), ['ok', 'ok']);
  });

  test('"create if missing" never overwrites what the account already has', async () => {
    await push(phone, [put('settings', 'profile', { key: 'profile', value: { name: 'Sam Example' } })]);
    // A second device joins with its own (empty) copy of the same record.
    const seed = await push(laptop, [put('settings', 'profile', { key: 'profile', value: { name: '' } }, 0, [])]);
    assert.equal(seed.body.results[0].status, 'merged');
    assert.deepEqual(seed.body.results[0].data, { id: 'profile', key: 'profile', value: { name: 'Sam Example' } });
    // ...while a record the account does not have yet is created.
    const fresh = await push(laptop, [put('settings', 'reminders', { key: 'reminders', value: { ghostDays: 30 } }, 0, [])]);
    assert.equal(fresh.body.results[0].status, 'ok');
  });

  test('a first pull skips deleted records and pages through the rest', async () => {
    const all = await pull(laptop, 0, '&limit=3');
    assert.equal(all.body.changes.length, 3);
    assert.equal(all.body.more, true);
    assert.ok(all.body.changes.every((c) => !c.deleted));

    const live: string[] = all.body.changes.map((c) => c.id);
    const deleted: string[] = [];
    let cursor = all.body.next;
    for (let more = true; more; ) {
      const page = await pull(laptop, cursor, '&limit=3');
      // Later pages do carry deletions: a record from an earlier page may have been deleted since.
      for (const c of page.body.changes) (c.deleted ? deleted : live).push(c.id);
      cursor = page.body.next;
      more = page.body.more;
    }
    assert.deepEqual(live.sort(), ['app1', 'app2', 'item1', 'n1', 'profile', 'reminders']);
    assert.deepEqual(deleted, ['t1']);
    assert.equal(cursor, all.body.head);

    const everything = await pull(laptop, 0);
    assert.ok(everything.body.changes.every((c) => !c.deleted), 'a first pull in one page has no deletions at all');
  });

  test('a waiting device is told as soon as another one pushes', async () => {
    const head = (await pull(laptop)).body.head;
    const started = Date.now();
    const waiting = pull(laptop, head, '&wait=20');
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(s.ctx.hub.waiting, 1);
    await push(phone, [put('inbox', 'quick1', { text: 'Praise from the VP' })]);
    const got = await waiting;
    assert.ok(Date.now() - started < 5000, 'answered long before the 20 second limit');
    assert.equal(got.body.changes[0].id, 'quick1');
    assert.equal(s.ctx.hub.waiting, 0);
  });

  test('a wait with nothing new ends quietly', async () => {
    const head = (await pull(laptop)).body.head;
    const got = await pull(laptop, head, '&wait=0.2');
    assert.equal(got.status, 200);
    assert.deepEqual(got.body.changes, []);
  });

  test('records are encrypted where they are stored', async () => {
    await push(phone, [put('entries', 'secret1', { title: 'Salary expectation', body: 'MARKER-9f3a-do-not-leak' })]);
    const rows = s.ctx.db.all<{ body: Uint8Array | null }>('SELECT body FROM records');
    assert.ok(rows.length > 5);
    for (const r of rows) {
      const stored = Buffer.from(r.body ?? []).toString('latin1');
      assert.ok(!stored.includes('MARKER-9f3a'), 'plain text found in the database');
      assert.ok(!stored.includes('Salary'), 'plain text found in the database');
    }
  });

  test('other accounts cannot see or touch these records', async () => {
    const stranger = await signUp(s, 'stranger@example.com');
    assert.deepEqual((await pull(stranger)).body.changes, []);
    // Same collection and id, different account: a separate record.
    const res = await push(stranger, [put('notes', 'n1', { text: 'mine' })]);
    assert.deepEqual(res.body.results, [{ collection: 'notes', id: 'n1', status: 'ok', seq: 1 }]);
    const mine = (await pull(phone)).body.changes.find((c) => c.id === 'n1');
    assert.equal(mine!.data!.text, 'Call back on Tuesday');
    await push(stranger, [{ op: 'delete', collection: 'notes', id: 'n1', base: 1 }]);
    assert.ok((await pull(phone)).body.changes.some((c) => c.id === 'n1'));
  });

  test('bad input is refused', async () => {
    assert.equal((await new Client(s).get('/v1/sync/pull')).status, 401);
    assert.equal((await new Client(s).post('/v1/sync/push', { deviceId: 'device-1-abcdefgh', changes: [] })).status, 401);
    const unknown = await phone.post('/v1/sync/push', { deviceId: 'device-1-abcdefgh', changes: [{ op: 'put', collection: 'users', id: 'x', base: 0, fields: null, data: {} }] });
    assert.equal(unknown.status, 400);
    const badId = await phone.post('/v1/sync/push', { deviceId: 'device-1-abcdefgh', changes: [{ op: 'put', collection: 'notes', id: '../../etc/passwd', base: 0, fields: null, data: {} }] });
    assert.equal(badId.status, 400);
    assert.equal((await pull(phone, 0, '&limit=100000')).status, 400);
    assert.equal((await pull(phone, -1)).status, 400);
  });

  test('oversized records and accounts over their limit are turned away one record at a time', async () => {
    const big = await push(phone, [put('notes', 'huge', { text: 'x'.repeat(1_600_000) }), put('notes', 'small', { text: 'ok' })]);
    assert.equal(big.body.results[0].status, 'rejected');
    assert.equal(big.body.results[0].error, 'too_large');
    assert.equal(big.body.results[1].status, 'ok');

    const tiny = await startServer({ limits: { blobBytes: 1024, userStorageBytes: 4096, userRecords: 2, jsonBodyBytes: 1_000_000 } });
    const c = await signUp(tiny, 'full@example.com');
    const res = await push(c, [put('notes', 'a', {}), put('notes', 'b', {}), put('notes', 'c', {})]);
    assert.deepEqual(res.body.results.map((r) => r.status), ['ok', 'ok', 'rejected']);
    assert.equal(res.body.results[2].error, 'quota_exceeded');
    // Updating and deleting still work when full.
    assert.equal((await push(c, [put('notes', 'a', { text: 'edited' }, 1, ['text'])])).body.results[0].status, 'ok');
    await tiny.close();
  });

  test('a device that was away longer than deletions are remembered is told to compare in full', async () => {
    const t = await startServer();
    const c = await signUp(t, 'away@example.com');
    await push(c, [put('notes', 'keep', { text: 'stays' }), put('notes', 'gone', { text: 'goes' })]);
    const cursorBefore = (await pull(c)).body.next;
    await push(c, [{ op: 'delete', collection: 'notes', id: 'gone', base: 2 }]);

    t.advance(181 * DAY);
    const report = runMaintenance(t.ctx);
    assert.equal(report.tombstones, 1);

    // The session expired during the long absence; sign in again on the same device.
    const back = await signIn(t, 'away@example.com', 1);
    const stale = await pull(back, cursorBefore);
    assert.equal(stale.body.reset, true);
    assert.deepEqual(stale.body.changes, []);
    const full = await pull(back, 0);
    assert.equal(full.body.reset, false);
    assert.deepEqual(full.body.changes.map((x) => x.id), ['keep']);
    // A device that is up to date is not bothered.
    assert.equal((await pull(back, full.body.next)).body.reset, false);
    await t.close();
  });
});

describe('files', () => {
  let s: TestServer;
  let phone: Client;
  const pdf = Buffer.from('%PDF-1.7 pretend cv with MARKER-file-77 inside');
  const raw = { 'content-type': 'application/octet-stream' };
  before(async () => {
    s = await startServer();
    phone = await signUp(s, 'files@example.com');
  });
  after(() => s.close());

  test('a file goes up from one device and comes down on another, in both encodings', async () => {
    const up = await phone.put('/v1/blobs/documents/doc1', pdf, raw);
    assert.equal(up.status, 201);
    assert.equal(up.body.size, pdf.length);

    const laptop = await signIn(s, 'files@example.com', 2);
    assert.equal((await laptop.request('HEAD', '/v1/blobs/documents/doc1')).status, 200);
    assert.deepEqual((await laptop.get('/v1/blobs/documents/doc1?format=meta')).body.exists, true);
    assert.deepEqual((await laptop.get('/v1/blobs/documents/nothing-here?format=meta')).body, { exists: false });
    const down = await laptop.get('/v1/blobs/documents/doc1');
    assert.equal(down.status, 200);
    assert.deepEqual(down.raw, pdf);
    assert.equal(down.headers['content-type'], 'application/octet-stream');
    assert.equal(down.headers['x-content-type-options'], 'nosniff');
    assert.match(String(down.headers['content-disposition']), /attachment/);

    // The phone apps send and receive base64 inside JSON.
    assert.equal((await phone.put('/v1/blobs/resources/res1', { data: pdf.toString('base64') })).status, 201);
    const asJson = await laptop.get('/v1/blobs/resources/res1?format=base64');
    assert.deepEqual(Buffer.from(asJson.body.data, 'base64'), pdf);
  });

  test('files are encrypted on disk', async () => {
    const file = blobPath(s.ctx, s.ctx.db.get<{ id: string }>("SELECT id FROM users WHERE email = 'files@example.com'")!.id, 'documents', 'doc1');
    assert.ok(existsSync(file));
    const { readFileSync } = await import('node:fs');
    assert.ok(!readFileSync(file).toString('latin1').includes('MARKER-file-77'));
  });

  test('uploading the same file again is harmless; a different file under the same id is refused', async () => {
    assert.equal((await phone.put('/v1/blobs/documents/doc1', pdf, raw)).status, 204);
    const other = await phone.put('/v1/blobs/documents/doc1', Buffer.from('something else'), raw);
    assert.equal(other.status, 409);
  });

  test('size limit, storage limit and bad names', async () => {
    const tooBig = await phone.put('/v1/blobs/documents/big', Buffer.alloc(1024 * 1024 + 10, 1), raw);
    assert.equal(tooBig.status, 413);
    assert.equal((await phone.put('/v1/blobs/documents/empty', Buffer.alloc(0), raw)).status, 400);
    assert.equal((await phone.put('/v1/blobs/notes/doc9', pdf, raw)).status, 400, 'only documents and resources carry files');
    assert.equal((await phone.put('/v1/blobs/documents/..%2F..%2Fescape', pdf, raw)).status, 400);
    assert.equal((await phone.put('/v1/blobs/documents/a.b', pdf, raw)).status, 400);

    // Storage is limited per account (3 MB in tests).
    const chunk = Buffer.alloc(1024 * 1024 - 100, 2);
    assert.equal((await phone.put('/v1/blobs/documents/fill1', chunk, raw)).status, 201);
    assert.equal((await phone.put('/v1/blobs/documents/fill2', Buffer.concat([chunk, Buffer.from('b')]).subarray(1), raw)).status, 201);
    assert.equal((await phone.put('/v1/blobs/documents/fill3', Buffer.concat([chunk, Buffer.from('cc')]).subarray(2), raw)).status, 201);
    const full = await phone.put('/v1/blobs/documents/fill4', Buffer.concat([chunk, Buffer.from('ddd')]).subarray(3), raw);
    assert.equal(full.status, 413);
    assert.equal(full.body.error.code, 'quota_exceeded');
  });

  test('another account cannot fetch the file', async () => {
    const stranger = await signUp(s, 'nosy@example.com');
    assert.equal((await stranger.get('/v1/blobs/documents/doc1')).status, 404);
    assert.equal((await stranger.request('HEAD', '/v1/blobs/documents/doc1')).status, 404);
    assert.deepEqual((await stranger.get('/v1/blobs/documents/doc1?format=meta')).body, { exists: false });
    assert.equal((await new Client(s).get('/v1/blobs/documents/doc1')).status, 401);
  });

  test('deleting the record deletes its file and frees the space', async () => {
    const userId = s.ctx.db.get<{ id: string }>("SELECT id FROM users WHERE email = 'files@example.com'")!.id;
    const usedBefore = s.ctx.db.get<{ storage_bytes: number }>('SELECT storage_bytes FROM users WHERE id = ?', userId)!.storage_bytes;
    const created = await push(phone, [put('documents', 'doc1', { name: 'cv.pdf', _file: { size: pdf.length, type: 'application/pdf' } })]);
    await push(phone, [{ op: 'delete', collection: 'documents', id: 'doc1', base: created.body.results[0].seq }]);
    assert.equal((await phone.get('/v1/blobs/documents/doc1')).status, 404);
    assert.ok(!existsSync(blobPath(s.ctx, userId, 'documents', 'doc1')));
    const usedAfter = s.ctx.db.get<{ storage_bytes: number }>('SELECT storage_bytes FROM users WHERE id = ?', userId)!.storage_bytes;
    assert.equal(usedBefore - usedAfter, pdf.length);
  });

  test('an upload whose record never arrives is cleaned up after a day', async () => {
    await phone.put('/v1/blobs/resources/orphan', Buffer.from('abandoned'), raw);
    assert.equal(runMaintenance(s.ctx).orphanFiles, 0);
    s.advance(DAY + 1000);
    // res1 (from the first test) has no record either.
    assert.equal(runMaintenance(s.ctx).orphanFiles >= 1, true);
    const back = await signIn(s, 'files@example.com', 1);
    assert.equal((await back.get('/v1/blobs/resources/orphan')).status, 404);
  });
});
