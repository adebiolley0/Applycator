import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/company.ts';

export default {
  title: 'Azienda',
  careersOn: 'Sito carriere su {ats}',
  applicationCount: { one: '{count} candidatura', other: '{count} candidature' },
  name: 'Nome',
  website: 'Sito web',
  careersPage: 'Pagina carriere',
  notes: 'Note: di cosa si occupano, perché ti interessa, cultura, notizie',
  openWebsite: 'Apri sito web',
  openCareers: 'Apri pagina carriere',
  applicationsHeading: 'Candidature · {count}',
  created: 'Creata il {date}',
  createdReached: 'Creata il {date} · arrivata a {status}',
  peopleHeading: 'Persone · {count}',
  noContacts: 'Aggiungi contatti dalla scheda Persone di una candidatura.',
  deleteTitle: 'Eliminare {name}?',
  deleteBody: 'Verranno eliminati anche i suoi contatti.',
  delete: 'Elimina',
  deleteCompany: 'Elimina azienda',
} satisfies Translation<typeof en>;
