import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/document.ts';

export default {
  title: 'Dokument',
  added: 'Hinzugefügt am {date}',
  name: 'Name',
  kind: 'Art',
  stillDownloading: 'Diese Datei wird noch von deinem anderen Gerät heruntergeladen.',
  openOriginal: 'Originaldatei öffnen',
  downloading: 'Datei wird heruntergeladen…',
  delete: 'Löschen',
  deleteTitle: '„{name}“ löschen?',
  deleteMessage: 'Das Dokument wird aus deinem Tresor entfernt. Daraus erstellte Einträge bleiben erhalten.',
  aiNothingFound: 'Die KI hat in diesem Dokument nichts zum Hinzufügen gefunden.',
  aiReading: 'Dokument wird gelesen…',
  aiExtract: 'Einträge mit KI extrahieren',
  aiHint: 'Sendet den Text dieses Dokuments an deinen KI-Anbieter. Du prüfst alles, bevor es hinzugefügt wird.',
  aiSetupTip: 'Tipp: Hinterlege einen Claude-API-Schlüssel in den <link>Einstellungen</link>, um aus dem Text dieses Dokuments mit KI Einträge für deinen Tresor zu machen.',
  entriesMade: { one: '{count} Eintrag aus diesem Dokument erstellt: {titles}', other: '{count} Einträge aus diesem Dokument erstellt: {titles}' },
  selectHint: 'Markiere einen Teil des Textes unten und wähle dann „Eintrag aus Auswahl erstellen“.',
  noTextTitle: 'Kein lesbarer Text',
  noTextBody: 'Die Datei ist gespeichert, aber ihr Text konnte nicht gelesen werden (gescannte PDFs und Word-Dateien werden noch nicht gelesen).',
  selected: 'Ausgewählt: „{text}“',
  createFromSelection: 'Eintrag aus Auswahl erstellen',
} satisfies Translation<typeof en>;
