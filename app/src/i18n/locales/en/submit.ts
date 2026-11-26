import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  progress: '{done} of {total} ready or submitted. Text items open in the writing workspace.',
  emptyTitle: 'Nothing to submit yet',
  emptyBody: 'Add the CV, cover letter and form questions this application asks for.',
  required: 'Required',
  optional: 'Optional',
  characters: { one: '{count} character', other: '{count} characters' },
  words: { one: '{count} word', other: '{count} words' },
  charLimit: { one: 'limit {count} character', other: 'limit {count} characters' },
  wordLimit: { one: 'limit {count} word', other: 'limit {count} words' },
  sentOn: 'sent {date}',
  documentFor: 'Document for {item}',
  chooseDocument: 'Choose which document you send…',
  noDocuments: 'No documents in your vault yet',
  openDraft: 'Open draft',
  startWriting: 'Start writing',
  statusOf: 'Status of {item}',
  deleteLabel: 'Delete {item}',
  deleteTitle: 'Delete “{item}”?',
  deleteMessage: 'Its draft and saved versions are deleted too.',
  delete: 'Delete',
  addItem: 'Add item',
  getQuestions: 'Get questions from the job page',
  gettingQuestions: 'Reading the job page…',
  questionsAdded: { one: '{count} question added from the form', other: '{count} questions added from the form' },
  questionsNone: 'No new questions: everything on the form is already here.',
  questionsFailed: 'Could not read the job page. Add the questions by hand with “{addItem}”.',
  addTitle: 'Add item to submit',
  type: 'Type',
  questionLabel: 'Question (as written on the form)',
  label: 'Label',
  questionPlaceholder: 'Why do you want to work here?',
  charLimitLabel: 'Character limit',
  wordLimitLabel: 'Word limit',
  none: 'none',
  add: 'Add',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  // "Type" (French) and "Optional" (German) are the usual words there too.
  same: { type: ['fr'], optional: ['de'] },
};
