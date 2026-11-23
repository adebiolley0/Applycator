import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/sync.ts';

export default {
  serverBusy: 'De server is druk. Zo meteen wordt het opnieuw geprobeerd.',
  notUploaded: { one: '{count} onderdeel kon niet worden geüpload (te groot, of je opslag is vol).', other: '{count} onderdelen konden niet worden geüpload (te groot, of je opslag is vol).' },
  conflictCopyName: 'Van je andere apparaat',
  conflictCopyNote: 'Deze tekst is tegelijk op twee apparaten gewijzigd. De versie van het andere apparaat wordt hier bewaard; zet die terug als dat de versie is die je wilt.',
  googleCancelled: 'Inloggen met Google is geannuleerd.',
  googleExpired: 'Die inlogpoging is verlopen. Probeer het opnieuw.',
  googleFailed: 'Inloggen met Google is niet gelukt. Probeer het zo opnieuw.',
  googleEmailUnverified: 'Google heeft het e-mailadres van dat account niet bevestigd, dus je kunt er niet mee inloggen.',
  googleEmailNotVouched: 'Dat Google-account gebruikt een adres dat geen Gmail- of Google Workspace-adres is, dus Google kan niet bevestigen van wie het is. Maak je account in plaats daarvan aan met e-mailadres en wachtwoord; daarna kun je Google koppelen onder Instellingen → Account.',
  accountDisabled: 'Dit account is uitgeschakeld.',
  googleInUse: 'Met dat Google-account wordt al ingelogd bij een ander Applycator-account.',
  googleAlreadyLinked: 'Er is al een ander Google-account gekoppeld. Verwijder dat eerst.',
  googleNotConfigured: 'Inloggen met Google is op deze server niet ingesteld.',
  deviceName: '{browser} op {os}',
  browser: 'Browser',
  androidPhone: 'Android-telefoon',
} satisfies Translation<typeof en>;
