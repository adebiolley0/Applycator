import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/search.ts';

export default {
  title: 'Zoeken',
  placeholder: 'Alles doorzoeken',
  noResults: 'Geen resultaten',
  groupApplications: 'Sollicitaties',
  groupPostings: 'Vacatures',
  groupNotes: 'Notities',
  groupDrafts: 'Concepten en antwoorden',
  groupQuestions: 'Gespreksvragen',
  groupDebriefs: 'Terugblikken op gesprekken',
  groupVault: 'Kluis',
  groupAnswers: 'Antwoordenbank',
  questionLog: 'Verzamelde gespreksvragen · {count}',
  questionLogEmpty: 'Vragen die je bij gesprekken noteert, komen hier samen.',
} satisfies Translation<typeof en>;
