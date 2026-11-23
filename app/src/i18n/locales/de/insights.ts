import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/insights.ts';

export default {
  title: 'Statistik',
  emptyTitle: 'Noch nichts anzuzeigen',
  emptyBody: 'Zahlen erscheinen, sobald du Bewerbungen hast.',
  active: 'Aktiv',
  appliedTotal: 'Beworben insgesamt',
  appliedWeek: 'Beworben in den letzten 7 Tagen',
  interviewsLogged: 'Erfasste Gespräche',
  ofSent: 'Von deinen abgeschickten Bewerbungen',
  gotResponse: 'Antwort erhalten',
  reachedInterviews: 'Zum Gespräch eingeladen',
  gotOffer: 'Angebot erhalten',
  ratio: '{n} von {total} ({pct} %)',
  byStatus: 'Nach Status',
  whereFound: 'Wo du sie gefunden hast',
  notSet: 'Nicht angegeben',
} satisfies Translation<typeof en>;
