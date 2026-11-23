import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/actions.ts';

export default {
  unknownCompany: 'Empresa desconocida',
  untitledRole: 'Puesto sin título',
  sourceCareersPage: 'Página de empleo de la empresa',
  submittedVersion: 'Enviada',

  created: 'Candidatura creada',
  createdFromSite: 'Candidatura creada (leída de {site})',
  createdFromText: 'Candidatura creada (a partir de texto pegado)',
  aiAnalysed: 'Requisitos analizados con IA ({found} encontrados, {kept} de los tuyos conservados)',
  statusChanged: 'Estado: {from} → {to}',

  noPostingText: 'Guarda primero el texto del anuncio (pestaña Anuncio).',
  noReadableText: 'Este documento no tiene texto legible.',
  noMatchableRequirements: 'Marca primero algunos requisitos como imprescindibles o deseables.',
  vaultEmpty: 'Tu bóveda está vacía. Añade primero entradas (o extráelas de tu CV).',

  aiCost: 'Coste: unos {cost} $.',
} satisfies Translation<typeof en>;
