import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/search.ts';

export default {
  title: 'Recherche',
  placeholder: 'Tout rechercher',
  noResults: 'Aucun résultat',
  groupApplications: 'Candidatures',
  groupPostings: 'Annonces',
  groupNotes: 'Notes',
  groupDrafts: 'Brouillons et réponses',
  groupQuestions: 'Questions d’entretien',
  groupDebriefs: 'Bilans d’entretien',
  groupVault: 'Coffre',
  groupAnswers: 'Banque de réponses',
  questionLog: 'Questions posées en entretien · {count}',
  questionLogEmpty: 'Les questions notées lors de vos entretiens sont rassemblées ici.',
} satisfies Translation<typeof en>;
