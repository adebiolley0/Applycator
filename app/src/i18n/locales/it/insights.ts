import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/insights.ts';

export default {
  title: 'Statistiche',
  emptyTitle: 'Ancora niente da mostrare',
  emptyBody: 'I numeri compaiono quando hai delle candidature.',
  active: 'Attive',
  appliedTotal: 'Inviate in totale',
  appliedWeek: 'Inviate negli ultimi 7 giorni',
  interviewsLogged: 'Colloqui registrati',
  ofSent: 'Delle candidature inviate',
  gotResponse: 'Hanno avuto risposta',
  reachedInterviews: 'Arrivate ai colloqui',
  gotOffer: 'Hanno ricevuto un’offerta',
  ratio: '{n} su {total} ({pct}%)',
  byStatus: 'Per stato',
  whereFound: 'Dove le hai trovate',
  notSet: 'Non indicato',
} satisfies Translation<typeof en>;
