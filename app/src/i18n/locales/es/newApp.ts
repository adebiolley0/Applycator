import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/newApp.ts';

export default {
  title: 'Nueva candidatura',
  theJob: 'El puesto',
  jobLink: 'Enlace del anuncio',
  recognised: 'Reconocido: {ats}',
  jobLinkHint: 'Los enlaces de Greenhouse, Lever y Ashby se leen automáticamente; otras páginas, cuando es posible.',
  alreadyHave: 'Ya tienes una candidatura con este enlace: {title} ({status}).',
  reading: 'Leyendo…',
  readAgain: 'Volver a leer',
  readPosting: 'Leer anuncio',
  hidePaste: 'Ocultar texto pegado',
  showPaste: 'Pegar el texto en su lugar',
  unreachable: 'No se pudo abrir la página del anuncio desde aquí. Pega el texto abajo.',
  readResult: {
    one: 'Leído de {ats}: «{title}». {count} campo del formulario encontrado.',
    other: 'Leído de {ats}: «{title}». {count} campos del formulario encontrados.',
  },
  readResultLocation: {
    one: 'Leído de {ats}: «{title}», {location}. {count} campo del formulario encontrado.',
    other: 'Leído de {ats}: «{title}», {location}. {count} campos del formulario encontrados.',
  },
  untitled: 'sin título',
  jobText: 'Texto del anuncio',
  jobTextPlaceholder: 'Pega aquí la descripción completa del puesto',
  roleTitle: 'Puesto',
  theCompany: 'La empresa',
  companyName: 'Nombre de la empresa',
  existingBefore: 'Empresa ya registrada. Candidaturas anteriores: {list}.',
  existingNone: 'Empresa ya registrada. Sin candidaturas anteriores.',
  website: 'Sitio web de la empresa',
  careersPage: 'Página de empleo',
  create: 'Crear candidatura',
  needed: 'Hacen falta el puesto y el nombre de la empresa.',
} satisfies Translation<typeof en>;
