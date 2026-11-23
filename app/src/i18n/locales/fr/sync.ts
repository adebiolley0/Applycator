import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/sync.ts';

export default {
  serverBusy: 'Le serveur est occupé. Nouvel essai dans un instant.',
  notUploaded: { one: '{count} élément n’a pas pu être envoyé (trop volumineux, ou votre espace de stockage est plein).', other: '{count} éléments n’ont pas pu être envoyés (trop volumineux, ou votre espace de stockage est plein).' },
  conflictCopyName: 'Depuis votre autre appareil',
  conflictCopyNote: 'Ce texte a été modifié sur deux appareils en même temps. La version de l’autre appareil est conservée ici ; restaurez-la si c’est celle que vous voulez.',
  googleCancelled: 'La connexion avec Google a été annulée.',
  googleExpired: 'Cette tentative de connexion a expiré. Veuillez réessayer.',
  googleFailed: 'La connexion avec Google n’a pas fonctionné. Réessayez dans un instant.',
  googleEmailUnverified: 'Google n’a pas confirmé l’adresse e-mail de ce compte, il ne peut donc pas servir à se connecter.',
  googleEmailNotVouched: 'Ce compte Google utilise une adresse qui n’est pas une adresse Gmail ou Google Workspace : Google ne peut donc pas garantir à qui elle appartient. Créez plutôt votre compte avec une adresse e-mail et un mot de passe ; vous pourrez ensuite associer Google dans Paramètres → Compte.',
  accountDisabled: 'Ce compte est désactivé.',
  googleInUse: 'Ce compte Google sert déjà à se connecter à un autre compte Applycator.',
  googleAlreadyLinked: 'Un autre compte Google est déjà associé. Retirez-le d’abord.',
  googleNotConfigured: 'La connexion avec Google n’est pas configurée sur ce serveur.',
  deviceName: '{browser} sur {os}',
  browser: 'Navigateur',
  androidPhone: 'Téléphone Android',
} satisfies Translation<typeof en>;
