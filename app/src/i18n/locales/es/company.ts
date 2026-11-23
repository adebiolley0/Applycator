import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/company.ts';

export default {
  title: 'Empresa',
  careersOn: 'Portal de empleo en {ats}',
  applicationCount: { one: '{count} candidatura', other: '{count} candidaturas' },
  name: 'Nombre',
  website: 'Sitio web',
  careersPage: 'Página de empleo',
  notes: 'Notas: a qué se dedican, por qué te interesa, cultura, noticias',
  openWebsite: 'Abrir sitio web',
  openCareers: 'Abrir página de empleo',
  applicationsHeading: 'Candidaturas · {count}',
  created: 'Creada el {date}',
  createdReached: 'Creada el {date} · llegó a {status}',
  peopleHeading: 'Personas · {count}',
  noContacts: 'Añade contactos desde la pestaña Personas de una candidatura.',
  deleteTitle: '¿Eliminar {name}?',
  deleteBody: 'También se eliminarán sus contactos.',
  delete: 'Eliminar',
  deleteCompany: 'Eliminar empresa',
} satisfies Translation<typeof en>;
