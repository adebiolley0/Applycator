import Dexie, { type Table } from 'dexie';
import type {
  AiUsageRecord,
  Answer,
  Application,
  Company,
  Contact,
  DraftVersion,
  Id,
  InboxItem,
  Interview,
  Note,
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
import { isClosed, nowIso, statusLabel, uid } from './core/domain';
import { DEFAULT_SETTINGS } from './core/templates';

/** All data lives in the app's private on-device storage (IndexedDB). Nothing is sent anywhere. */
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
  settings!: Table<{ key: string; value: Settings }, string>;
  aiUsage!: Table<AiUsageRecord, Id>;

  constructor() {
    super('applycator');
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
  }
}

export const db = new AppDb();

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get('main');
  const value: Partial<Settings> = row?.value ?? {};
  const ai = { ...DEFAULT_SETTINGS.ai, ...(value.ai ?? {}) } as Settings['ai'] & { apiKey?: string };
  // Version 0.2 stored a single Anthropic key.
  if (ai.apiKey && !ai.apiKeys?.anthropic) ai.apiKeys = { ...ai.apiKeys, anthropic: ai.apiKey };
  delete ai.apiKey;
  return { ...DEFAULT_SETTINGS, ...value, ai };
}

export const saveSettings = (value: Settings) => db.settings.put({ key: 'main', value });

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
  await logEvent(app.id, 'status', `Status: ${statusLabel(app.status)} → ${statusLabel(status)}`);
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
      name: 'Submitted',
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

export async function deleteEverything() {
  await db.delete();
  location.reload();
}
