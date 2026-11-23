// @vitest-environment node
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AuthResponse } from '../../../shared/protocol';
import type { Application, VaultDocument } from '../core/types';

/**
 * Sync, end to end and in one process: the real app code for two "devices" (each with its own
 * local database) talking to the real server code. Needs the Node version the server needs.
 */
const { argon2 } = await import('node:crypto');
const canRunServer = typeof argon2 === 'function';

// The server is loaded at run time only, so the app's type-check does not pull in server code.
interface TestServer {
  app: { inject(options: Record<string, unknown>): PromiseLike<{ statusCode: number; headers: Record<string, unknown>; rawPayload: Buffer }> };
  ctx: { db: { run(sql: string, ...params: unknown[]): unknown } };
  close(): Promise<void>;
}
const SERVER_HELPERS = new URL('../../../server/test/helpers.ts', import.meta.url).href;
const SERVER_STORE = new URL('../../../server/src/sync/store.ts', import.meta.url).href;
let server: TestServer;
let codeFor: (server: TestServer, email: string) => string;
let allRecords: (ctx: TestServer['ctx'], userId: string) => Map<string, Record<string, unknown>[]>;

const PASSWORD = 'river-stone-lantern-42';
let counter = 0;

/** Sends the app's requests straight into the server, without a network. */
const viaServer =
  (online: { value: boolean }): typeof fetch =>
  async (input, init = {}) => {
    if (!online.value) throw new TypeError('Failed to fetch');
    const url = new URL(String(input));
    const body = init.body instanceof Blob ? Buffer.from(await init.body.arrayBuffer()) : (init.body as string | undefined);
    const request = server.app.inject({ method: (init.method ?? 'GET') as 'GET', url: url.pathname + url.search, headers: init.headers as Record<string, string>, payload: body });
    const aborted = new Promise<never>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))));
    const res = await Promise.race([request, aborted]);
    const headers = new Headers();
    for (const [k, v] of Object.entries(res.headers)) if (v !== undefined) headers.set(k, String(v));
    return new Response(res.statusCode === 204 || res.rawPayload.length === 0 ? null : new Uint8Array(res.rawPayload), { status: res.statusCode, headers });
  };

async function bootDevice() {
  vi.resetModules();
  (globalThis as { APPLYCATOR_DB_NAME?: string }).APPLYCATOR_DB_NAME = `device-${++counter}`;
  const online = { value: true };
  const api = await import('./api');
  const { db, getSettings, saveSettings, deleteApplication } = await import('../db');
  const session = await import('./session');
  const engine = await import('./engine');
  const account = await import('./account');
  api.configureApi({ fetch: viaServer(online), baseUrl: 'http://localhost:8787', tokenStore: api.memoryTokenStore() });
  // Each pretend device is its own "browser": no shared lock between them.
  engine.configureSync({ waitSeconds: 0.05, lockName: null });
  session.initSession();
  return {
    db,
    api,
    session,
    engine,
    account,
    getSettings,
    saveSettings,
    deleteApplication,
    online,
    async signUp(email: string) {
      await session.signUp({ email, password: PASSWORD, name: 'Test Person' });
      const auth = await session.verifyEmail(email, codeFor(server, email));
      await session.attach(auth);
      engine.startSync();
      return auth;
    },
    async signIn(email: string, onOther?: 'merge' | 'replace') {
      const auth = await session.signIn(email, PASSWORD);
      const result = await session.attach(auth, onOther);
      if (result.status === 'ok') engine.startSync();
      return { auth, result };
    },
    /** Waits until both directions are quiet. */
    async settled() {
      try {
        await until(async () => (await db.outbox.count()) === 0 && ((await db.local.get('syncStatus'))?.value as { phase: string } | undefined)?.phase === 'idle', 'device to finish syncing');
      } catch (e) {
        throw new Error(`${(e as Error).message}: status ${JSON.stringify((await db.local.get('syncStatus'))?.value)}, outbox ${JSON.stringify(await db.outbox.toArray())}`);
      }
    },
    stop: () => engine.stopSync(),
  };
}
type Device = Awaited<ReturnType<typeof bootDevice>>;

async function until(check: () => Promise<boolean> | boolean, what: string, ms = 4000): Promise<void> {
  const deadline = Date.now() + ms;
  for (;;) {
    if (await check()) return;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 15));
  }
}

