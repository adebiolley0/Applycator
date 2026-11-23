import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/actions.ts';

export default {
  unknownCompany: 'Azienda sconosciuta',
  untitledRole: 'Ruolo senza titolo',
  sourceCareersPage: 'Pagina carriere dell’azienda',
  submittedVersion: 'Inviata',

  created: 'Candidatura creata',
  createdFromSite: 'Candidatura creata (letta da {site})',
  createdFromText: 'Candidatura creata (da testo incollato)',
  aiAnalysed: 'Requisiti analizzati con l’IA ({found} trovati, {kept} dei tuoi mantenuti)',
  statusChanged: 'Stato: {from} → {to}',

  noPostingText: 'Salva prima il testo dell’annuncio (scheda Annuncio).',
  noReadableText: 'Questo documento non contiene testo leggibile.',
  noMatchableRequirements: 'Segna prima alcuni requisiti come indispensabili o preferenziali.',
  vaultEmpty: 'La tua cassaforte è vuota. Aggiungi prima delle voci (o estraile dal tuo CV).',

  aiCost: 'Costo: circa {cost} $.',
} satisfies Translation<typeof en>;
