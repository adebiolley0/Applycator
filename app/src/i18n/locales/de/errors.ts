import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/errors.ts';

export default {
  offline: 'Der Server ist nicht erreichbar. Prüfe deine Verbindung und versuche es noch einmal.',
  noServer: 'Gib zuerst die Adresse deines Applycator-Servers ein.',
  locked: { one: 'Zu viele Fehlversuche. Versuche es in {count} Minute erneut oder setze dein Passwort zurück.', other: 'Zu viele Fehlversuche. Versuche es in {count} Minuten erneut oder setze dein Passwort zurück.' },
  rateLimited: 'Zu viele Versuche. Warte einen Moment und versuche es dann noch einmal.',
  sessionEnded: 'Deine Sitzung ist abgelaufen. Melde dich erneut an.',
  generic: 'Etwas ist schiefgelaufen. Bitte versuche es noch einmal.',
} satisfies Translation<typeof en>;
