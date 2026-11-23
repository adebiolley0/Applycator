import Dexie, { type Table } from 'dexie';
import type {
  AiUsageRecord,
  Answer,
  Application,
  Company,
  Contact,
  DraftVersion,
  EmailTemplate,
  Id,
  InboxItem,
  Interview,
  Note,
  Profile,
  Requirement,
  Resource,
  Settings,
  Status,
  SubmitItem,
  Task,
  TimelineEvent,
  VaultDocument,
  VaultEntry,
} from './core/types';
import type { ProviderId } from './ai/types';
import { isClosed, nowIso, statusLabel, uid } from './core/domain';
import { DEFAULT_SETTINGS } from './core/templates';
import { changeTracking, type OutboxEntry, type SeqEntry } from './sync/tracking';
import { t } from './i18n';

/** A named part of the settings. Each part syncs on its own, so two devices can change different parts. */
export interface SettingsRow {
  key: string;
  value: unknown;
}

/**
 * The local database (IndexedDB). The app always reads and writes here first, so it works
 * offline; when an account is connected, src/sync keeps it in step with the server.
 */
class AppDb extends Dexie {
  companies!: Table<Company, Id>;
  applications!: Table<Application, Id>;
  requirements!: Table<Requirement, Id>;
  submitItems!: Table<SubmitItem, Id>;
  versions!: Table<DraftVersion, Id>;
  interviews!: Table<Interview, Id>;
  contacts!: Table<Contact, Id>;
  tasks!: Table<Task, Id>;
  notes!: Table<Note, Id>;
  resources!: Table<Resource, Id>;
  events!: Table<TimelineEvent, Id>;
  entries!: Table<VaultEntry, Id>;
  documents!: Table<VaultDocument, Id>;
  answers!: Table<Answer, Id>;
  inbox!: Table<InboxItem, Id>;
  settings!: Table<SettingsRow, string>;
  aiUsage!: Table<AiUsageRecord, Id>;
  // Never synced:
  /** Changes waiting to be uploaded. */
  outbox!: Table<OutboxEntry, [string, string]>;
  /** Server versions this device has seen. */
  seqs!: Table<SeqEntry, [string, string]>;
  /** Things that belong to this device only: the connected account, AI provider keys, sync position. */
  local!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    // Tests run several "devices" in one process, each with its own database name.
    super((globalThis as { APPLYCATOR_DB_NAME?: string }).APPLYCATOR_DB_NAME ?? 'applycator');
    this.version(1).stores({
      companies: 'id, name',
      applications: 'id, companyId, status',
      requirements: 'id, applicationId',
      submitItems: 'id, applicationId',
      versions: 'id, itemId, applicationId',
      interviews: 'id, applicationId',
      contacts: 'id, companyId, applicationId',
      tasks: 'id, applicationId',
      notes: 'id, applicationId',
      resources: 'id, applicationId',
      events: 'id, applicationId',
      entries: 'id, type',
      documents: 'id, kind',
      answers: 'id',
      inbox: 'id',
      settings: 'key',
    });
    this.version(2).stores({ aiUsage: 'id, at' });
    this.version(3)
      .stores({ outbox: '[table+id], at', seqs: '[table+id]', local: 'key' })
      .upgrade(async (tx) => {
        // Settings used to be one record. Split it, and move the AI keys to this device's private storage.
        const main = (await tx.table('settings').get('main')) as { value?: Partial<Settings> & { ai?: { apiKey?: string } } } | undefined;
        if (!main) return;
        const value = main.value ?? {};
        const { apiKeys, apiKey, ...ai } = (value.ai ?? {}) as Partial<Settings['ai']> & { apiKey?: string };
        const rows: SettingsRow[] = [];
        if (value.profile) rows.push({ key: 'profile', value: value.profile });
        if (value.followUpDays || value.ghostDays) rows.push({ key: 'reminders', value: { followUpDays: value.followUpDays, ghostDays: value.ghostDays } });
        if (value.templates) rows.push({ key: 'templates', value: value.templates });
        if (Object.keys(ai).length) rows.push({ key: 'ai', value: ai });
        await tx.table('settings').bulkPut(rows);
        await tx.table('settings').delete('main');
        // Version 0.2 stored a single Anthropic key.
        const keys = { ...(apiKey ? { anthropic: apiKey } : {}), ...(apiKeys ?? {}) };
        if (Object.keys(keys).length) await tx.table('local').put({ key: 'aiKeys', value: keys });
      });
    this.use(changeTracking);
  }
}

export const db = new AppDb();

// ---------------------------------------------------------------------------------------------
// Device-only values
// ---------------------------------------------------------------------------------------------

export async function getLocal<T>(key: string): Promise<T | undefined> {
  return (await db.local.get(key))?.value as T | undefined;
}

export const setLocal = (key: string, value: unknown) => db.local.put({ key, value });
export const removeLocal = (key: string) => db.local.delete(key);

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

