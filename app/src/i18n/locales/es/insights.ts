import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/insights.ts';

export default {
  title: 'Estadísticas',
  emptyTitle: 'Aún no hay nada que mostrar',
  emptyBody: 'Las cifras aparecen cuando tengas candidaturas.',
  active: 'Activas',
  appliedTotal: 'Enviadas en total',
  appliedWeek: 'Enviadas en los últimos 7 días',
  interviewsLogged: 'Entrevistas registradas',
  ofSent: 'De las candidaturas que enviaste',
  gotResponse: 'Recibieron respuesta',
  reachedInterviews: 'Llegaron a entrevista',
  gotOffer: 'Recibieron una oferta',
  ratio: '{n} de {total} ({pct} %)',
  byStatus: 'Por estado',
  whereFound: 'Dónde las encontraste',
  notSet: 'Sin indicar',
} satisfies Translation<typeof en>;
