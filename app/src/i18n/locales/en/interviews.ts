import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  outcomePending: 'Pending',
  outcomePassed: 'Passed',
  outcomeRejected: 'Rejected',
  emptyTitle: 'No interviews yet',
  emptyBody: 'Add each round here: schedule, preparation, the questions you were asked, and your debrief.',
  roundTitle: 'Round {number}: {type}',
  notScheduled: 'Not scheduled',
  prepProgress: 'prep {done}/{total}',
  debriefWritten: 'debrief written',
  addInterview: 'Add interview',
  interview: 'Interview',
  loggedAdded: 'Interview added: {type}',
  loggedAddedOn: 'Interview added: {type} on {date}',
  loggedPending: 'Interview {type}: pending',
  loggedPassed: 'Interview {type}: passed',
  loggedRejected: 'Interview {type}: rejected',
  type: 'Type',
  dateTime: 'Date and time',
  duration: 'Duration (minutes)',
  where: 'Where (address or video link)',
  interviewers: 'Interviewers',
  interviewersPlaceholder: 'Names and roles',
  preparation: 'Preparation',
  remove: 'Remove',
  newPrepLabel: 'New preparation item',
  prepPlaceholder: 'Topic to review, story to prepare, question to ask…',
  add: 'Add',
  afterTitle: 'After the interview',
  questionsLabel: 'Questions you were asked (one per line)',
  questionsHint: 'These are collected in Search, across all your interviews.',
  debriefLabel: "Debrief: what went well, what didn't, what you promised",
  howDidItGo: 'How did it go?',
  notRated: 'Not rated',
  outcome: 'Outcome',
  thankYouSent: 'Thank-you note sent',
  writeThankYou: 'Write thank-you email',
  save: 'Save',
  deleteTitle: 'Delete this interview?',
  deleteMessage: 'Its preparation notes, questions and debrief are deleted too.',
  delete: 'Delete',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  // "Note" here is the thank-you message itself, not the app's Notes; languages say "message".
  glossary: { thankYouSent: ['note'] },
  // "Type" is the usual French word for it.
  same: { type: ['fr'] },
};