interface SettingsParts {
  profile: Profile;
  reminders: { followUpDays: number[]; ghostDays: number };
  templates: EmailTemplate[];
  ai: Omit<Settings['ai'], 'apiKeys'>;
}

const partsOf = (s: Settings): SettingsParts => ({
  profile: s.profile,
  reminders: { followUpDays: s.followUpDays, ghostDays: s.ghostDays },
  templates: s.templates,
  ai: { enabled: s.ai.enabled, provider: s.ai.provider, model: s.ai.model },
});

export async function getSettings(): Promise<Settings> {
  const [rows, keys] = await Promise.all([db.settings.toArray(), db.local.get('aiKeys')]);
  const part = new Map(rows.map((r) => [r.key, r.value]));
  const reminders = (part.get('reminders') ?? {}) as Partial<SettingsParts['reminders']>;
  return {
    profile: { ...DEFAULT_SETTINGS.profile, ...((part.get('profile') ?? {}) as Partial<Profile>) },
    followUpDays: reminders.followUpDays ?? DEFAULT_SETTINGS.followUpDays,
    ghostDays: reminders.ghostDays ?? DEFAULT_SETTINGS.ghostDays,
    templates: (part.get('templates') as EmailTemplate[] | undefined) ?? DEFAULT_SETTINGS.templates,
    ai: {
      ...DEFAULT_SETTINGS.ai,
      ...((part.get('ai') ?? {}) as Partial<SettingsParts['ai']>),
      // API keys for AI providers stay on this device. They are never uploaded.
      apiKeys: (keys?.value ?? {}) as Partial<Record<ProviderId, string>>,
    },
  };
}

/** Saves only the parts that changed, so an edit on this device does not overwrite another device's edit elsewhere. */
export async function saveSettings(value: Settings): Promise<void> {
  await db.transaction('rw', db.settings, db.local, async () => {
    const before = partsOf(await getSettings());
    const after = partsOf(value);
    for (const key of Object.keys(after) as (keyof SettingsParts)[]) {
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) await db.settings.put({ key, value: after[key] });
    }
    await db.local.put({ key: 'aiKeys', value: value.ai.apiKeys ?? {} });
  });
}

export function logEvent(applicationId: Id, type: string, text: string) {
  return db.events.add({ id: uid(), applicationId, type, text, at: nowIso() });
}

export async function touch(applicationId: Id) {
  await db.applications.update(applicationId, { updatedAt: nowIso() });
}

/**
 * Changes an application's status and applies the side effects:
 * applied → sets the date and locks text items as submitted snapshots;
 * closing states → remember the stage reached.
 */
export async function setStatus(app: Application, status: Status, appliedAt?: string) {
  if (app.status === status) return;
  const patch: Partial<Application> = { status, updatedAt: nowIso() };
  if (status === 'applied') {
    patch.appliedAt = appliedAt ?? app.appliedAt ?? nowIso();
    patch.lastContactAt = patch.appliedAt;
    patch.followUpsSent = 0;
    await lockSubmitted(app.id, patch.appliedAt);
  }
  if (isClosed(status) && !isClosed(app.status)) patch.stageReached = app.status;
  if (!isClosed(status)) patch.stageReached = undefined;
  await db.applications.update(app.id, patch);
  await logEvent(app.id, 'status', t('actions.statusChanged', { from: statusLabel(app.status), to: statusLabel(status) }));
}

/** Marks every drafted item as submitted and keeps a locked copy of exactly what was sent. */
export async function lockSubmitted(applicationId: Id, at: string) {
  const items = await db.submitItems.where('applicationId').equals(applicationId).toArray();
  for (const item of items) {
    if (item.status === 'submitted') continue;
    const hasContent = item.content.trim() || item.documentId;
    if (!hasContent) continue;
    await submitItem(item, at);
  }
}

export async function submitItem(item: SubmitItem, at: string = nowIso()) {
  await db.submitItems.update(item.id, { status: 'submitted', submittedAt: at });
  if (item.content.trim()) {
    await db.versions.add({
      id: uid(),
      itemId: item.id,
      applicationId: item.applicationId,
      name: t('actions.submittedVersion'),
      content: item.content,
      note: '',
      locked: true,
      createdAt: at,
    });
  }
}

const APP_TABLES = [
  'requirements',
  'submitItems',
  'versions',
  'interviews',
  'tasks',
  'notes',
  'resources',
  'events',
] as const;

export async function deleteApplication(id: Id) {
  await db.transaction('rw', [db.applications, db.contacts, ...APP_TABLES.map((t) => db[t])], async () => {
    for (const t of APP_TABLES) await db[t].where('applicationId').equals(id).delete();
    await db.contacts.where('applicationId').equals(id).delete();
    await db.applications.delete(id);
  });
}

/** Removes everything this app stored on this device, then starts fresh. Does not touch the server. */
export async function wipeDevice(): Promise<void> {
  await db.delete();
  globalThis.location?.reload();
}
