import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  // Written into new data, in the language in use at that moment.
  unknownCompany: 'Unknown company',
  untitledRole: 'Untitled role',
  sourceCareersPage: 'Company careers page',
  submittedVersion: 'Submitted',

  // Timeline lines.
  created: 'Application created',
  createdFromSite: 'Application created (read from {site})',
  createdFromText: 'Application created (from pasted text)',
  aiAnalysed: 'Requirements analysed with AI ({found} found, {kept} of yours kept)',
  statusChanged: 'Status: {from} → {to}',

  // Errors shown on the screens.
  noPostingText: 'Save the job posting text first (Posting tab).',
  noReadableText: 'This document has no readable text.',
  noMatchableRequirements: 'Mark some requirements as must-have or nice-to-have first.',
  vaultEmpty: 'Your vault is empty. Add entries (or extract them from your CV) first.',

  // Added after an AI result; {cost} is a number of US dollars.
  aiCost: 'Cost: about ${cost}.',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  // "Status" is the German and Dutch word too.
  same: { statusChanged: ['de', 'nl'] },
};
