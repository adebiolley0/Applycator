import type { Translation } from '../../../shared/i18n/check.ts';
import type en from './en.ts';

export default {
  'error.signInToContinue': 'Inicia sesión para continuar.',
  'error.notAllowed': 'No está permitido.',
  'error.notFound': 'No se ha encontrado.',
  'error.invalidInput': 'Falta información o parte de lo enviado no es válido.',
  'error.badRequest': 'No se ha podido entender la solicitud.',
  'error.tooLarge': 'Es demasiado grande para enviarlo en una sola solicitud.',
  'error.tooManyRequests': 'Demasiadas solicitudes. Espera un momento y vuelve a intentarlo.',
  'error.internal': 'Algo ha fallado en el servidor.',
  'error.notFromWebApp': 'Esta solicitud no procede de la app web de Applycator.',
  'error.invalidCredentials': 'El correo electrónico o la contraseña no son correctos.',
  'error.invalidCode': 'El código no es correcto o ha caducado. Pide uno nuevo y vuelve a intentarlo.',
  'error.registrationClosed': 'Ahora mismo no se pueden crear cuentas nuevas en este servidor.',
  'error.accountLocked': 'Demasiados intentos fallidos. Espera un poco y vuelve a intentarlo, o restablece tu contraseña.',
  'error.accountLockedShort': 'Demasiados intentos fallidos. Espera un poco y vuelve a intentarlo.',
  'error.accountDisabled': 'Esta cuenta está desactivada.',
  'error.accountDisabledContact': 'Esta cuenta está desactivada. Ponte en contacto con quien gestiona este servidor.',
  'error.emailNotVerified': 'Primero confirma tu dirección de correo. Te hemos enviado un código.',
  'error.sessionExpired': 'Tu sesión ha terminado. Vuelve a iniciar sesión.',
  'error.enterPassword': 'Escribe tu contraseña para continuar.',
  'error.wrongPassword': 'Esa contraseña no es correcta.',
  'error.reauthRecent': 'Por tu seguridad, cierra sesión y vuelve a iniciarla; después inténtalo de nuevo antes de {minutes} minutos.',
  'error.sameEmail': 'Esa ya es tu dirección de correo.',
  'error.deviceNotSignedIn': 'Ese dispositivo no tiene la sesión iniciada.',
  'error.fileEmpty': 'El archivo está vacío.',
  'error.fileTooLarge': 'Los archivos pueden ocupar como máximo {size} MB.',
  'error.fileConflict': 'Ya hay otro archivo guardado para este registro.',
  'error.quotaExceeded': 'Tu almacenamiento de archivos está lleno. Elimina los documentos que ya no necesites.',
  'error.fileMissing': 'Este archivo no está en el servidor.',
  'error.unknownWebAddress': 'Dirección de la app web desconocida.',
  'error.googleAttemptExpired': 'Este intento de inicio de sesión ha caducado. Vuelve a intentarlo.',
  'error.googleNotConfigured': 'El inicio de sesión con Google no está configurado en este servidor.',
  'error.setPasswordFirst': 'Primero crea una contraseña; si no, ya no podrías iniciar sesión.',

  'field.validEmail': 'Escribe una dirección de correo válida.',
  'field.acceptTerms': 'Acepta las condiciones para continuar.',
  'field.typeDelete': 'Escribe DELETE para confirmar.',
  'field.sha256': 'Se esperaba un valor SHA-256 en base64url',
  'field.locale': 'Elige uno de los idiomas disponibles.',

  'password.tooShort': 'Usa al menos {min} caracteres.',
  'password.tooLong': 'Usa como máximo {max} caracteres.',
  'password.common': 'Esta contraseña es demasiado común. Elige una más difícil de adivinar.',
  'password.repeated': 'No uses un solo carácter repetido.',
  'password.isEmail': 'No uses tu dirección de correo como contraseña.',
  'password.isName': 'No uses tu nombre como contraseña.',

  'page.linkExpired': 'Este enlace de inicio de sesión ha caducado o ya se ha usado. Vuelve a Applycator e inténtalo de nuevo.',

  'device.unknown': 'Dispositivo desconocido',
  'device.browserOn': '{browser} en {os}',

  'activity.signup': 'Cuenta creada',
  'activity.email_verified': 'Dirección de correo confirmada',
  'activity.login': 'Sesión iniciada',
  'activity.login_failed': 'Intento de inicio de sesión fallido',
  'activity.login_locked': 'Inicio de sesión bloqueado temporalmente tras varios fallos',
  'activity.logout': 'Sesión cerrada',
  'activity.session_revoked': 'Se ha cerrado la sesión de un dispositivo',
  'activity.sessions_revoked_all': 'Se ha cerrado la sesión en todos los demás dispositivos',
  'activity.refresh_reuse_detected': 'Un token de inicio de sesión se usó dos veces; se ha cerrado la sesión de ese dispositivo',
  'activity.password_changed': 'Contraseña cambiada',
  'activity.password_set': 'Contraseña añadida',
  'activity.password_reset_requested': 'Restablecimiento de contraseña solicitado',
  'activity.password_reset': 'Contraseña restablecida con un código enviado por correo',
  'activity.email_change_requested': 'Cambio de correo solicitado',
  'activity.email_changed': 'Dirección de correo cambiada',
  'activity.google_login': 'Sesión iniciada con Google',
  'activity.google_linked': 'Inicio de sesión con Google añadido',
  'activity.google_unlinked': 'Inicio de sesión con Google eliminado',
  'activity.account_recovered_via_google': 'Contraseña sin confirmar eliminada tras iniciar sesión con Google',
  'activity.profile_updated': 'Perfil actualizado',
  'activity.export': 'Exportación de datos descargada',
  'activity.account_deleted': 'Cuenta eliminada',
  'activity.admin_disabled': 'Cuenta desactivada por el administrador',
  'activity.admin_enabled': 'Cuenta reactivada por el administrador',
  'activity.admin_sessions_revoked': 'El administrador ha cerrado la sesión en todos los dispositivos',
  'activity.admin_verified': 'Correo confirmado por el administrador',

  'mail.codeFooter': 'Si no has sido tú, puedes ignorar este mensaje. Nadie puede entrar en tu cuenta sin el código.',
  'mail.alertFooter': 'Si no has sido tú, cambia tu contraseña ahora y cierra sesión en tus otros dispositivos en Ajustes → Cuenta.',
  'mail.codeExpiry': 'Es válido durante {minutes} minutos.',

  'mail.verifySubject': '{code} es tu código de Applycator',
  'mail.verifyIntro': 'Te damos la bienvenida a Applycator.\n\nEscribe este código en la app para confirmar tu dirección de correo:',

  'mail.alreadyRegisteredSubject': 'Ya tienes una cuenta de Applycator',
  'mail.alreadyRegisteredText':
    'Alguien (probablemente tú) ha intentado crear una cuenta de Applycator con esta dirección, pero ya existe una.\n\nInicia sesión con tu contraseña o elige «¿Has olvidado tu contraseña?» en la pantalla de inicio de sesión para crear una nueva.',

  'mail.resetSubject': '{code} es tu código de Applycator para restablecer la contraseña',
  'mail.resetIntro': 'Escribe este código en la app para elegir una contraseña nueva:',
  'mail.resetExpiry': 'Es válido durante {minutes} minutos y solo se puede usar una vez.',

  'mail.passwordChangedSubject': 'Se ha cambiado tu contraseña de Applycator',
  'mail.passwordChangedText': 'Se acaba de cambiar la contraseña de tu cuenta de Applycator y se ha cerrado la sesión en tus otros dispositivos.',

  'mail.changeEmailSubject': '{code} confirma tu nuevo correo de Applycator',
  'mail.changeEmailIntro': 'Escribe este código en la app para usar esta dirección en tu cuenta de Applycator:',

  'mail.emailChangedSubject': 'Se ha cambiado tu dirección de correo de Applycator',
  'mail.emailChangedText': 'La dirección de correo de tu cuenta de Applycator se ha cambiado a {newEmail}. Esta dirección ya no sirve para iniciar sesión.',

  'mail.newSignInSubject': 'Nuevo inicio de sesión en tu cuenta de Applycator',
  'mail.newSignInText': 'Se acaba de iniciar sesión con tu cuenta en un dispositivo nuevo: {device} ({method}).',
  'mail.unknownDevice': 'dispositivo desconocido',
  'mail.methodPassword': 'contraseña',
  'mail.methodEmailCode': 'código por correo',
  'mail.methodGoogle': 'Google',

  'mail.googleLinkedSubject': 'Se ha añadido el inicio de sesión con Google a tu cuenta de Applycator',
  'mail.googleLinkedText': 'Ahora puedes iniciar sesión en Applycator con la cuenta de Google {googleEmail}.',

  'mail.googleUnlinkedSubject': 'Se ha quitado el inicio de sesión con Google de tu cuenta de Applycator',
  'mail.googleUnlinkedText': 'Se ha quitado el inicio de sesión con Google de tu cuenta de Applycator. Usa tu dirección de correo y tu contraseña para iniciar sesión.',

  'mail.accountDeletedSubject': 'Se ha eliminado tu cuenta de Applycator',
  'mail.accountDeletedText':
    'Se han eliminado tu cuenta de Applycator y todo lo que guardaba en nuestro servidor (candidaturas, bóveda, documentos). No se puede deshacer.\n\nLos datos que aún estén en tus propios dispositivos se borrarán al cerrar sesión en ellos.',

  'export.readme': `Exportación de datos de Applycator
==================================

Este archivo contiene todo lo que el servidor de Applycator guarda de tu cuenta.

account.json     Tu perfil, tus métodos de inicio de sesión, las condiciones que aceptaste y tus dispositivos con sesión iniciada.
activity.json    Eventos de seguridad de tu cuenta (inicios de sesión, cambios de contraseña...).
data/*.json      Tus datos, un archivo por tipo (candidaturas, entradas de la bóveda, borradores...).
files/           Los documentos y adjuntos que subiste, tal como los subiste.

Los archivos JSON son texto plano: puedes abrirlos con cualquier editor o importarlos en otro sitio.
No se incluyen: tu contraseña (el servidor solo guarda un hash irreversible) ni las claves de API
de los proveedores de IA (nunca salen de tus dispositivos).
`,
} satisfies Translation<typeof en>;
