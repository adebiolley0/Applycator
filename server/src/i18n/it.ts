import type { Translation } from '../../../shared/i18n/check.ts';
import type en from './en.ts';

export default {
  'error.signInToContinue': 'Accedi per continuare.',
  'error.notAllowed': 'Operazione non consentita.',
  'error.notFound': 'Non trovato.',
  'error.invalidInput': 'Alcune informazioni inviate mancano o non sono valide.',
  'error.badRequest': 'Impossibile interpretare la richiesta.',
  'error.tooLarge': 'È troppo grande per essere inviato in una sola richiesta.',
  'error.tooManyRequests': 'Troppe richieste. Attendi un momento e riprova.',
  'error.internal': 'Si è verificato un errore sul server.',
  'error.notFromWebApp': 'Questa richiesta non proviene dall’app web di Applycator.',
  'error.invalidCredentials': 'L’indirizzo email o la password non sono corretti.',
  'error.invalidCode': 'Il codice non è corretto o è scaduto. Richiedine uno nuovo e riprova.',
  'error.registrationClosed': 'Al momento non è possibile creare nuovi account su questo server.',
  'error.accountLocked': 'Troppi tentativi non riusciti. Attendi un po’ e riprova, oppure reimposta la password.',
  'error.accountLockedShort': 'Troppi tentativi non riusciti. Attendi un po’ e riprova.',
  'error.accountDisabled': 'Questo account è disattivato.',
  'error.accountDisabledContact': 'Questo account è disattivato. Contatta chi gestisce questo server.',
  'error.emailNotVerified': 'Prima conferma il tuo indirizzo email. Ti abbiamo inviato un codice.',
  'error.sessionExpired': 'La tua sessione è scaduta. Accedi di nuovo.',
  'error.enterPassword': 'Inserisci la password per continuare.',
  'error.wrongPassword': 'La password non è corretta.',
  'error.reauthRecent': 'Per sicurezza, esci e accedi di nuovo, poi riprova entro {minutes} minuti.',
  'error.sameEmail': 'Questo è già il tuo indirizzo email.',
  'error.deviceNotSignedIn': 'Su quel dispositivo non è stato effettuato l’accesso.',
  'error.fileEmpty': 'Il file è vuoto.',
  'error.fileTooLarge': 'I file possono essere al massimo di {size} MB.',
  'error.fileConflict': 'Per questo elemento è già salvato un file diverso.',
  'error.quotaExceeded': 'Lo spazio per i file è pieno. Elimina i documenti che non ti servono più.',
  'error.fileMissing': 'Questo file non è sul server.',
  'error.unknownWebAddress': 'Indirizzo dell’app web sconosciuto.',
  'error.googleAttemptExpired': 'Questo tentativo di accesso è scaduto. Riprova.',
  'error.googleNotConfigured': 'L’accesso con Google non è configurato su questo server.',
  'error.setPasswordFirst': 'Prima imposta una password, altrimenti non potresti più accedere.',

  'field.validEmail': 'Inserisci un indirizzo email valido.',
  'field.acceptTerms': 'Accetta i termini per continuare.',
  'field.typeDelete': 'Scrivi DELETE per confermare.',
  'field.sha256': 'Atteso un valore SHA-256 in base64url',
  'field.locale': 'Scegli una delle lingue disponibili.',

  'password.tooShort': 'Usa almeno {min} caratteri.',
  'password.tooLong': 'Usa al massimo {max} caratteri.',
  'password.common': 'Questa password è troppo comune. Scegline una più difficile da indovinare.',
  'password.repeated': 'Non usare un solo carattere ripetuto.',
  'password.isEmail': 'Non usare il tuo indirizzo email come password.',
  'password.isName': 'Non usare il tuo nome come password.',

  'page.linkExpired': 'Questo link di accesso è scaduto o è già stato usato. Torna su Applycator e riprova.',

  'device.unknown': 'Dispositivo sconosciuto',
  'device.browserOn': '{browser} su {os}',

  'activity.signup': 'Account creato',
  'activity.email_verified': 'Indirizzo email confermato',
  'activity.login': 'Accesso effettuato',
  'activity.login_failed': 'Tentativo di accesso non riuscito',
  'activity.login_locked': 'Accesso bloccato temporaneamente dopo ripetuti errori',
  'activity.logout': 'Uscita effettuata',
  'activity.session_revoked': 'È stata effettuata l’uscita da un dispositivo',
  'activity.sessions_revoked_all': 'È stata effettuata l’uscita da tutti gli altri dispositivi',
  'activity.refresh_reuse_detected': 'Un token di accesso è stato usato due volte; è stata effettuata l’uscita da quel dispositivo',
  'activity.password_changed': 'Password modificata',
  'activity.password_set': 'Password aggiunta',
  'activity.password_reset_requested': 'Reimpostazione della password richiesta',
  'activity.password_reset': 'Password reimpostata con un codice ricevuto via email',
  'activity.email_change_requested': 'Modifica dell’indirizzo email richiesta',
  'activity.email_changed': 'Indirizzo email modificato',
  'activity.google_login': 'Accesso effettuato con Google',
  'activity.google_linked': 'Accesso con Google aggiunto',
  'activity.google_unlinked': 'Accesso con Google rimosso',
  'activity.account_recovered_via_google': 'Password non confermata rimossa dopo l’accesso con Google',
  'activity.profile_updated': 'Profilo aggiornato',
  'activity.export': 'Esportazione dei dati scaricata',
  'activity.account_deleted': 'Account eliminato',
  'activity.admin_disabled': 'Account disattivato dall’amministratore',
  'activity.admin_enabled': 'Account riattivato dall’amministratore',
  'activity.admin_sessions_revoked': 'L’amministratore ha disconnesso tutti i dispositivi',
  'activity.admin_verified': 'Email confermata dall’amministratore',

  'mail.codeFooter': 'Se non eri tu, puoi ignorare questo messaggio. Nessuno può entrare nel tuo account senza il codice.',
  'mail.alertFooter': 'Se non eri tu, cambia subito la password e disconnetti gli altri dispositivi da Impostazioni → Account.',
  'mail.codeExpiry': 'È valido per {minutes} minuti.',

  'mail.verifySubject': '{code} è il tuo codice Applycator',
  'mail.verifyIntro': 'Ti diamo il benvenuto in Applycator.\n\nInserisci questo codice nell’app per confermare il tuo indirizzo email:',

  'mail.alreadyRegisteredSubject': 'Hai già un account Applycator',
  'mail.alreadyRegisteredText':
    'Qualcuno (probabilmente tu) ha provato a creare un account Applycator con questo indirizzo, ma ne esiste già uno.\n\nAccedi con la tua password oppure scegli «Password dimenticata?» nella schermata di accesso per impostarne una nuova.',

  'mail.resetSubject': '{code} è il tuo codice Applycator per reimpostare la password',
  'mail.resetIntro': 'Inserisci questo codice nell’app per scegliere una nuova password:',
  'mail.resetExpiry': 'È valido per {minutes} minuti e si può usare una sola volta.',

  'mail.passwordChangedSubject': 'La tua password di Applycator è stata modificata',
  'mail.passwordChangedText': 'La password del tuo account Applycator è stata appena modificata e gli altri dispositivi sono stati disconnessi.',

  'mail.changeEmailSubject': '{code} conferma il tuo nuovo indirizzo email per Applycator',
  'mail.changeEmailIntro': 'Inserisci questo codice nell’app per usare questo indirizzo con il tuo account Applycator:',

  'mail.emailChangedSubject': 'Il tuo indirizzo email di Applycator è stato modificato',
  'mail.emailChangedText': 'L’indirizzo email del tuo account Applycator è stato cambiato in {newEmail}. Questo indirizzo non permette più di accedere.',

  'mail.newSignInSubject': 'Nuovo accesso al tuo account Applycator',
  'mail.newSignInText': 'Il tuo account è stato appena usato per accedere da un nuovo dispositivo: {device} ({method}).',
  'mail.unknownDevice': 'dispositivo sconosciuto',
  'mail.methodPassword': 'password',
  'mail.methodEmailCode': 'codice via email',
  'mail.methodGoogle': 'Google',

  'mail.googleLinkedSubject': 'L’accesso con Google è stato aggiunto al tuo account Applycator',
  'mail.googleLinkedText': 'Ora puoi accedere ad Applycator con l’account Google {googleEmail}.',

  'mail.googleUnlinkedSubject': 'L’accesso con Google è stato rimosso dal tuo account Applycator',
  'mail.googleUnlinkedText': 'L’accesso con Google è stato rimosso dal tuo account Applycator. Usa il tuo indirizzo email e la password per accedere.',

  'mail.accountDeletedSubject': 'Il tuo account Applycator è stato eliminato',
  'mail.accountDeletedText':
    'Il tuo account Applycator e tutto ciò che conteneva sul nostro server (candidature, cassaforte, documenti) sono stati eliminati. L’operazione non si può annullare.\n\nI dati ancora presenti sui tuoi dispositivi verranno rimossi quando esci dall’account su ciascuno di essi.',

  'export.readme': `Esportazione dei dati di Applycator
===================================

Questo archivio contiene tutto ciò che il server di Applycator conserva per il tuo account.

account.json     Il tuo profilo, i metodi di accesso, i termini che hai accettato e i dispositivi su cui hai effettuato l’accesso.
activity.json    Gli eventi di sicurezza del tuo account (accessi, modifiche della password...).
data/*.json      I tuoi dati, un file per tipo (candidature, voci della cassaforte, bozze...).
files/           I documenti e gli allegati che hai caricato, così come li hai caricati.

I file JSON sono testo semplice: puoi aprirli con qualsiasi editor o importarli altrove.
Non sono inclusi: la tua password (il server ne conserva solo un hash irreversibile) e le chiavi API
dei fornitori di IA (non lasciano mai i tuoi dispositivi).
`,
} satisfies Translation<typeof en>;
