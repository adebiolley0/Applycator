import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/actions.ts';

export default {
  unknownCompany: 'Onbekend bedrijf',
  untitledRole: 'Functie zonder titel',
  sourceCareersPage: 'Vacaturesite van het bedrijf',
  submittedVersion: 'Ingediend',

  created: 'Sollicitatie aangemaakt',
  createdFromSite: 'Sollicitatie aangemaakt (gelezen van {site})',
  createdFromText: 'Sollicitatie aangemaakt (uit geplakte tekst)',
  aiAnalysed: 'Eisen geanalyseerd met AI ({found} gevonden, {kept} van jou behouden)',
  statusChanged: 'Status: {from} → {to}',

  noPostingText: 'Sla eerst de tekst van de vacature op (tabblad Vacature).',
  noReadableText: 'Dit document bevat geen leesbare tekst.',
  noMatchableRequirements: 'Markeer eerst een aantal eisen als vereist of pluspunt.',
  vaultEmpty: 'Je kluis is leeg. Voeg eerst items toe (of haal ze uit je cv).',

  aiCost: 'Kosten: ongeveer $ {cost}.',
} satisfies Translation<typeof en>;
