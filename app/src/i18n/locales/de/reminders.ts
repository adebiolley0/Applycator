import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/reminders.ts';

export default {
  deadline: 'Bewerbungsfrist',
  deadlinePassed: 'Bewerbungsfrist abgelaufen',
  followUp: { one: 'Nachfassen ({count} Tag ohne Rückmeldung)', other: 'Nachfassen ({count} Tage ohne Rückmeldung)' },
  ghost: {
    one: 'Seit {count} Tag keine Rückmeldung. Auf „Keine Antwort“ setzen?',
    other: 'Seit {count} Tagen keine Rückmeldung. Auf „Keine Antwort“ setzen?',
  },
  interview: 'Gespräch: {type}',
  writeDebrief: 'Nachbereitung schreiben: {type}',
  sendThankYou: 'Dankesnachricht senden: {type}',

  notifyDeadlineSoon: { one: 'Frist endet in {count} Tag', other: 'Frist endet in {count} Tagen' },
  notifyDeadlineTomorrow: 'Frist endet morgen',
  notifyFollowUp: 'Zeit zum Nachfassen',
  notifyInterviewTomorrow: 'Gespräch morgen: {type}',
  notifyInterviewSoon: { one: 'Gespräch in {count} Stunde: {type}', other: 'Gespräch in {count} Stunden: {type}' },
  notifyDebrief: 'Schreib deine Nachbereitung und schick eine Dankesnachricht',
  notifyTaskDue: 'Aufgabe fällig: {task}',
} satisfies Translation<typeof en>;
