import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/actions.ts';

export default {
  unknownCompany: 'Unbekanntes Unternehmen',
  untitledRole: 'Stelle ohne Titel',
  sourceCareersPage: 'Karriereseite des Unternehmens',
  submittedVersion: 'Eingereicht',

  created: 'Bewerbung angelegt',
  createdFromSite: 'Bewerbung angelegt (von {site} übernommen)',
  createdFromText: 'Bewerbung angelegt (aus eingefügtem Text)',
  aiAnalysed: 'Anforderungen mit KI analysiert ({found} gefunden, {kept} von deinen behalten)',
  statusChanged: 'Status: {from} → {to}',

  noPostingText: 'Speichere zuerst den Text der Stellenanzeige (Tab „Anzeige“).',
  noReadableText: 'Dieses Dokument enthält keinen lesbaren Text.',
  noMatchableRequirements: 'Markiere zuerst einige Anforderungen als Muss-Kriterium oder Kann-Kriterium.',
  vaultEmpty: 'Dein Tresor ist leer. Füge zuerst Einträge hinzu (oder übernimm sie aus deinem Lebenslauf).',

  aiCost: 'Kosten: etwa {cost} $.',
} satisfies Translation<typeof en>;