const application = (id: string, patch: Partial<Application> = {}): Application => ({
  id,
  companyId: 'c1',
  title: 'Research Engineer',
  jobUrl: '',
  location: '',
  workModel: '',
  salary: '',
  source: '',
  priority: 2,
  excitement: 3,
  status: 'saved',
  appliedEmail: '',
  nextAction: '',
  followUpsSent: 0,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  ...patch,
});

const devices: Device[] = [];
const boot = async () => {
  const d = await bootDevice();
  devices.push(d);
  return d;
};

describe.skipIf(!canRunServer)('two devices, one account', () => {
  beforeAll(async () => {
    const helpers = await import(/* @vite-ignore */ SERVER_HELPERS);
    ({ allRecords } = await import(/* @vite-ignore */ SERVER_STORE));
    codeFor = helpers.codeFor;
    server = await helpers.startServer();
  });
  afterEach(() => {
    for (const d of devices.splice(0)) d.stop();
  });
  afterAll(() => server?.close());

  it('data made before signing up is uploaded, and a second device receives all of it, files included', async () => {
    const phone = await boot();
    // Used without an account first.
    await phone.db.applications.add(application('a1'));
    await phone.db.notes.add({ id: 'n1', applicationId: 'a1', text: 'Ask about the team', createdAt: '2026-11-02T00:00:00.000Z' });
    const cv = new Blob(['%PDF pretend cv'], { type: 'application/pdf' });
    await phone.db.documents.add({ id: 'd1', name: 'cv.pdf', kind: 'cv', mime: 'application/pdf', blob: cv, text: 'pretend cv', createdAt: '2026-11-02T00:00:00.000Z' });

    await phone.signUp('one@example.com');
    await phone.settled();

    const laptop = await boot();
    await laptop.signIn('one@example.com');
    await laptop.settled();
    expect(await laptop.db.applications.get('a1')).toEqual(application('a1'));
    expect((await laptop.db.notes.get('n1'))?.text).toBe('Ask about the team');
    await until(async () => Boolean((await laptop.db.documents.get('d1'))?.blob), 'the file to download');
    const doc = (await laptop.db.documents.get('d1')) as VaultDocument;
    expect(await doc.blob!.text()).toBe('%PDF pretend cv');
    expect(doc.blob!.type).toBe('application/pdf');
    expect(doc._file).toEqual({ size: cv.size, type: 'application/pdf' });
    // Receiving data does not queue it for upload again.
    expect(await laptop.db.outbox.count()).toBe(0);
  });

  it('an edit, a new record and a deletion on one device show up on the other', async () => {
    const phone = await boot();
    await phone.signUp('two@example.com');
    const laptop = await boot();
    await laptop.signIn('two@example.com');
    await phone.db.applications.add(application('a1'));
    await phone.db.tasks.bulkAdd([
      { id: 't1', applicationId: 'a1', text: 'Ask for a referral', done: false, createdAt: 'x' },
      { id: 't2', applicationId: 'a1', text: 'Prepare questions', done: false, createdAt: 'x' },
    ]);
    await until(async () => (await laptop.db.tasks.count()) === 2, 'tasks to arrive');

    await laptop.db.applications.update('a1', { status: 'applied', appliedAt: '2026-11-03T00:00:00.000Z' });
    await laptop.db.tasks.update('t1', { done: true });
    await until(async () => (await phone.db.applications.get('a1'))?.status === 'applied', 'status change to arrive');
    await until(async () => (await phone.db.tasks.get('t1'))?.done === true, 'task change to arrive');

    await phone.deleteApplication('a1');
    await until(async () => (await laptop.db.applications.count()) === 0 && (await laptop.db.tasks.count()) === 0, 'deletions to arrive');
    await phone.settled();
    await laptop.settled();
    expect(await laptop.db.seqs.count()).toBe(0);
  });

  it('changes made offline on both devices to different fields are both kept', async () => {
    const phone = await boot();
    await phone.signUp('three@example.com');
    const laptop = await boot();
    await laptop.signIn('three@example.com');
    await phone.db.applications.add(application('a1'));
    await until(async () => Boolean(await laptop.db.applications.get('a1')), 'application to arrive');
    await phone.settled();
    await laptop.settled();

    phone.online.value = false;
    laptop.online.value = false;
    await phone.db.applications.update('a1', { status: 'interviewing' });
    await laptop.db.applications.update('a1', { location: 'Berlin', salary: '90k' });
    await until(async () => ((await phone.db.local.get('syncStatus'))?.value as { phase: string }).phase === 'offline', 'phone to notice it is offline');
    phone.online.value = true;
    laptop.online.value = true;
    phone.engine.syncNow();
    laptop.engine.syncNow();

    const merged = { status: 'interviewing', location: 'Berlin', salary: '90k' };
    for (const d of [phone, laptop]) {
      await until(async () => {
        const a = await d.db.applications.get('a1');
        return a?.status === merged.status && a.location === merged.location && a.salary === merged.salary;
      }, 'both edits on both devices');
    }
  });

  it('when both devices rewrite the same draft, the other version is kept as a named version', async () => {
    const phone = await boot();
    await phone.signUp('four@example.com');
    const laptop = await boot();
    await laptop.signIn('four@example.com');
    await phone.db.submitItems.add({ id: 'i1', applicationId: 'a1', kind: 'cover_letter', label: 'Cover letter', required: true, status: 'draft', content: 'Dear team,', order: 0 });
    await until(async () => Boolean(await laptop.db.submitItems.get('i1')), 'draft to arrive');
    await phone.settled();
    await laptop.settled();

    laptop.online.value = false;
    await phone.db.submitItems.update('i1', { content: 'Dear team, written on the phone.' });
    await phone.settled();
    await laptop.db.submitItems.update('i1', { content: 'Dear team, written on the laptop.' });
    laptop.online.value = true;
    laptop.engine.syncNow();

    await until(async () => (await laptop.db.versions.count()) === 1, 'the conflict copy');
    const [copy] = await laptop.db.versions.toArray();
    expect(copy.content).toBe('Dear team, written on the phone.');
    expect(copy.name).toBe('From your other device');
    expect(copy.itemId).toBe('i1');
    // The later text is the current one everywhere, and the kept version syncs like any other record.
    await until(async () => (await phone.db.submitItems.get('i1'))?.content === 'Dear team, written on the laptop.', 'the newer text on the phone');
    await until(async () => (await phone.db.versions.count()) === 1, 'the kept version on the phone');
  });

  it('typing while an upload is under way never produces a conflict with yourself', async () => {
    const phone = await boot();
    await phone.signUp('typing@example.com');
    await phone.db.submitItems.add({ id: 'i1', applicationId: 'a1', kind: 'question', label: 'Why us?', required: true, status: 'draft', content: '', order: 0 });
    for (let i = 1; i <= 25; i++) {
      await phone.db.submitItems.update('i1', { content: 'word '.repeat(i) });
      await new Promise((r) => setTimeout(r, 7));
    }
    await phone.settled();
    expect(await phone.db.versions.count()).toBe(0);
    const stored = allRecords(server.ctx, (await phone.account.loadAccount()).id).get('submitItems')!;
    expect(stored[0].content).toBe('word '.repeat(25));
  });

  it('settings sync part by part, and AI provider keys never leave the device', async () => {
    const phone = await boot();
    const auth = await phone.signUp('five@example.com');
    const laptop = await boot();
    await laptop.signIn('five@example.com');

    const base = await phone.getSettings();
    await phone.saveSettings({ ...base, profile: { ...base.profile, name: 'Ada Lovelace' }, ai: { ...base.ai, enabled: true, apiKeys: { anthropic: 'sk-ant-SECRET-KEY', mistral: 'mistral-SECRET' } } });
    await laptop.saveSettings({ ...(await laptop.getSettings()), ghostDays: 45 });

    await until(async () => (await laptop.getSettings()).profile.name === 'Ada Lovelace', 'profile on the laptop');
    await until(async () => (await phone.getSettings()).ghostDays === 45, 'reminder setting on the phone');
    expect((await laptop.getSettings()).ai.enabled).toBe(true);
    expect((await laptop.getSettings()).ai.apiKeys).toEqual({});
    expect((await phone.getSettings()).ai.apiKeys).toEqual({ anthropic: 'sk-ant-SECRET-KEY', mistral: 'mistral-SECRET' });

    const onServer = JSON.stringify([...allRecords(server.ctx, auth.user.id).entries()]);
    expect(onServer).toContain('Ada Lovelace');
    expect(onServer).not.toContain('SECRET');
    // Only the parts that changed were stored.
    expect(allRecords(server.ctx, auth.user.id).get('settings')!.map((r) => r.key).sort()).toEqual(['ai', 'profile', 'reminders']);
  });

  it('signing in on a device that already has data adds that data without overwriting the account', async () => {
    const phone = await boot();
    await phone.signUp('six@example.com');
    const base = await phone.getSettings();
    await phone.saveSettings({ ...base, profile: { ...base.profile, name: 'Account Name' } });
    await phone.db.applications.add(application('from-phone'));
    await phone.settled();

    const tablet = await boot();
    await tablet.saveSettings({ ...(await tablet.getSettings()), profile: { name: 'Typed on the tablet', email: '', phone: '', address: '', links: '' } });
    await tablet.db.applications.add(application('from-tablet'));
    const { result } = await tablet.signIn('six@example.com');
    expect(result.status).toBe('ok');
    await tablet.settled();
    await phone.settled();

    for (const d of [phone, tablet]) {
      await until(async () => (await d.db.applications.count()) === 2, 'both applications on both devices');
      expect((await d.getSettings()).profile.name).toBe('Account Name');
    }
  });

  it('a device holding another account’s data asks before mixing or replacing it', async () => {
    const first = await boot();
    await first.signUp('seven@example.com');
    await first.db.applications.add(application('mine'));
    await first.settled();
    const other = await boot();
    await other.signUp('eight@example.com');
    await other.db.applications.add(application('theirs'));
    await other.settled();
    other.stop();

    // The second person signs in on the first person's device.
    const auth = (await first.session.signIn('eight@example.com', PASSWORD)) as AuthResponse;
    const asked = await first.session.attach(auth);
    expect(asked).toMatchObject({ status: 'other_account', previousEmail: 'seven@example.com' });
    expect(await first.db.applications.get('mine')).toBeTruthy();

    first.stop();
    await first.session.attach(auth, 'replace');
    first.engine.startSync();
    await first.settled();
    expect((await first.db.applications.toArray()).map((a) => a.id)).toEqual(['theirs']);
    // Nothing of the first account leaked into the second.
    expect(allRecords(server.ctx, auth.user.id).get('applications')!.map((r) => r.id)).toEqual(['theirs']);
  });

  it('a session ended elsewhere stops syncing but keeps the data and the unsent changes', async () => {
    const phone = await boot();
    const auth = await phone.signUp('nine@example.com');
    await phone.db.applications.add(application('a1'));
    await phone.settled();

    server.ctx.db.run("UPDATE sessions SET revoked_at = 1, revoke_reason = 'test' WHERE user_id = ?", auth.user.id);
    await phone.db.applications.update('a1', { nextAction: 'Follow up' });
    await until(async () => Boolean(((await phone.db.local.get('account'))?.value as { needsSignIn?: boolean }).needsSignIn), 'the device to notice');
    expect((await phone.db.applications.get('a1'))?.nextAction).toBe('Follow up');
    expect(await phone.db.outbox.count()).toBe(1);

    // Signing in again as the same person resumes where it stopped.
    phone.stop();
    const { result } = await phone.signIn('nine@example.com');
    expect(result.status).toBe('ok');
    await phone.settled();
    expect(allRecords(server.ctx, auth.user.id).get('applications')![0].nextAction).toBe('Follow up');
  });

  it('a file too large for the server is reported instead of blocking everything else', async () => {
    const phone = await boot();
    await phone.signUp('ten@example.com');
    const huge = new Blob([new Uint8Array(1024 * 1024 + 100)], { type: 'application/pdf' });
    await phone.db.documents.add({ id: 'big', name: 'huge.pdf', kind: 'other', mime: 'application/pdf', blob: huge, text: '', createdAt: 'x' });
    await phone.db.notes.add({ id: 'n1', applicationId: 'a1', text: 'still syncs', createdAt: 'x' });
    await until(async () => ((await phone.db.local.get('syncStatus'))?.value as { phase: string; error?: string }).error?.includes('could not be uploaded') ?? false, 'the problem to be reported');
    expect((await phone.db.outbox.toArray()).map((e) => e.id)).toEqual(['big']);
    const account = await phone.account.loadAccount();
    expect(allRecords(server.ctx, account.id).get('notes')!.length).toBe(1);
  });
});

