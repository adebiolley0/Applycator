import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  // Tasks
  newTaskPlaceholder: 'e.g. Ask Alex for a referral',
  newTaskLabel: 'New task',
  dueDate: 'Due date',
  addTask: 'Add task',
  tasksEmptyTitle: 'No tasks',
  tasksEmptyBody: 'Your own to-dos for this application, with optional due dates.',
  due: 'Due {date}',
  deleteTask: 'Delete task',
  // Notes
  notePlaceholder: 'Write a note…',
  newNoteLabel: 'New note',
  addNote: 'Add note',
  notesEmptyTitle: 'No notes yet',
  deleteNote: 'Delete note',
  deleteNoteTitle: 'Delete this note?',
  delete: 'Delete',
  // People
  peopleEmptyTitle: 'No contacts yet',
  peopleEmptyBody: 'Recruiters, hiring managers, people who referred you. Contacts are shared across this company’s applications.',
  unnamed: 'Unnamed',
  addContact: 'Add contact',
  contact: 'Contact',
  name: 'Name',
  role: 'Role',
  rolePlaceholder: 'Recruiter, hiring manager…',
  email: 'Email',
  notes: 'Notes',
  save: 'Save',
  deleteContactTitle: 'Delete this contact?',
  // Files and links
  filesEmptyTitle: 'No files or links yet',
  filesEmptyBody: 'Keep anything related to this application here: files you sent, research links, the take-home brief.',
  stillDownloading: 'This file is still downloading from your other device.',
  kindLink: 'Link',
  kindFile: 'File',
  kindFileDownloading: 'File · downloading…',
  resourceMeta: '{kind} · added {date}',
  deleteResource: 'Delete {name}',
  deleteResourceTitle: 'Delete “{name}”?',
  addLinkTitle: 'Add a link',
  link: 'Link',
  labelOptional: 'Label (optional)',
  addLink: 'Add link',
  addFiles: 'Add files',
  // Timeline
  timelineEmpty: 'Nothing has happened yet',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "Contact" and "Notes" are the French words too; "Name" is German.
    contact: ['fr'],
    notes: ['fr'],
    name: ['de'],
    // "Link" is the everyday word in German, Dutch and Italian; "File" in Italian.
    link: ['de', 'nl', 'it'],
    kindLink: ['de', 'nl', 'it'],
    kindFile: ['it'],
  },
};
