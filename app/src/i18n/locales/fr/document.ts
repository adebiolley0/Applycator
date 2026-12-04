import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/document.ts';

export default {
  title: 'Document',
  added: 'Ajouté le {date}',
  name: 'Nom',
  kind: 'Type',
  stillDownloading: 'Ce fichier est encore en cours de téléchargement depuis votre autre appareil.',
  openOriginal: 'Ouvrir le fichier d’origine',
  downloading: 'Téléchargement du fichier…',
  delete: 'Supprimer',
  deleteTitle: 'Supprimer «\u00a0{name}\u00a0»\u00a0?',
  deleteMessage: 'Le document est retiré de votre coffre. Les fiches créées à partir de lui sont conservées.',
  aiNothingFound: 'L’IA n’a rien trouvé à ajouter dans ce document.',
  aiReading: 'Lecture du document…',
  aiExtract: 'Extraire des fiches avec l’IA',
  aiHint: 'Envoie le texte de ce document à votre fournisseur d’IA. Vous vérifiez tout avant l’ajout.',
  aiSetupTip: 'Astuce : ajoutez une clé d’API Claude dans les <link>Paramètres</link> pour transformer le texte de ce document en fiches du coffre avec l’IA.',
  entriesMade: { one: '{count} fiche créée à partir de ce document\u00a0: {titles}', other: '{count} fiches créées à partir de ce document\u00a0: {titles}' },
  selectHint: 'Sélectionnez une partie du texte ci-dessous, puis choisissez «\u00a0Créer une fiche à partir de la sélection\u00a0».',
  noTextTitle: 'Aucun texte lisible',
  noTextBody: 'Ce fichier est enregistré, mais son texte n’a pas pu être lu (les PDF scannés et les fichiers Word ne sont pas encore lus).',
  selected: 'Sélection\u00a0: «\u00a0{text}\u00a0»',
  createFromSelection: 'Créer une fiche à partir de la sélection',
} satisfies Translation<typeof en>;
