import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/errors.ts';

export default {
  offline: 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.',
  noServer: 'Introduce primero la dirección de tu servidor de Applycator.',
  locked: { one: 'Demasiados intentos fallidos. Vuelve a intentarlo en {count} minuto o restablece tu contraseña.', other: 'Demasiados intentos fallidos. Vuelve a intentarlo en {count} minutos o restablece tu contraseña.' },
  rateLimited: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
  sessionEnded: 'Tu sesión ha terminado. Vuelve a iniciar sesión.',
  generic: 'Algo salió mal. Inténtalo de nuevo.',
} satisfies Translation<typeof en>;
