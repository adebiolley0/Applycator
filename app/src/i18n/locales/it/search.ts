import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/search.ts';

export default {
  title: 'Cerca',
  placeholder: 'Cerca ovunque',
  noResults: 'Nessun risultato',
  groupApplications: 'Candidature',
  groupPostings: 'Annunci',
  groupNotes: 'Note',
  groupDrafts: 'Bozze e risposte',
  groupQuestions: 'Domande dei colloqui',
  groupDebriefs: 'Resoconti dei colloqui',
  groupVault: 'Cassaforte',
  groupAnswers: 'Raccolta di risposte',
  questionLog: 'Registro delle domande dei colloqui · {count}',
  questionLogEmpty: 'Qui trovi le domande che annoti nei colloqui.',
} satisfies Translation<typeof en>;
