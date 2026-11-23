import { Capacitor } from '@capacitor/core';
import { db, getSettings } from './db';
import { planNotifications } from './core/reminders';

let timer: ReturnType<typeof setTimeout> | undefined;

/** Re-plans the phone's local notifications from the current data. Does nothing in a browser. */
export function scheduleNotificationSync() {
  if (!Capacitor.isNativePlatform()) return;
  clearTimeout(timer);
  timer = setTimeout(() => void sync().catch((e) => console.warn('Notification sync failed', e)), 1500); // i18n-ignore: debug message
}

async function sync() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');

  const [applications, interviews, tasks, settings, companies] = await Promise.all([
    db.applications.toArray(),
    db.interviews.toArray(),
    db.tasks.toArray(),
    getSettings(),
    db.companies.toArray(),
  ]);
  const companyName = new Map(companies.map((c) => [c.id, c.name]));
  const apps = new Map(applications.map((a) => [a.id, a]));
  const planned = planNotifications({ applications, interviews, tasks, settings, now: new Date() }, (id) => {
    const a = apps.get(id);
    return a ? `${a.title} · ${companyName.get(a.companyId) ?? ''}` : '';
  });

  // The phone asks "allow notifications?" only once there is something to remind about (a deadline,
  // an interview, a follow-up), never on first opening the app, where the question has no reason yet.
  let permission = await LocalNotifications.checkPermissions();
  if (planned.length && (permission.display === 'prompt' || permission.display === 'prompt-with-rationale')) {
    permission = await LocalNotifications.requestPermissions();
  }
  if (permission.display !== 'granted') return;

  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  if (!planned.length) return;
  await LocalNotifications.schedule({
    notifications: planned.map((p, i) => ({ id: i + 1, title: p.title, body: p.body, schedule: { at: p.at, allowWhileIdle: true } })),
  });
}

/** Watches the tables that affect reminders and re-plans when they change. */
export function watchForReminderChanges() {
  if (!Capacitor.isNativePlatform()) return;
  for (const table of [db.applications, db.interviews, db.tasks, db.settings]) {
    table.hook('creating', () => scheduleNotificationSync());
    table.hook('updating', () => scheduleNotificationSync());
    table.hook('deleting', () => scheduleNotificationSync());
  }
  scheduleNotificationSync();
}
