import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/document.ts';

export default {
  title: 'Documento',
  added: 'Aggiunto il {date}',
  name: 'Nome',
  kind: 'Tipo',
  stillDownloading: 'Questo file è ancora in download dall’altro tuo dispositivo.',
  openOriginal: 'Apri file originale',
  downloading: 'Download del file…',
  delete: 'Elimina',
  deleteTitle: 'Eliminare «{name}»?',
  deleteMessage: 'Il documento viene rimosso dalla cassaforte. Le voci create a partire da esso restano.',
  aiNothingFound: 'L’IA non ha trovato nulla da aggiungere da questo documento.',
  aiReading: 'Lettura del documento…',
  aiExtract: 'Estrai voci con l’IA',
  aiHint: 'Invia il testo di questo documento al tuo fornitore di IA. Controlli tutto prima che venga aggiunto.',
  aiSetupTip: 'Suggerimento: aggiungi una chiave API di Claude nelle <link>Impostazioni</link> per trasformare il testo di questo documento in voci della tua cassaforte con l’IA.',
  entriesMade: { one: '{count} voce creata da questo documento: {titles}', other: '{count} voci create da questo documento: {titles}' },
  selectHint: 'Seleziona una parte del testo qui sotto, poi scegli «Crea voce dalla selezione».',
  noTextTitle: 'Nessun testo leggibile',
  noTextBody: 'Il file è salvato, ma non è stato possibile leggerne il testo (i PDF scansionati e i file Word non vengono ancora letti).',
  selected: 'Selezionato: «{text}»',
  createFromSelection: 'Crea voce dalla selezione',
} satisfies Translation<typeof en>;
