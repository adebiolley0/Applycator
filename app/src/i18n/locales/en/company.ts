import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  title: 'Company',
  careersOn: 'Careers site runs on {ats}',
  applicationCount: { one: '{count} application', other: '{count} applications' },
  name: 'Name',
  website: 'Website',
  careersPage: 'Careers page',
  notes: "Notes: what they do, why you're interested, culture, news",
  openWebsite: 'Open website',
  openCareers: 'Open careers page',
  applicationsHeading: 'Applications · {count}',
  created: 'Created {date}',
  createdReached: 'Created {date} · reached {status}',
  peopleHeading: 'People · {count}',
  noContacts: 'Add contacts from an application’s People tab.',
  deleteTitle: 'Delete {name}?',
  deleteBody: 'Its contacts are deleted too.',
  delete: 'Delete',
  deleteCompany: 'Delete company',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "Name" is the German word too.
    name: ['de'],
    // "Website" is the everyday word in German and Dutch.
    website: ['de', 'nl'],
  },
};
