import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/reminders.ts';

export default {
  deadline: 'Date limite de candidature',
  deadlinePassed: 'Date limite de candidature dépassée',
  followUp: { one: 'Relancer ({count} jour sans nouvelles)', other: 'Relancer ({count} jours sans nouvelles)' },
  ghost: {
    one: 'Aucune nouvelle depuis {count} jour. Passer en « Sans réponse » ?',
    other: 'Aucune nouvelle depuis {count} jours. Passer en « Sans réponse » ?',
  },
  interview: 'Entretien : {type}',
  writeDebrief: 'Rédiger le bilan : {type}',
  sendThankYou: 'Envoyer un remerciement : {type}',

  notifyDeadlineSoon: { one: 'Date limite dans {count} jour', other: 'Date limite dans {count} jours' },
  notifyDeadlineTomorrow: 'Date limite demain',
  notifyFollowUp: 'C’est le moment de relancer',
  notifyInterviewTomorrow: 'Entretien demain : {type}',
  notifyInterviewSoon: { one: 'Entretien dans {count} heure : {type}', other: 'Entretien dans {count} heures : {type}' },
  notifyDebrief: 'Rédigez votre bilan et envoyez un remerciement',
  notifyTaskDue: 'Tâche à faire : {task}',
} satisfies Translation<typeof en>;
