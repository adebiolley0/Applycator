import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/newApp.ts';

export default {
  title: 'Neue Bewerbung',
  theJob: 'Die Stelle',
  jobLink: 'Link zur Stellenanzeige',
  recognised: 'Erkannt: {ats}',
  jobLinkHint: 'Links von Greenhouse, Lever und Ashby werden automatisch gelesen, andere Seiten wenn möglich.',
  alreadyHave: 'Für diesen Link hast du schon eine Bewerbung: {title} ({status}).',
  reading: 'Wird gelesen…',
  readAgain: 'Erneut lesen',
  readPosting: 'Stellenanzeige lesen',
  hidePaste: 'Eingefügten Text ausblenden',
  showPaste: 'Stattdessen Text einfügen',
  unreachable: 'Die Stellenseite ist von hier aus nicht erreichbar. Füge den Text stattdessen unten ein.',
  readResult: { one: 'Gelesen von {ats}: „{title}“. {count} Formularfeld gefunden.', other: 'Gelesen von {ats}: „{title}“. {count} Formularfelder gefunden.' },
  readResultLocation: {
    one: 'Gelesen von {ats}: „{title}“, {location}. {count} Formularfeld gefunden.',
    other: 'Gelesen von {ats}: „{title}“, {location}. {count} Formularfelder gefunden.',
  },
  untitled: 'ohne Titel',
  jobText: 'Anzeigentext',
  jobTextPlaceholder: 'Füge hier die vollständige Stellenbeschreibung ein',
  roleTitle: 'Stellenbezeichnung',
  theCompany: 'Das Unternehmen',
  companyName: 'Unternehmensname',
  existingBefore: 'Bekanntes Unternehmen. Hier hast du dich schon beworben: {list}.',
  existingNone: 'Bekanntes Unternehmen. Noch keine früheren Bewerbungen.',
  website: 'Unternehmenswebsite',
  careersPage: 'Karriereseite',
  create: 'Bewerbung anlegen',
  needed: 'Stellenbezeichnung und Unternehmensname sind erforderlich.',
} satisfies Translation<typeof en>;
