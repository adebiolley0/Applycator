import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/sync.ts';

export default {
  serverBusy: 'Der Server ist ausgelastet. Gleich wird es erneut versucht.',
  notUploaded: { one: '{count} Element konnte nicht hochgeladen werden (zu groß, oder dein Speicher ist voll).', other: '{count} Elemente konnten nicht hochgeladen werden (zu groß, oder dein Speicher ist voll).' },
  conflictCopyName: 'Von deinem anderen Gerät',
  conflictCopyNote: 'Dieser Text wurde gleichzeitig auf zwei Geräten geändert. Die Version des anderen Geräts ist hier aufbewahrt; stelle sie wieder her, wenn du sie willst.',
  googleCancelled: 'Die Anmeldung mit Google wurde abgebrochen.',
  googleExpired: 'Dieser Anmeldeversuch ist abgelaufen. Bitte versuche es noch einmal.',
  googleFailed: 'Die Anmeldung mit Google hat nicht geklappt. Bitte versuche es gleich noch einmal.',
  googleEmailUnverified: 'Google hat die E-Mail-Adresse dieses Kontos nicht bestätigt, daher kann es nicht zum Anmelden verwendet werden.',
  googleEmailNotVouched: 'Dieses Google-Konto nutzt eine Adresse, die keine Gmail- oder Google-Workspace-Adresse ist, daher kann Google nicht bestätigen, wem sie gehört. Erstelle dein Konto stattdessen mit E-Mail-Adresse und Passwort; danach kannst du Google unter Einstellungen → Konto verbinden.',
  accountDisabled: 'Dieses Konto ist deaktiviert.',
  googleInUse: 'Mit diesem Google-Konto meldet man sich schon bei einem anderen Applycator-Konto an.',
  googleAlreadyLinked: 'Ein anderes Google-Konto ist schon verbunden. Entferne es zuerst.',
  googleNotConfigured: 'Die Anmeldung mit Google ist auf diesem Server nicht eingerichtet.',
  deviceName: '{browser} unter {os}',
  browser: 'Browser',
  androidPhone: 'Android-Handy',
} satisfies Translation<typeof en>;
