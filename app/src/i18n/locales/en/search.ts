import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  title: 'Search',
  placeholder: 'Search everything',
  noResults: 'No results',
  groupApplications: 'Applications',
  groupPostings: 'Job postings',
  groupNotes: 'Notes',
  groupDrafts: 'Drafts and answers',
  groupQuestions: 'Interview questions',
  groupDebriefs: 'Interview debriefs',
  groupVault: 'Vault',
  groupAnswers: 'Answer bank',
  questionLog: 'Interview question log · {count}',
  questionLogEmpty: 'Questions you record in interviews are collected here.',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  // "Notes" is the French word too.
  same: { groupNotes: ['fr'] },
};
