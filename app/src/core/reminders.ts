import type { Application, Id, Interview, Settings, Task } from './types';
import { WAITING_STATUSES, daysBetween, interviewTypeLabel, isClosed } from './domain';
import { t } from '../i18n';

export type AttentionKind = 'deadline' | 'follow_up' | 'ghost' | 'interview' | 'debrief' | 'thank_you' | 'task';

export interface AttentionItem {
  key: string;
  applicationId: Id;
  kind: AttentionKind;
  text: string;
  /** When this is (or was) due. */
  due: string;
  /** Negative = overdue, 0 = today. */
  inDays: number;
  /** Which application tab to open. */
  tab: string;
}

export interface ReminderInput {
  applications: Application[];
  interviews: Interview[];
  tasks: Task[];
  settings: Pick<Settings, 'followUpDays' | 'ghostDays'>;
  now: Date;
}

const DEADLINE_WINDOW = 3;
const UPCOMING_WINDOW = 2;

const addDays = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

/** When the next follow-up for this application is due, if any. */
export function nextFollowUp(app: Application, followUpDays: number[]): string | undefined {
  if (!WAITING_STATUSES.includes(app.status) || !app.appliedAt) return undefined;
  const sent = app.followUpsSent ?? 0;
  if (sent >= followUpDays.length) return undefined;
  // First follow-up counts from the application date; later ones from the last contact.
  const from = sent === 0 ? app.appliedAt : app.lastContactAt ?? app.appliedAt;
  const gap = sent === 0 ? followUpDays[0] : followUpDays[sent] - followUpDays[sent - 1];
  return addDays(from, gap);
}

/** Everything that needs the user's attention now or in the next few days, most urgent first. */
export function computeAttention(input: ReminderInput): AttentionItem[] {
  const { applications, interviews, tasks, settings, now } = input;
  const items: AttentionItem[] = [];
  const active = new Map(applications.filter((a) => !isClosed(a.status)).map((a) => [a.id, a]));
  const push = (applicationId: Id, kind: AttentionKind, text: string, due: string, tab: string, suffix = '') =>
    items.push({
      key: `${kind}:${applicationId}:${suffix}`,
      applicationId,
      kind,
      text,
      due,
      inDays: daysBetween(now, due),
      tab,
    });

  for (const app of active.values()) {
    if (app.deadline && (app.status === 'saved' || app.status === 'preparing')) {
      const left = daysBetween(now, app.deadline);
      if (left <= DEADLINE_WINDOW) {
        push(app.id, 'deadline', t(left < 0 ? 'reminders.deadlinePassed' : 'reminders.deadline'), app.deadline, 'submit');
      }
    }

    const followUp = nextFollowUp(app, settings.followUpDays);
    if (followUp && daysBetween(now, followUp) <= 0) {
      const since = daysBetween(app.lastContactAt ?? app.appliedAt!, now);
      push(app.id, 'follow_up', t('reminders.followUp', { count: since }), followUp, 'overview');
    }

    if (WAITING_STATUSES.includes(app.status)) {
      const last = app.lastContactAt ?? app.appliedAt ?? app.updatedAt;
      const hasFuture = interviews.some((i) => i.applicationId === app.id && i.at && new Date(i.at) > now);
      if (!hasFuture && daysBetween(last, now) >= settings.ghostDays) {
        push(app.id, 'ghost', t('reminders.ghost', { count: daysBetween(last, now) }), addDays(last, settings.ghostDays), 'overview');
      }
    }
  }

  for (const iv of interviews) {
    if (!active.has(iv.applicationId) || !iv.at) continue;
    const when = new Date(iv.at);
    if (when > now) {
      if (daysBetween(now, when) <= UPCOMING_WINDOW) push(iv.applicationId, 'interview', t('reminders.interview', { type: interviewTypeLabel(iv.type) }), iv.at, 'interviews', iv.id);
    } else if (daysBetween(when, now) <= 14) {
      if (!iv.debrief.trim()) push(iv.applicationId, 'debrief', t('reminders.writeDebrief', { type: interviewTypeLabel(iv.type) }), iv.at, 'interviews', iv.id);
      if (!iv.thankYouSent) push(iv.applicationId, 'thank_you', t('reminders.sendThankYou', { type: interviewTypeLabel(iv.type) }), iv.at, 'interviews', iv.id);
    }
  }

  for (const task of tasks) {
    if (task.done || !task.due || !active.has(task.applicationId)) continue;
    if (daysBetween(now, task.due) <= UPCOMING_WINDOW) push(task.applicationId, 'task', task.text, task.due, 'tasks', task.id);
  }

  return items.sort((a, b) => a.inDays - b.inDays || a.due.localeCompare(b.due));
}

export interface PlannedNotification {
  at: Date;
  title: string;
  body: string;
}

/** Future notifications to schedule on the phone. Pure: the caller hands them to the OS. */
export function planNotifications(
  input: ReminderInput,
  appName: (id: Id) => string,
): PlannedNotification[] {
  const { applications, interviews, tasks, settings, now } = input;
  const out: PlannedNotification[] = [];
  const active = new Map(applications.filter((a) => !isClosed(a.status)).map((a) => [a.id, a]));
  const at9 = (iso: string, offsetDays = 0) => {
    const d = new Date(iso);
    d.setDate(d.getDate() + offsetDays);
    d.setHours(9, 0, 0, 0);
    return d;
  };
  const add = (at: Date, title: string, body: string) => {
    if (at > now) out.push({ at, title, body });
  };

  for (const app of active.values()) {
    const name = appName(app.id);
    if (app.deadline && (app.status === 'saved' || app.status === 'preparing')) {
      add(at9(app.deadline, -3), t('reminders.notifyDeadlineSoon', { count: 3 }), name);
      add(at9(app.deadline, -1), t('reminders.notifyDeadlineTomorrow'), name);
    }
    const followUp = nextFollowUp(app, settings.followUpDays);
    if (followUp) add(at9(followUp), t('reminders.notifyFollowUp'), name);
  }
  for (const iv of interviews) {
    if (!active.has(iv.applicationId) || !iv.at) continue;
    const name = appName(iv.applicationId);
    const type = interviewTypeLabel(iv.type);
    const when = new Date(iv.at);
    const eve = new Date(when);
    eve.setDate(eve.getDate() - 1);
    eve.setHours(18, 0, 0, 0);
    add(eve, t('reminders.notifyInterviewTomorrow', { type }), name);
    add(new Date(when.getTime() - 3600_000), t('reminders.notifyInterviewSoon', { count: 1, type }), name);
    add(new Date(when.getTime() + (iv.durationMin ?? 60) * 60_000 + 3600_000), t('reminders.notifyDebrief'), name);
  }
  for (const task of tasks) {
    if (task.done || !task.due || !active.has(task.applicationId)) continue;
    add(at9(task.due), t('reminders.notifyTaskDue', { task: task.text }), appName(task.applicationId));
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 60);
}
