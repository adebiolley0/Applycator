import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/sync.ts';

export default {
  serverBusy: 'Il server è occupato. Nuovo tentativo tra poco.',
  notUploaded: { one: '{count} elemento non è stato caricato (troppo grande, o lo spazio di archiviazione è pieno).', other: '{count} elementi non sono stati caricati (troppo grandi, o lo spazio di archiviazione è pieno).' },
  conflictCopyName: 'Dal tuo altro dispositivo',
  conflictCopyNote: 'Questo testo è stato modificato su due dispositivi contemporaneamente. La versione dell’altro dispositivo è conservata qui; ripristinala se è quella che vuoi.',
  googleCancelled: 'L’accesso con Google è stato annullato.',
  googleExpired: 'Quel tentativo di accesso è scaduto. Riprova.',
  googleFailed: 'L’accesso con Google non ha funzionato. Riprova tra un momento.',
  googleEmailUnverified: 'Google non ha confermato l’indirizzo email di quell’account, quindi non può essere usato per accedere.',
  googleEmailNotVouched: 'Quell’account Google usa un indirizzo che non è Gmail né Google Workspace, quindi Google non può garantire a chi appartiene. Crea invece il tuo account con email e password; poi potrai collegare Google in Impostazioni → Account.',
  accountDisabled: 'Questo account è disattivato.',
  googleInUse: 'Quell’account Google consente già l’accesso a un altro account Applycator.',
  googleAlreadyLinked: 'È già collegato un altro account Google. Rimuovilo prima.',
  googleNotConfigured: 'L’accesso con Google non è configurato su questo server.',
  deviceName: '{browser} su {os}',
  browser: 'Browser',
  androidPhone: 'Telefono Android',
} satisfies Translation<typeof en>;
