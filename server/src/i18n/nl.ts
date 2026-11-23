import type { Translation } from '../../../shared/i18n/check.ts';
import type en from './en.ts';

export default {
  'error.signInToContinue': 'Log in om verder te gaan.',
  'error.notAllowed': 'Niet toegestaan.',
  'error.notFound': 'Niet gevonden.',
  'error.invalidInput': 'Sommige verstuurde gegevens ontbreken of zijn ongeldig.',
  'error.badRequest': 'Het verzoek kon niet worden verwerkt.',
  'error.tooLarge': 'Dit is te groot om in één verzoek te versturen.',
  'error.tooManyRequests': 'Te veel verzoeken. Wacht even en probeer het opnieuw.',
  'error.internal': 'Er ging iets mis op de server.',
  'error.notFromWebApp': 'Dit verzoek kwam niet van de Applycator-webapp.',
  'error.invalidCredentials': 'Het e-mailadres of wachtwoord klopt niet.',
  'error.invalidCode': 'Die code klopt niet of is verlopen. Vraag een nieuwe aan en probeer het opnieuw.',
  'error.registrationClosed': 'Op deze server kunnen nu geen nieuwe accounts worden aangemaakt.',
  'error.accountLocked': 'Te veel mislukte pogingen. Wacht even en probeer het opnieuw, of stel je wachtwoord opnieuw in.',
  'error.accountLockedShort': 'Te veel mislukte pogingen. Wacht even en probeer het opnieuw.',
  'error.accountDisabled': 'Dit account is uitgeschakeld.',
  'error.accountDisabledContact': 'Dit account is uitgeschakeld. Neem contact op met de beheerder van deze server.',
  'error.emailNotVerified': 'Bevestig eerst je e-mailadres. We hebben je een code gestuurd.',
  'error.sessionExpired': 'Je sessie is verlopen. Je moet opnieuw inloggen.',
  'error.enterPassword': 'Voer je wachtwoord in om verder te gaan.',
  'error.wrongPassword': 'Dat wachtwoord klopt niet.',
  'error.reauthRecent': 'Voor je veiligheid moet je uitloggen en opnieuw inloggen. Probeer het daarna binnen {minutes} minuten opnieuw.',
  'error.sameEmail': 'Dat is al je e-mailadres.',
  'error.deviceNotSignedIn': 'Dat apparaat is niet ingelogd.',
  'error.fileEmpty': 'Het bestand is leeg.',
  'error.fileTooLarge': 'Bestanden mogen maximaal {size} MB zijn.',
  'error.fileConflict': 'Bij deze gegevens is al een ander bestand opgeslagen.',
  'error.quotaExceeded': 'Je bestandsopslag is vol. Verwijder documenten die je niet meer nodig hebt.',
  'error.fileMissing': 'Dit bestand staat niet op de server.',
  'error.unknownWebAddress': 'Onbekend adres van de webapp.',
  'error.googleAttemptExpired': 'Deze inlogpoging is verlopen. Probeer het opnieuw.',
  'error.googleNotConfigured': 'Inloggen met Google is niet ingesteld op deze server.',
  'error.setPasswordFirst': 'Stel eerst een wachtwoord in, anders kun je niet meer inloggen.',

  'field.validEmail': 'Voer een geldig e-mailadres in.',
  'field.acceptTerms': 'Ga akkoord met de voorwaarden om verder te gaan.',
  'field.typeDelete': 'Typ DELETE om te bevestigen.',
  'field.sha256': 'Verwacht een SHA-256-waarde in base64url',
  'field.locale': 'Kies een van de ondersteunde talen.',

  'password.tooShort': 'Gebruik minstens {min} tekens.',
  'password.tooLong': 'Gebruik maximaal {max} tekens.',
  'password.common': 'Dit wachtwoord komt te vaak voor. Kies iets wat moeilijker te raden is.',
  'password.repeated': 'Gebruik niet steeds hetzelfde teken.',
  'password.isEmail': 'Gebruik je e-mailadres niet als wachtwoord.',
  'password.isName': 'Gebruik je naam niet als wachtwoord.',

  'page.linkExpired': 'Deze inloglink is verlopen of al gebruikt. Ga terug naar Applycator en probeer het opnieuw.',

  'device.unknown': 'Onbekend apparaat',
  'device.browserOn': '{browser} op {os}',

  'activity.signup': 'Account aangemaakt',
  'activity.email_verified': 'E-mailadres bevestigd',
  'activity.login': 'Ingelogd',
  'activity.login_failed': 'Mislukte inlogpoging',
  'activity.login_locked': 'Inloggen tijdelijk geblokkeerd na herhaalde mislukte pogingen',
  'activity.logout': 'Uitgelogd',
  'activity.session_revoked': 'Een apparaat is uitgelogd',
  'activity.sessions_revoked_all': 'Alle andere apparaten zijn uitgelogd',
  'activity.refresh_reuse_detected': 'Een inlogtoken is twee keer gebruikt; dat apparaat is uitgelogd',
  'activity.password_changed': 'Wachtwoord gewijzigd',
  'activity.password_set': 'Wachtwoord toegevoegd',
  'activity.password_reset_requested': 'Wachtwoordherstel aangevraagd',
  'activity.password_reset': 'Wachtwoord hersteld met een code per e-mail',
  'activity.email_change_requested': 'Wijziging van e-mailadres aangevraagd',
  'activity.email_changed': 'E-mailadres gewijzigd',
  'activity.google_login': 'Ingelogd met Google',
  'activity.google_linked': 'Inloggen met Google toegevoegd',
  'activity.google_unlinked': 'Inloggen met Google verwijderd',
  'activity.account_recovered_via_google': 'Onbevestigd wachtwoord verwijderd na inloggen met Google',
  'activity.profile_updated': 'Profiel bijgewerkt',
  'activity.export': 'Gegevensexport gedownload',
  'activity.account_deleted': 'Account verwijderd',
  'activity.admin_disabled': 'Account uitgeschakeld door de beheerder',
  'activity.admin_enabled': 'Account weer ingeschakeld door de beheerder',
  'activity.admin_sessions_revoked': 'Alle apparaten uitgelogd door de beheerder',
  'activity.admin_verified': 'E-mailadres bevestigd door de beheerder',

  'mail.codeFooter': 'Was jij dit niet? Dan kun je dit bericht negeren. Zonder de code kan niemand in je account.',
  'mail.alertFooter': 'Was jij dit niet? Wijzig dan nu je wachtwoord. Via Instellingen → Account kun je je andere apparaten uitloggen.',
  'mail.codeExpiry': 'De code is {minutes} minuten geldig.',

  'mail.verifySubject': '{code} is je Applycator-code',
  'mail.verifyIntro': 'Welkom bij Applycator.\n\nVoer deze code in de app in om je e-mailadres te bevestigen:',

  'mail.alreadyRegisteredSubject': 'Je hebt al een Applycator-account',
  'mail.alreadyRegisteredText':
    'Iemand (waarschijnlijk jij) probeerde met dit adres een Applycator-account aan te maken, maar dat bestaat al.\n\nLog in met je wachtwoord, of kies ‘Wachtwoord vergeten?’ op het inlogscherm om een nieuw wachtwoord in te stellen.',

  'mail.resetSubject': '{code} is je Applycator-code om je wachtwoord te herstellen',
  'mail.resetIntro': 'Voer deze code in de app in om een nieuw wachtwoord te kiezen:',
  'mail.resetExpiry': 'De code is {minutes} minuten geldig en werkt maar één keer.',

  'mail.passwordChangedSubject': 'Je Applycator-wachtwoord is gewijzigd',
  'mail.passwordChangedText': 'Het wachtwoord van je Applycator-account is zojuist gewijzigd en je andere apparaten zijn uitgelogd.',

  'mail.changeEmailSubject': '{code} bevestigt je nieuwe e-mailadres voor Applycator',
  'mail.changeEmailIntro': 'Voer deze code in de app in om dit adres voor je Applycator-account te gebruiken:',

  'mail.emailChangedSubject': 'Je e-mailadres voor Applycator is gewijzigd',
  'mail.emailChangedText': 'Het e-mailadres van je Applycator-account is gewijzigd in {newEmail}. Met dit adres kun je niet meer inloggen.',

  'mail.newSignInSubject': 'Nieuwe inlog op je Applycator-account',
  'mail.newSignInText': 'Er is zojuist op een nieuw apparaat ingelogd op je account: {device} ({method}).',
  'mail.unknownDevice': 'onbekend apparaat',
  'mail.methodPassword': 'wachtwoord',
  'mail.methodEmailCode': 'code per e-mail',
  'mail.methodGoogle': 'Google',

  'mail.googleLinkedSubject': 'Inloggen met Google is toegevoegd aan je Applycator-account',
  'mail.googleLinkedText': 'Je kunt nu bij Applycator inloggen met het Google-account {googleEmail}.',

  'mail.googleUnlinkedSubject': 'Inloggen met Google is verwijderd uit je Applycator-account',
  'mail.googleUnlinkedText': 'Inloggen met Google is verwijderd uit je Applycator-account. Log in met je e-mailadres en wachtwoord.',

  'mail.accountDeletedSubject': 'Je Applycator-account is verwijderd',
  'mail.accountDeletedText':
    'Je Applycator-account en alles wat daarin op onze server stond (sollicitaties, kluis, documenten) is verwijderd. Dit kan niet ongedaan worden gemaakt.\n\nGegevens die nog op je eigen apparaten staan, worden verwijderd zodra je daar uitlogt.',

  'export.readme': `Applycator-gegevensexport
=========================

Dit archief bevat alles wat de Applycator-server voor je account bewaart.

account.json     Je profiel, inlogmethoden, de voorwaarden die je hebt geaccepteerd en je ingelogde apparaten.
activity.json    Beveiligingsgebeurtenissen van je account (inlogpogingen, wachtwoordwijzigingen, ...).
data/*.json      Je gegevens, één bestand per soort (sollicitaties, items in de kluis, concepten, ...).
files/           De documenten en bijlagen die je hebt geüpload, precies zoals je ze hebt geüpload.

De JSON-bestanden zijn platte tekst en kun je in elke editor openen of ergens anders importeren.
Niet inbegrepen: je wachtwoord (de server bewaart alleen een onomkeerbare hash) en API-sleutels
van AI-aanbieders (die verlaten je apparaten nooit).
`,
} satisfies Translation<typeof en>;
