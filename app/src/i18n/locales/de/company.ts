import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/company.ts';

export default {
  title: 'Unternehmen',
  careersOn: 'Karriereseite läuft auf {ats}',
  applicationCount: { one: '{count} Bewerbung', other: '{count} Bewerbungen' },
  name: 'Name',
  website: 'Website',
  careersPage: 'Karriereseite',
  notes: 'Notizen: was sie machen, warum es dich reizt, Kultur, Neuigkeiten',
  openWebsite: 'Website öffnen',
  openCareers: 'Karriereseite öffnen',
  applicationsHeading: 'Bewerbungen · {count}',
  created: 'Angelegt am {date}',
  createdReached: 'Angelegt am {date} · erreicht: {status}',
  peopleHeading: 'Personen · {count}',
  noContacts: 'Füge Kontakte im Tab „Personen“ einer Bewerbung hinzu.',
  deleteTitle: '{name} löschen?',
  deleteBody: 'Die zugehörigen Kontakte werden ebenfalls gelöscht.',
  delete: 'Löschen',
  deleteCompany: 'Unternehmen löschen',
} satisfies Translation<typeof en>;
