import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  title: 'Vault',
  search: 'Search',
  sections: 'Vault sections',
  tabEntries: 'Entries',
  tabDocuments: 'Documents',
  tabAnswers: 'Answer bank',
  tabInbox: 'Inbox',
  add: 'Add',
  now: 'now',
  addEntry: 'Add entry',
  emptyTitle: 'Your vault is empty',
  emptyBody:
    'Add your experience, accomplishments, skills and diplomas once, then reuse them in every application. Tip: upload your CV under Documents and create entries by selecting its text.',
  addFirstEntry: 'Add your first entry',
  searchEntries: 'Search entries',
  untitled: 'Untitled',
  typePickerTitle: 'What do you want to add?',
  newEntryTitle: 'New {type}',
  type: 'Type',
  tagsLabel: 'Tags (comma-separated)',
  tagsPlaceholder: 'python, leadership',
  save: 'Save',
  delete: 'Delete',
  savedToVault: 'Saved to your vault',
  deleteEntryTitle: 'Delete this entry?',
  deleteEntryMessage: 'It is removed from your vault and from the requirements it was linked to.',
  addDocument: 'Add document',
  readFailed: 'Could not read the text of {name}. The file is still saved.',
  reading: 'Reading…',
  addDocuments: 'Add documents (PDF or text)',
  noDocumentsTitle: 'No documents yet',
  noDocumentsBody: 'Upload your CV as a PDF, past cover letters, diplomas and certificates. Originals are kept exactly as uploaded.',
  added: 'Added {date}',
  textCharacters: { one: '{count} character of text', other: '{count} characters of text' },
  noReadableText: 'no readable text',
  addAnswer: 'Add answer',
  noAnswersTitle: 'No saved answers yet',
  addFirstAnswer: 'Add an answer',
  noAnswersBody:
    'Keep reusable answers to common questions here (“Why this company?”, “Describe a conflict…”). Use {company} and {role} as placeholders; they are filled in when you insert an answer.',
  searchAnswers: 'Search answers',
  newAnswer: 'New answer',
  answer: 'Answer',
  question: 'Question',
  characters: { one: '{count} character', other: '{count} characters' },
  copy: 'Copy',
  copied: 'Copied',
  deleteAnswerTitle: 'Delete this answer?',
  quickCapture: 'Quick capture',
  quickCaptureHint: 'Jot it down now, turn it into a proper entry later.',
  quickCapturePlaceholder: 'e.g. Got praise from the VP for the migration, cut latency 40%',
  addToInbox: 'Add to inbox',
  inboxEmpty: 'Inbox is empty',
  makeEntry: 'Make an entry',
  deleteNoteTitle: 'Delete this note?',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "Documents" is the same word in French.
    tabDocuments: ['fr'],
    // The glossary's Dutch word for the inbox is "Inbox".
    tabInbox: ['nl'],
    // "Type" is the same word in French and Dutch.
    type: ['fr', 'nl'],
    // "Question" is the same word in French.
    question: ['fr'],
  },
};
