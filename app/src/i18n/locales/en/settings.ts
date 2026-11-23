import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  onlyOnDevice: 'Only on this device',
  guestCardBody: 'Create an account to keep a safe copy and use Applycator on your phone and your computer. What you have here comes along.',
  searchEverything: 'Search everything',

  // About you
  aboutYou: 'About you',
  aboutYouHint: 'Used in emails and at the top of exported letters.',
  fullName: 'Full name',
  email: 'Email',
  phone: 'Phone',
  address: 'City / address',
  links: 'Links (LinkedIn, GitHub, website)',

  // Reminders
  reminders: 'Reminders',
  followUpDays: 'Follow up after (days since applying, comma-separated)',
  enterDays: 'Enter at least one number of days',
  ghostDays: 'Suggest “Ghosted” after (days without news)',

  // Email templates
  emailTemplates: 'Email templates',
  placeholders: 'Placeholders: {list}',
  subject: 'Subject',
  message: 'Message',
  resetTitle: 'Reset email templates?',
  resetMessage: 'All six templates go back to the original wording.',
  reset: 'Reset',
  resetTemplates: 'Reset templates',

  // This device
  thisDevice: 'This device',
  guestDeviceHint: 'Your data is stored only here. There is no copy: clearing the app’s data or uninstalling it deletes everything.',
  eraseTitle: 'Delete everything on this device?',
  eraseMessage: 'Your vault, applications and drafts will be erased. This cannot be undone.',
  eraseConfirm: 'Delete everything',
  deleteAllData: 'Delete all data',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "Message" is the French word too.
    message: ['fr'],
    // The list names brands; "Links" and "website" are the usual Dutch words.
    links: ['nl'],
  },
};
