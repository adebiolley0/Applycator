import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/errors.ts';

export default {
  offline: 'Kan de server niet bereiken. Controleer je verbinding en probeer het opnieuw.',
  noServer: 'Vul eerst het adres van je Applycator-server in.',
  locked: { one: 'Te veel mislukte pogingen. Probeer het over {count} minuut opnieuw of stel je wachtwoord opnieuw in.', other: 'Te veel mislukte pogingen. Probeer het over {count} minuten opnieuw of stel je wachtwoord opnieuw in.' },
  rateLimited: 'Te veel pogingen. Wacht even en probeer het opnieuw.',
  sessionEnded: 'Je sessie is verlopen. Log in om verder te gaan.',
  generic: 'Er ging iets mis. Probeer het opnieuw.',
} satisfies Translation<typeof en>;
