import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/newApp.ts';

export default {
  title: 'Nuova candidatura',
  theJob: 'La posizione',
  jobLink: 'Link dell’annuncio',
  recognised: 'Riconosciuto: {ats}',
  jobLinkHint: 'I link di Greenhouse, Lever e Ashby vengono letti in automatico; le altre pagine quando possibile.',
  alreadyHave: 'Hai già una candidatura per questo link: {title} ({status}).',
  reading: 'Lettura…',
  readAgain: 'Rileggi',
  readPosting: 'Leggi annuncio',
  hidePaste: 'Nascondi testo incollato',
  showPaste: 'Incolla invece il testo',
  unreachable: 'Impossibile raggiungere la pagina dell’annuncio da qui. Incolla il testo qui sotto.',
  readResult: { one: 'Letto da {ats}: «{title}». {count} campo del modulo trovato.', other: 'Letto da {ats}: «{title}». {count} campi del modulo trovati.' },
  readResultLocation: {
    one: 'Letto da {ats}: «{title}», {location}. {count} campo del modulo trovato.',
    other: 'Letto da {ats}: «{title}», {location}. {count} campi del modulo trovati.',
  },
  untitled: 'senza titolo',
  jobText: 'Testo dell’annuncio',
  jobTextPlaceholder: 'Incolla qui la descrizione completa del ruolo',
  roleTitle: 'Ruolo',
  theCompany: 'L’azienda',
  companyName: 'Nome dell’azienda',
  existingBefore: 'Azienda già presente. Candidature precedenti: {list}.',
  existingNone: 'Azienda già presente. Nessuna candidatura precedente.',
  website: 'Sito dell’azienda',
  careersPage: 'Pagina carriere',
  create: 'Crea candidatura',
  needed: 'Servono il ruolo e il nome dell’azienda.',
} satisfies Translation<typeof en>;
