import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/reminders.ts';

export default {
  deadline: 'Uiterste sollicitatiedatum',
  deadlinePassed: 'Uiterste sollicitatiedatum verstreken',
  followUp: { one: 'Opvolgen ({count} dag geen nieuws)', other: 'Opvolgen ({count} dagen geen nieuws)' },
  ghost: {
    one: 'Al {count} dag geen nieuws. Op ‘Geen reactie’ zetten?',
    other: 'Al {count} dagen geen nieuws. Op ‘Geen reactie’ zetten?',
  },
  interview: 'Gesprek: {type}',
  writeDebrief: 'Terugblik schrijven: {type}',
  sendThankYou: 'Bedankje sturen: {type}',

  notifyDeadlineSoon: { one: 'Deadline over {count} dag', other: 'Deadline over {count} dagen' },
  notifyDeadlineTomorrow: 'Deadline morgen',
  notifyFollowUp: 'Tijd voor opvolging',
  notifyInterviewTomorrow: 'Gesprek morgen: {type}',
  notifyInterviewSoon: { one: 'Gesprek over {count} uur: {type}', other: 'Gesprek over {count} uur: {type}' },
  notifyDebrief: 'Schrijf je terugblik en stuur een bedankje',
  notifyTaskDue: 'Taak voor vandaag: {task}',
} satisfies Translation<typeof en>;
