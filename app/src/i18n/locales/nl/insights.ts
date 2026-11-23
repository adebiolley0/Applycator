import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/insights.ts';

export default {
  title: 'Inzichten',
  emptyTitle: 'Nog niets te zien',
  emptyBody: 'Cijfers verschijnen zodra je sollicitaties hebt.',
  active: 'Actief',
  appliedTotal: 'Totaal gesolliciteerd',
  appliedWeek: 'Gesolliciteerd in de laatste 7 dagen',
  interviewsLogged: 'Vastgelegde gesprekken',
  ofSent: 'Van je verstuurde sollicitaties',
  gotResponse: 'Reactie gekregen',
  reachedInterviews: 'Op gesprek gekomen',
  gotOffer: 'Aanbod gekregen',
  ratio: '{n} van {total} ({pct}%)',
  byStatus: 'Per status',
  whereFound: 'Waar je ze vond',
  notSet: 'Niet ingevuld',
} satisfies Translation<typeof en>;
