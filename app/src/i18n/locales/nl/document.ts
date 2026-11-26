import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/document.ts';

export default {
  title: 'Document',
  added: 'Toegevoegd op {date}',
  name: 'Naam',
  kind: 'Soort',
  stillDownloading: 'Dit bestand wordt nog gedownload van je andere apparaat.',
  openOriginal: 'Origineel bestand openen',
  downloading: 'Bestand downloaden…',
  delete: 'Verwijderen',
  deleteTitle: '‘{name}’ verwijderen?',
  deleteMessage: 'Het document wordt uit je kluis verwijderd. Items die ervan zijn gemaakt, blijven bewaard.',
  aiNothingFound: 'De AI heeft in dit document niets gevonden om toe te voegen.',
  aiReading: 'Document lezen…',
  aiExtract: 'Items extraheren met AI',
  aiHint: 'Stuurt de tekst van dit document naar je AI-aanbieder. Je controleert alles voordat het wordt toegevoegd.',
  aiSetupTip: 'Tip: voeg een Claude-API-sleutel toe in <link>Instellingen</link> om met AI items voor je kluis uit de tekst van dit document te halen.',
  entriesMade: { one: '{count} item gemaakt van dit document: {titles}', other: '{count} items gemaakt van dit document: {titles}' },
  selectHint: 'Selecteer een deel van de tekst hieronder en kies dan ‘Item maken van selectie’.',
  noTextTitle: 'Geen leesbare tekst',
  noTextBody: 'Dit bestand is opgeslagen, maar de tekst kon niet worden gelezen (gescande pdf’s en Word-bestanden worden nog niet gelezen).',
  selected: 'Geselecteerd: ‘{text}’',
  createFromSelection: 'Item maken van selectie',
} satisfies Translation<typeof en>;
