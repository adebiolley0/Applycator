import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  title: 'Applications',
  newApplication: 'New application',
  newShort: 'New',
  overdue: { one: '{count}d overdue', other: '{count}d overdue' },
  today: 'Today',
  tomorrow: 'Tomorrow',
  inDays: { one: 'In {count} day', other: 'In {count} days' },
  stageInterviews: 'Interviews',
  deadlineOn: 'Deadline {date}',
  highPriority: 'High priority',
  emptyTitle: 'No applications yet',
  emptyAction: 'Start your first application',
  emptyBody: 'Paste a job link, and Applycator reads the posting and lists what you need to submit.',
  pipeline: 'Pipeline',
  filterPlaceholder: 'Filter by role, company, location',
  filterLabel: 'Filter applications',
  view: 'View',
  viewList: 'List',
  viewBoard: 'Board',
  viewCompanies: 'Companies',
  filter: 'Filter',
  filterActive: 'Active',
  filterClosed: 'Closed',
  filterAll: 'All',
  noMatch: 'Nothing matches this filter',
  boardEmpty: 'Nothing here',
  applicationCount: { one: '{count} application', other: '{count} applications' },
  needsAttention: 'Needs attention',
  showFewer: 'Show fewer',
  showAll: 'Show all {count}',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  // "Filter" is the everyday word in German and Dutch.
  same: { filter: ['de', 'nl'] },
};
