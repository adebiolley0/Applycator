import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/search.ts';

export default {
  title: 'Buscar',
  placeholder: 'Buscar en todo',
  noResults: 'Sin resultados',
  groupApplications: 'Candidaturas',
  groupPostings: 'Anuncios',
  groupNotes: 'Notas',
  groupDrafts: 'Borradores y respuestas',
  groupQuestions: 'Preguntas de entrevista',
  groupDebriefs: 'Valoraciones de entrevistas',
  groupVault: 'Bóveda',
  groupAnswers: 'Banco de respuestas',
  questionLog: 'Registro de preguntas de entrevista · {count}',
  questionLogEmpty: 'Aquí se reúnen las preguntas que anotes en tus entrevistas.',
} satisfies Translation<typeof en>;
