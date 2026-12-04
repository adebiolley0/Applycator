import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  title: 'Document',
  added: 'Added {date}',
  name: 'Name',
  kind: 'Kind',
  stillDownloading: 'This file is still downloading from your other device.',
  openOriginal: 'Open original file',
  downloading: 'Downloading the file…',
  delete: 'Delete',
  deleteTitle: 'Delete “{name}”?',
  deleteMessage: 'The document is removed from your vault. Entries created from it are kept.',
  aiNothingFound: 'The AI found nothing to add from this document.',
  aiReading: 'Reading the document…',
  aiExtract: 'Extract entries with AI',
  aiHint: 'Sends this document’s text to your AI provider. You review everything before it is added.',
  aiSetupTip: 'Tip: add a Claude API key in <link>Settings</link> to turn this document’s text into vault entries with AI.',
  entriesMade: { one: '{count} entry created from this document: {titles}', other: '{count} entries created from this document: {titles}' },
  selectHint: 'Select any part of the text below, then choose “Create entry from selection”.',
  noTextTitle: 'No readable text',
  noTextBody: 'This file is stored, but its text could not be read (scanned PDFs and Word files are not read yet).',
  selected: 'Selected: “{text}”',
  createFromSelection: 'Create entry from selection',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "Document" is the same word in French and Dutch.
    title: ['fr', 'nl'],
    // "Name" is the German word too.
    name: ['de'],
  },
};
