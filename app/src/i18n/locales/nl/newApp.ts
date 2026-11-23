import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/newApp.ts';

export default {
  title: 'Nieuwe sollicitatie',
  theJob: 'De functie',
  jobLink: 'Link naar de vacature',
  recognised: 'Herkend: {ats}',
  jobLinkHint: 'Links van Greenhouse, Lever en Ashby worden automatisch gelezen; andere pagina’s als het lukt.',
  alreadyHave: 'Je hebt al een sollicitatie voor deze link: {title} ({status}).',
  reading: 'Lezen…',
  readAgain: 'Opnieuw lezen',
  readPosting: 'Vacature lezen',
  hidePaste: 'Geplakte tekst verbergen',
  showPaste: 'Liever de tekst plakken',
  unreachable: 'De vacaturepagina is vanaf hier niet bereikbaar. Plak de tekst hieronder.',
  readResult: { one: 'Gelezen van {ats}: ‘{title}’. {count} formulierveld gevonden.', other: 'Gelezen van {ats}: ‘{title}’. {count} formuliervelden gevonden.' },
  readResultLocation: {
    one: 'Gelezen van {ats}: ‘{title}’, {location}. {count} formulierveld gevonden.',
    other: 'Gelezen van {ats}: ‘{title}’, {location}. {count} formuliervelden gevonden.',
  },
  untitled: 'zonder titel',
  jobText: 'Vacaturetekst',
  jobTextPlaceholder: 'Plak hier de volledige functieomschrijving',
  roleTitle: 'Functietitel',
  theCompany: 'Het bedrijf',
  companyName: 'Bedrijfsnaam',
  existingBefore: 'Bekend bedrijf. Je solliciteerde hier eerder: {list}.',
  existingNone: 'Bekend bedrijf. Geen eerdere sollicitaties.',
  website: 'Website van het bedrijf',
  careersPage: 'Carrièrepagina',
  create: 'Sollicitatie aanmaken',
  needed: 'Een functietitel en een bedrijfsnaam zijn nodig.',
} satisfies Translation<typeof en>;