describe('change tracking', () => {
  it('records each kind of local change once, in the same step as the change', async () => {
    const d = await boot();
    const { db } = d;
    const entries = async () => (await db.outbox.toArray()).map((e) => ({ id: e.id, op: e.op, fields: e.fields }));

    await db.applications.add(application('a1'));
    expect(await entries()).toEqual([{ id: 'a1', op: 'put', fields: null }]);
    // Further edits of a record that was never uploaded are still "the whole record".
    await db.applications.update('a1', { status: 'preparing' });
    expect(await entries()).toEqual([{ id: 'a1', op: 'put', fields: null }]);
    // Created and deleted before any upload: nothing to tell the server.
    await db.applications.delete('a1');
    expect(await entries()).toEqual([]);

    // Once the server knows a record, only the changed fields are noted, and they add up.
    await db.applications.add(application('a2'));
    await db.outbox.clear();
    await db.seqs.put({ table: 'applications', id: 'a2', seq: 5 });
    await db.applications.update('a2', { status: 'applied' });
    await db.applications.update('a2', { location: 'Paris' });
    await db.applications.update('a2', { location: 'Paris' });
    expect(await entries()).toEqual([{ id: 'a2', op: 'put', fields: ['status', 'location'] }]);
    const rev = (await db.outbox.get(['applications', 'a2']))!.rev;
    expect(rev).toBe(2);
    await db.applications.put({ ...application('a2'), status: 'applied', location: 'Paris' });
    expect((await db.outbox.get(['applications', 'a2']))!.rev).toBe(rev);
    await db.applications.delete('a2');
    expect(await entries()).toEqual([{ id: 'a2', op: 'delete', fields: null }]);
    // Re-created before the deletion went up: send the whole record again.
    await db.applications.add(application('a2'));
    expect(await entries()).toEqual([{ id: 'a2', op: 'put', fields: null }]);
  });

  it('covers bulk writes, deletes by query and transactions that name only some tables', async () => {
    const { db } = await boot();
    await db.tasks.bulkAdd([
      { id: 't1', applicationId: 'a1', text: 'one', done: false, createdAt: 'x' },
      { id: 't2', applicationId: 'a1', text: 'two', done: false, createdAt: 'x' },
      { id: 't3', applicationId: 'a2', text: 'three', done: false, createdAt: 'x' },
    ]);
    expect(await db.outbox.count()).toBe(3);
    await db.outbox.clear();
    for (const id of ['t1', 't2', 't3']) await db.seqs.put({ table: 'tasks', id, seq: 1 });

    await db.tasks.where('applicationId').equals('a1').delete();
    expect((await db.outbox.toArray()).map((e) => `${e.op} ${e.id}`).sort()).toEqual(['delete t1', 'delete t2']);
    await db.tasks.clear();
    expect((await db.outbox.toArray()).map((e) => `${e.op} ${e.id}`).sort()).toEqual(['delete t1', 'delete t2', 'delete t3']);

    // A failed transaction leaves neither the change nor its note behind.
    await db.outbox.clear();
    await expect(
      db.transaction('rw', db.notes, async () => {
        await db.notes.add({ id: 'n1', applicationId: 'a1', text: 'will be rolled back', createdAt: 'x' });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.notes.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });

  it('ignores the file itself and tables that stay on the device', async () => {
    const { db } = await boot();
    await db.documents.add({ id: 'd1', name: 'cv.pdf', kind: 'cv', mime: 'application/pdf', blob: new Blob(['x']), text: '', createdAt: 'x' });
    await db.outbox.clear();
    await db.seqs.put({ table: 'documents', id: 'd1', seq: 1 });
    await db.documents.update('d1', { blob: new Blob(['y']) });
    expect(await db.outbox.count()).toBe(0);
    await db.documents.update('d1', { name: 'renamed.pdf' });
    expect((await db.outbox.toArray())[0].fields).toEqual(['name']);

    await db.outbox.clear();
    await db.aiUsage.add({ id: 'u1', task: 'ping', provider: 'anthropic', model: 'm', inputTokens: 1, outputTokens: 1, at: 'x' });
    await db.local.put({ key: 'anything', value: 1 });
    expect(await db.outbox.count()).toBe(0);
  });
});

describe('settings storage', () => {
  it('reads defaults, stores only what changed, and keeps keys apart', async () => {
    const { db, getSettings, saveSettings } = await boot();
    const defaults = await getSettings();
    expect(defaults.followUpDays).toEqual([7, 14]);
    expect(defaults.templates.length).toBeGreaterThan(3);
    await saveSettings({ ...defaults, followUpDays: [5, 10] });
    expect((await db.settings.toArray()).map((r) => r.key)).toEqual(['reminders']);
    expect((await getSettings()).followUpDays).toEqual([5, 10]);
    expect((await getSettings()).ghostDays).toBe(30);
    await saveSettings({ ...(await getSettings()), ai: { ...defaults.ai, apiKeys: { mistral: 'k' } } });
    expect((await db.settings.toArray()).map((r) => r.key)).toEqual(['reminders']);
    expect((await db.local.get('aiKeys'))?.value).toEqual({ mistral: 'k' });
  });
});
