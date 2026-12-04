import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/document.ts';

export default {
  title: 'Documento',
  added: 'Añadido el {date}',
  name: 'Nombre',
  kind: 'Tipo',
  stillDownloading: 'Este archivo aún se está descargando desde tu otro dispositivo.',
  openOriginal: 'Abrir archivo original',
  downloading: 'Descargando el archivo…',
  delete: 'Eliminar',
  deleteTitle: '¿Eliminar «{name}»?',
  deleteMessage: 'El documento se quita de tu bóveda. Las entradas creadas a partir de él se conservan.',
  aiNothingFound: 'La IA no encontró nada que añadir de este documento.',
  aiReading: 'Leyendo el documento…',
  aiExtract: 'Extraer entradas con IA',
  aiHint: 'Envía el texto de este documento a tu proveedor de IA. Lo revisas todo antes de que se añada.',
  aiSetupTip: 'Consejo: añade una clave de API de Claude en <link>Ajustes</link> para convertir el texto de este documento en entradas de tu bóveda con IA.',
  entriesMade: { one: '{count} entrada creada a partir de este documento: {titles}', other: '{count} entradas creadas a partir de este documento: {titles}' },
  selectHint: 'Selecciona cualquier parte del texto de abajo y elige «Crear entrada con la selección».',
  noTextTitle: 'No hay texto legible',
  noTextBody: 'Este archivo está guardado, pero no se pudo leer su texto (los PDF escaneados y los archivos de Word aún no se leen).',
  selected: 'Seleccionado: «{text}»',
  createFromSelection: 'Crear entrada con la selección',
} satisfies Translation<typeof en>;
