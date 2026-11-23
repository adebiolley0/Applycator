import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/sync.ts';

export default {
  serverBusy: 'El servidor está ocupado. Se volverá a intentar en breve.',
  notUploaded: { one: '{count} elemento no se pudo subir (demasiado grande, o tu almacenamiento está lleno).', other: '{count} elementos no se pudieron subir (demasiado grandes, o tu almacenamiento está lleno).' },
  conflictCopyName: 'Desde tu otro dispositivo',
  conflictCopyNote: 'Este texto se cambió en dos dispositivos a la vez. La versión del otro dispositivo se guarda aquí; restáurala si es la que quieres.',
  googleCancelled: 'Se canceló el inicio de sesión con Google.',
  googleExpired: 'Ese intento de inicio de sesión ha caducado. Inténtalo de nuevo.',
  googleFailed: 'El inicio de sesión con Google no ha funcionado. Inténtalo de nuevo en un momento.',
  googleEmailUnverified: 'Google no ha confirmado la dirección de correo de esa cuenta, así que no se puede usar para iniciar sesión.',
  googleEmailNotVouched: 'Esa cuenta de Google usa una dirección que no es de Gmail ni de Google Workspace, así que Google no puede garantizar quién es su titular. Crea tu cuenta con correo y contraseña; después podrás conectar Google en Ajustes → Cuenta.',
  accountDisabled: 'Esta cuenta está desactivada.',
  googleInUse: 'Esa cuenta de Google ya sirve para iniciar sesión en otra cuenta de Applycator.',
  googleAlreadyLinked: 'Ya hay otra cuenta de Google conectada. Quítala primero.',
  googleNotConfigured: 'El inicio de sesión con Google no está configurado en este servidor.',
  deviceName: '{browser} en {os}',
  browser: 'Navegador',
  androidPhone: 'Móvil Android',
} satisfies Translation<typeof en>;
