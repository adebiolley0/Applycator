import type { Translation } from '../../../shared/i18n/check.ts';
import type en from './en.ts';

export default {
  'error.signInToContinue': 'Melde dich an, um fortzufahren.',
  'error.notAllowed': 'Nicht erlaubt.',
  'error.notFound': 'Nicht gefunden.',
  'error.invalidInput': 'Einige der gesendeten Angaben fehlen oder sind ungültig.',
  'error.badRequest': 'Die Anfrage konnte nicht verarbeitet werden.',
  'error.tooLarge': 'Das ist zu groß, um es in einer Anfrage zu senden.',
  'error.tooManyRequests': 'Zu viele Anfragen. Warte einen Moment und versuch es dann erneut.',
  'error.internal': 'Auf dem Server ist ein Fehler aufgetreten.',
  'error.notFromWebApp': 'Diese Anfrage stammt nicht aus der Applycator-Web-App.',
  'error.invalidCredentials': 'E-Mail-Adresse oder Passwort ist falsch.',
  'error.invalidCode': 'Der Code ist falsch oder abgelaufen. Fordere einen neuen an und versuch es noch einmal.',
  'error.registrationClosed': 'Auf diesem Server können gerade keine neuen Konten erstellt werden.',
  'error.accountLocked': 'Zu viele fehlgeschlagene Versuche. Warte kurz und versuch es erneut, oder setz dein Passwort zurück.',
  'error.accountLockedShort': 'Zu viele fehlgeschlagene Versuche. Warte kurz und versuch es erneut.',
  'error.accountDisabled': 'Dieses Konto ist deaktiviert.',
  'error.accountDisabledContact': 'Dieses Konto ist deaktiviert. Wende dich an die Person, die diesen Server betreibt.',
  'error.emailNotVerified': 'Bestätige zuerst deine E-Mail-Adresse. Wir haben dir einen Code geschickt.',
  'error.sessionExpired': 'Deine Sitzung ist abgelaufen. Melde dich erneut an.',
  'error.enterPassword': 'Gib dein Passwort ein, um fortzufahren.',
  'error.wrongPassword': 'Das Passwort ist falsch.',
  'error.reauthRecent': 'Zu deiner Sicherheit: Melde dich ab und wieder an und versuch es dann innerhalb von {minutes} Minuten erneut.',
  'error.sameEmail': 'Das ist bereits deine E-Mail-Adresse.',
  'error.deviceNotSignedIn': 'Dieses Gerät ist nicht angemeldet.',
  'error.fileEmpty': 'Die Datei ist leer.',
  'error.fileTooLarge': 'Dateien dürfen höchstens {size} MB groß sein.',
  'error.fileConflict': 'Für diesen Datensatz ist bereits eine andere Datei gespeichert.',
  'error.quotaExceeded': 'Dein Dateispeicher ist voll. Lösche Dokumente, die du nicht mehr brauchst.',
  'error.fileMissing': 'Diese Datei ist nicht auf dem Server.',
  'error.unknownWebAddress': 'Unbekannte Adresse der Web-App.',
  'error.googleAttemptExpired': 'Dieser Anmeldeversuch ist abgelaufen. Versuch es erneut.',
  'error.googleNotConfigured': 'Die Anmeldung mit Google ist auf diesem Server nicht eingerichtet.',
  'error.setPasswordFirst': 'Lege zuerst ein Passwort fest, sonst könntest du dich nicht mehr anmelden.',

  'field.validEmail': 'Gib eine gültige E-Mail-Adresse ein.',
  'field.acceptTerms': 'Akzeptiere die Nutzungsbedingungen, um fortzufahren.',
  'field.typeDelete': 'Gib DELETE ein, um zu bestätigen.',
  'field.sha256': 'Erwartet wird ein SHA-256-Wert in base64url',
  'field.locale': 'Wähle eine der unterstützten Sprachen.',

  'password.tooShort': 'Verwende mindestens {min} Zeichen.',
  'password.tooLong': 'Verwende höchstens {max} Zeichen.',
  'password.common': 'Dieses Passwort ist zu verbreitet. Wähle eines, das schwerer zu erraten ist.',
  'password.repeated': 'Verwende nicht nur ein wiederholtes Zeichen.',
  'password.isEmail': 'Verwende nicht deine E-Mail-Adresse als Passwort.',
  'password.isName': 'Verwende nicht deinen Namen als Passwort.',

  'page.linkExpired': 'Dieser Anmeldelink ist abgelaufen oder wurde schon verwendet. Geh zurück zu Applycator und versuch es erneut.',

  'device.unknown': 'Unbekanntes Gerät',
  'device.browserOn': '{browser} auf {os}',

  'activity.signup': 'Konto erstellt',
  'activity.email_verified': 'E-Mail-Adresse bestätigt',
  'activity.login': 'Angemeldet',
  'activity.login_failed': 'Fehlgeschlagener Anmeldeversuch',
  'activity.login_locked': 'Anmeldung nach wiederholten Fehlversuchen vorübergehend gesperrt',
  'activity.logout': 'Abgemeldet',
  'activity.session_revoked': 'Ein Gerät wurde abgemeldet',
  'activity.sessions_revoked_all': 'Alle anderen Geräte wurden abgemeldet',
  'activity.refresh_reuse_detected': 'Ein Anmeldetoken wurde zweimal verwendet; dieses Gerät wurde abgemeldet',
  'activity.password_changed': 'Passwort geändert',
  'activity.password_set': 'Passwort hinzugefügt',
  'activity.password_reset_requested': 'Zurücksetzen des Passworts angefordert',
  'activity.password_reset': 'Passwort mit einem per E-Mail gesendeten Code zurückgesetzt',
  'activity.email_change_requested': 'Änderung der E-Mail-Adresse angefordert',
  'activity.email_changed': 'E-Mail-Adresse geändert',
  'activity.google_login': 'Mit Google angemeldet',
  'activity.google_linked': 'Anmeldung mit Google hinzugefügt',
  'activity.google_unlinked': 'Anmeldung mit Google entfernt',
  'activity.account_recovered_via_google': 'Unbestätigtes Passwort nach Anmeldung mit Google entfernt',
  'activity.profile_updated': 'Profil aktualisiert',
  'activity.export': 'Datenexport heruntergeladen',
  'activity.account_deleted': 'Konto gelöscht',
  'activity.admin_disabled': 'Konto vom Betreiber deaktiviert',
  'activity.admin_enabled': 'Konto vom Betreiber wieder aktiviert',
  'activity.admin_sessions_revoked': 'Alle Geräte vom Betreiber abgemeldet',
  'activity.admin_verified': 'E-Mail-Adresse vom Betreiber bestätigt',

  'mail.codeFooter': 'Wenn du das nicht warst, kannst du diese Nachricht ignorieren. Ohne den Code kommt niemand in dein Konto.',
  'mail.alertFooter': 'Wenn du das nicht warst, ändere jetzt dein Passwort. Unter Einstellungen → Konto kannst du deine anderen Geräte abmelden.',
  'mail.codeExpiry': 'Er ist {minutes} Minuten lang gültig.',

  'mail.verifySubject': '{code} ist dein Applycator-Code',
  'mail.verifyIntro': 'Willkommen bei Applycator.\n\nGib diesen Code in der App ein, um deine E-Mail-Adresse zu bestätigen:',

  'mail.alreadyRegisteredSubject': 'Du hast bereits ein Applycator-Konto',
  'mail.alreadyRegisteredText':
    'Jemand (wahrscheinlich du) wollte mit dieser Adresse ein Applycator-Konto erstellen, aber es gibt bereits eins.\n\nMelde dich mit deinem Passwort an oder wähle auf dem Anmeldebildschirm „Passwort vergessen?“, um ein neues festzulegen.',

  'mail.resetSubject': '{code} ist dein Applycator-Code zum Zurücksetzen des Passworts',
  'mail.resetIntro': 'Gib diesen Code in der App ein, um ein neues Passwort festzulegen:',
  'mail.resetExpiry': 'Er ist {minutes} Minuten lang gültig und funktioniert nur einmal.',

  'mail.passwordChangedSubject': 'Dein Applycator-Passwort wurde geändert',
  'mail.passwordChangedText': 'Das Passwort deines Applycator-Kontos wurde gerade geändert, und andere Geräte wurden abgemeldet.',

  'mail.changeEmailSubject': '{code} bestätigt deine neue E-Mail-Adresse für Applycator',
  'mail.changeEmailIntro': 'Gib diesen Code in der App ein, um diese Adresse für dein Applycator-Konto zu verwenden:',

  'mail.emailChangedSubject': 'Deine E-Mail-Adresse für Applycator wurde geändert',
  'mail.emailChangedText': 'Die E-Mail-Adresse deines Applycator-Kontos wurde in {newEmail} geändert. Mit dieser Adresse kannst du dich nicht mehr anmelden.',

  'mail.newSignInSubject': 'Neue Anmeldung bei deinem Applycator-Konto',
  'mail.newSignInText': 'Dein Konto wurde gerade für eine Anmeldung auf einem neuen Gerät verwendet: {device} ({method}).',
  'mail.unknownDevice': 'unbekanntes Gerät',
  'mail.methodPassword': 'Passwort',
  'mail.methodEmailCode': 'Code per E-Mail',
  'mail.methodGoogle': 'Google',

  'mail.googleLinkedSubject': 'Anmeldung mit Google wurde zu deinem Applycator-Konto hinzugefügt',
  'mail.googleLinkedText': 'Du kannst dich jetzt mit dem Google-Konto {googleEmail} bei Applycator anmelden.',

  'mail.googleUnlinkedSubject': 'Anmeldung mit Google wurde aus deinem Applycator-Konto entfernt',
  'mail.googleUnlinkedText': 'Die Anmeldung mit Google wurde aus deinem Applycator-Konto entfernt. Melde dich mit deiner E-Mail-Adresse und deinem Passwort an.',

  'mail.accountDeletedSubject': 'Dein Applycator-Konto wurde gelöscht',
  'mail.accountDeletedText':
    'Dein Applycator-Konto und alles, was darin auf unserem Server gespeichert war (Bewerbungen, Tresor, Dokumente), wurde gelöscht. Das lässt sich nicht rückgängig machen.\n\nDaten, die noch auf deinen eigenen Geräten sind, werden entfernt, wenn du dich dort abmeldest.',

  'export.readme': `Applycator-Datenexport
======================

Dieses Archiv enthält alles, was der Applycator-Server für dein Konto speichert.

account.json     Dein Profil, deine Anmeldemethoden, die akzeptierten Bedingungen und deine angemeldeten Geräte.
activity.json    Sicherheitsereignisse deines Kontos (Anmeldungen, Passwortänderungen …).
data/*.json      Deine Daten, eine Datei pro Art (Bewerbungen, Tresor-Einträge, Entwürfe …).
files/           Die Dokumente und Anhänge, die du hochgeladen hast, unverändert.

Die JSON-Dateien sind reiner Text und lassen sich in jedem Editor öffnen oder anderswo importieren.
Nicht enthalten: dein Passwort (der Server speichert nur einen nicht umkehrbaren Hash) und API-Schlüssel
für KI-Anbieter (die verlassen deine Geräte nie).
`,
} satisfies Translation<typeof en>;
