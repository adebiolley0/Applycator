import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/reminders.ts';

export default {
  deadline: 'Scadenza della candidatura',
  deadlinePassed: 'Scadenza della candidatura superata',
  followUp: { one: 'Invia un sollecito ({count} giorno senza notizie)', other: 'Invia un sollecito ({count} giorni senza notizie)' },
  ghost: {
    one: 'Nessuna notizia da {count} giorno. Segnare come «Nessuna risposta»?',
    other: 'Nessuna notizia da {count} giorni. Segnare come «Nessuna risposta»?',
  },
  interview: 'Colloquio: {type}',
  writeDebrief: 'Scrivi il resoconto: {type}',
  sendThankYou: 'Invia un ringraziamento: {type}',

  notifyDeadlineSoon: { one: 'Scadenza tra {count} giorno', other: 'Scadenza tra {count} giorni' },
  notifyDeadlineTomorrow: 'Scadenza domani',
  notifyFollowUp: 'È ora di inviare un sollecito',
  notifyInterviewTomorrow: 'Colloquio domani: {type}',
  notifyInterviewSoon: { one: 'Colloquio tra {count} ora: {type}', other: 'Colloquio tra {count} ore: {type}' },
  notifyDebrief: 'Scrivi il resoconto e invia un ringraziamento',
  notifyTaskDue: 'Attività in scadenza: {task}',
} satisfies Translation<typeof en>;
