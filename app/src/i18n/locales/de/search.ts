import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/search.ts';

export default {
  title: 'Suche',
  placeholder: 'Alles durchsuchen',
  noResults: 'Keine Ergebnisse',
  groupApplications: 'Bewerbungen',
  groupPostings: 'Stellenanzeigen',
  groupNotes: 'Notizen',
  groupDrafts: 'Entwürfe und Antworten',
  groupQuestions: 'Gesprächsfragen',
  groupDebriefs: 'Gesprächsnachbereitungen',
  groupVault: 'Tresor',
  groupAnswers: 'Antwortsammlung',
  questionLog: 'Gesammelte Gesprächsfragen · {count}',
  questionLogEmpty: 'Fragen, die du bei Gesprächen festhältst, werden hier gesammelt.',
} satisfies Translation<typeof en>;
