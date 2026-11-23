import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/errors.ts';

export default {
  offline: 'Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.',
  noServer: 'Saisissez d’abord l’adresse de votre serveur Applycator.',
  locked: { one: 'Trop de tentatives échouées. Réessayez dans {count} minute ou réinitialisez votre mot de passe.', other: 'Trop de tentatives échouées. Réessayez dans {count} minutes ou réinitialisez votre mot de passe.' },
  rateLimited: 'Trop de tentatives. Patientez un instant et réessayez.',
  sessionEnded: 'Votre session a expiré. Reconnectez-vous.',
  generic: 'Une erreur s’est produite. Veuillez réessayer.',
} satisfies Translation<typeof en>;
