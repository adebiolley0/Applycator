import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/company.ts';

export default {
  title: 'Entreprise',
  careersOn: 'Site carrières sous {ats}',
  applicationCount: { one: '{count} candidature', other: '{count} candidatures' },
  name: 'Nom',
  website: 'Site web',
  careersPage: 'Page carrières',
  notes: 'Notes : activité, ce qui vous attire, culture, actualités',
  openWebsite: 'Ouvrir le site',
  openCareers: 'Ouvrir la page carrières',
  applicationsHeading: 'Candidatures · {count}',
  created: 'Créée le {date}',
  createdReached: 'Créée le {date} · étape atteinte : {status}',
  peopleHeading: 'Contacts · {count}',
  noContacts: 'Ajoutez des contacts depuis l’onglet Contacts d’une candidature.',
  deleteTitle: 'Supprimer {name} ?',
  deleteBody: 'Ses contacts seront aussi supprimés.',
  delete: 'Supprimer',
  deleteCompany: 'Supprimer l’entreprise',
} satisfies Translation<typeof en>;
