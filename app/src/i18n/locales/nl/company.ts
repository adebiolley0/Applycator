import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/company.ts';

export default {
  title: 'Bedrijf',
  careersOn: 'Carrièresite draait op {ats}',
  applicationCount: { one: '{count} sollicitatie', other: '{count} sollicitaties' },
  name: 'Naam',
  website: 'Website',
  careersPage: 'Carrièrepagina',
  notes: 'Notities: wat ze doen, waarom je interesse hebt, cultuur, nieuws',
  openWebsite: 'Website openen',
  openCareers: 'Carrièrepagina openen',
  applicationsHeading: 'Sollicitaties · {count}',
  created: 'Aangemaakt op {date}',
  createdReached: 'Aangemaakt op {date} · bereikt: {status}',
  peopleHeading: 'Personen · {count}',
  noContacts: 'Voeg contacten toe via het tabblad Personen van een sollicitatie.',
  deleteTitle: '{name} verwijderen?',
  deleteBody: 'De contacten worden ook verwijderd.',
  delete: 'Verwijderen',
  deleteCompany: 'Bedrijf verwijderen',
} satisfies Translation<typeof en>;
