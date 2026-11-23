import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/errors.ts';

export default {
  offline: 'Impossibile raggiungere il server. Controlla la connessione e riprova.',
  noServer: 'Inserisci prima l’indirizzo del tuo server Applycator.',
  locked: { one: 'Troppi tentativi non riusciti. Riprova tra {count} minuto o reimposta la password.', other: 'Troppi tentativi non riusciti. Riprova tra {count} minuti o reimposta la password.' },
  rateLimited: 'Troppi tentativi. Attendi un momento e riprova.',
  sessionEnded: 'La sessione è scaduta. Accedi di nuovo.',
  generic: 'Qualcosa è andato storto. Riprova.',
} satisfies Translation<typeof en>;
