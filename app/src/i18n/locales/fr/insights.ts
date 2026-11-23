import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/insights.ts';

export default {
  title: 'Statistiques',
  emptyTitle: 'Rien à afficher pour l’instant',
  emptyBody: 'Les chiffres apparaissent dès que vous avez des candidatures.',
  active: 'En cours',
  appliedTotal: 'Envoyées au total',
  appliedWeek: 'Envoyées ces 7 derniers jours',
  interviewsLogged: 'Entretiens enregistrés',
  ofSent: 'Parmi les candidatures envoyées',
  gotResponse: 'Réponse reçue',
  reachedInterviews: 'Jusqu’aux entretiens',
  gotOffer: 'Offre reçue',
  ratio: '{n} sur {total} ({pct} %)',
  byStatus: 'Par statut',
  whereFound: 'Où vous les avez trouvées',
  notSet: 'Non renseigné',
} satisfies Translation<typeof en>;
