import type { Translation } from '../../../shared/i18n/check.ts';
import type en from './en.ts';

//   is the non-breaking space French puts before « : ; ? ! » and inside guillemets.
export default {
  'error.signInToContinue': 'Connectez-vous pour continuer.',
  'error.notAllowed': 'Action non autorisée.',
  'error.notFound': 'Introuvable.',
  'error.invalidInput': 'Certaines informations envoyées sont manquantes ou incorrectes.',
  'error.badRequest': 'La requête n’a pas pu être comprise.',
  'error.tooLarge': 'C’est trop volumineux pour être envoyé en une seule requête.',
  'error.tooManyRequests': 'Trop de requêtes. Patientez un instant, puis réessayez.',
  'error.internal': 'Une erreur s’est produite sur le serveur.',
  'error.notFromWebApp': 'Cette requête ne provient pas de l’app web Applycator.',
  'error.invalidCredentials': 'L’adresse e-mail ou le mot de passe est incorrect.',
  'error.invalidCode': 'Ce code est incorrect ou a expiré. Demandez-en un nouveau et réessayez.',
  'error.registrationClosed': 'Impossible de créer de nouveaux comptes sur ce serveur pour le moment.',
  'error.accountLocked': 'Trop de tentatives échouées. Patientez un peu et réessayez, ou réinitialisez votre mot de passe.',
  'error.accountLockedShort': 'Trop de tentatives échouées. Patientez un peu et réessayez.',
  'error.accountDisabled': 'Ce compte est désactivé.',
  'error.accountDisabledContact': 'Ce compte est désactivé. Contactez la personne qui gère ce serveur.',
  'error.emailNotVerified': 'Confirmez d’abord votre adresse e-mail. Nous vous avons envoyé un code.',
  'error.sessionExpired': 'Votre session a expiré. Reconnectez-vous.',
  'error.enterPassword': 'Saisissez votre mot de passe pour continuer.',
  'error.wrongPassword': 'Ce mot de passe est incorrect.',
  'error.reauthRecent': 'Par sécurité, déconnectez-vous puis reconnectez-vous, et réessayez dans les {minutes} minutes.',
  'error.sameEmail': 'C’est déjà votre adresse e-mail.',
  'error.deviceNotSignedIn': 'Cet appareil n’est pas connecté.',
  'error.fileEmpty': 'Le fichier est vide.',
  'error.fileTooLarge': 'Les fichiers ne peuvent pas dépasser {size} Mo.',
  'error.fileConflict': 'Un autre fichier est déjà enregistré pour cet élément.',
  'error.quotaExceeded': 'Votre espace de stockage est plein. Supprimez les documents dont vous n’avez plus besoin.',
  'error.fileMissing': 'Ce fichier n’est pas sur le serveur.',
  'error.unknownWebAddress': 'Adresse de l’app web inconnue.',
  'error.googleAttemptExpired': 'Cette tentative de connexion a expiré. Réessayez.',
  'error.googleNotConfigured': 'La connexion avec Google n’est pas configurée sur ce serveur.',
  'error.setPasswordFirst': 'Définissez d’abord un mot de passe, sinon vous ne pourriez plus vous connecter.',

  'field.validEmail': 'Saisissez une adresse e-mail valide.',
  'field.acceptTerms': 'Acceptez les conditions pour continuer.',
  'field.typeDelete': 'Saisissez DELETE pour confirmer.',
  'field.sha256': 'Valeur SHA-256 en base64url attendue',
  'field.locale': 'Choisissez l’une des langues proposées.',

  'password.tooShort': 'Utilisez au moins {min} caractères.',
  'password.tooLong': 'Utilisez au maximum {max} caractères.',
  'password.common': 'Ce mot de passe est trop courant. Choisissez-en un plus difficile à deviner.',
  'password.repeated': 'N’utilisez pas un seul caractère répété.',
  'password.isEmail': 'N’utilisez pas votre adresse e-mail comme mot de passe.',
  'password.isName': 'N’utilisez pas votre nom comme mot de passe.',

  'page.linkExpired': 'Ce lien de connexion a expiré ou a déjà été utilisé. Revenez à Applycator et réessayez.',

  'device.unknown': 'Appareil inconnu',
  'device.browserOn': '{browser} sur {os}',

  'activity.signup': 'Compte créé',
  'activity.email_verified': 'Adresse e-mail confirmée',
  'activity.login': 'Connecté',
  'activity.login_failed': 'Tentative de connexion échouée',
  'activity.login_locked': 'Connexion temporairement bloquée après plusieurs échecs',
  'activity.logout': 'Déconnecté',
  'activity.session_revoked': 'Un appareil a été déconnecté',
  'activity.sessions_revoked_all': 'Tous les autres appareils ont été déconnectés',
  'activity.refresh_reuse_detected': 'Un jeton de connexion a été utilisé deux fois ; cet appareil a été déconnecté',
  'activity.password_changed': 'Mot de passe modifié',
  'activity.password_set': 'Mot de passe ajouté',
  'activity.password_reset_requested': 'Réinitialisation du mot de passe demandée',
  'activity.password_reset': 'Mot de passe réinitialisé avec un code reçu par e-mail',
  'activity.email_change_requested': 'Changement d’adresse e-mail demandé',
  'activity.email_changed': 'Adresse e-mail modifiée',
  'activity.google_login': 'Connecté avec Google',
  'activity.google_linked': 'Connexion avec Google ajoutée',
  'activity.google_unlinked': 'Connexion avec Google retirée',
  'activity.account_recovered_via_google': 'Mot de passe non confirmé supprimé après une connexion avec Google',
  'activity.profile_updated': 'Profil mis à jour',
  'activity.export': 'Export des données téléchargé',
  'activity.account_deleted': 'Compte supprimé',
  'activity.admin_disabled': 'Compte désactivé par l’administrateur',
  'activity.admin_enabled': 'Compte réactivé par l’administrateur',
  'activity.admin_sessions_revoked': 'Tous les appareils déconnectés par l’administrateur',
  'activity.admin_verified': 'Adresse e-mail confirmée par l’administrateur',

  'mail.codeFooter': 'Si vous n’êtes pas à l’origine de cette demande, ignorez ce message. Personne ne peut accéder à votre compte sans le code.',
  'mail.alertFooter': 'Si ce n’était pas vous, changez votre mot de passe maintenant et déconnectez vos autres appareils dans Paramètres → Compte.',
  'mail.codeExpiry': 'Il est valable {minutes} minutes.',

  'mail.verifySubject': '{code} est votre code Applycator',
  'mail.verifyIntro': 'Bienvenue dans Applycator.\n\nSaisissez ce code dans l’app pour confirmer votre adresse e-mail :',

  'mail.alreadyRegisteredSubject': 'Vous avez déjà un compte Applycator',
  'mail.alreadyRegisteredText':
    'Quelqu’un (sans doute vous) a essayé de créer un compte Applycator avec cette adresse, mais il en existe déjà un.\n\nConnectez-vous avec votre mot de passe, ou choisissez « Mot de passe oublié ? » sur l’écran de connexion pour en définir un nouveau.',

  'mail.resetSubject': '{code} est votre code Applycator pour réinitialiser le mot de passe',
  'mail.resetIntro': 'Saisissez ce code dans l’app pour choisir un nouveau mot de passe :',
  'mail.resetExpiry': 'Il est valable {minutes} minutes et ne peut servir qu’une fois.',

  'mail.passwordChangedSubject': 'Votre mot de passe Applycator a été modifié',
  'mail.passwordChangedText': 'Le mot de passe de votre compte Applycator vient d’être modifié, et vos autres appareils ont été déconnectés.',

  'mail.changeEmailSubject': '{code} confirme votre nouvelle adresse e-mail Applycator',
  'mail.changeEmailIntro': 'Saisissez ce code dans l’app pour utiliser cette adresse avec votre compte Applycator :',

  'mail.emailChangedSubject': 'Votre adresse e-mail Applycator a été modifiée',
  'mail.emailChangedText': 'L’adresse e-mail de votre compte Applycator a été remplacée par {newEmail}. Cette adresse ne permet plus de se connecter.',

  'mail.newSignInSubject': 'Nouvelle connexion à votre compte Applycator',
  'mail.newSignInText': 'Votre compte vient d’être utilisé pour se connecter sur un nouvel appareil : {device} ({method}).',
  'mail.unknownDevice': 'appareil inconnu',
  'mail.methodPassword': 'mot de passe',
  'mail.methodEmailCode': 'code par e-mail',
  'mail.methodGoogle': 'Google',

  'mail.googleLinkedSubject': 'La connexion avec Google a été ajoutée à votre compte Applycator',
  'mail.googleLinkedText': 'Vous pouvez désormais vous connecter à Applycator avec le compte Google {googleEmail}.',

  'mail.googleUnlinkedSubject': 'La connexion avec Google a été retirée de votre compte Applycator',
  'mail.googleUnlinkedText': 'La connexion avec Google a été retirée de votre compte Applycator. Utilisez votre adresse e-mail et votre mot de passe pour vous connecter.',

  'mail.accountDeletedSubject': 'Votre compte Applycator a été supprimé',
  'mail.accountDeletedText':
    'Votre compte Applycator et tout ce qu’il contenait sur notre serveur (candidatures, coffre, documents) ont été supprimés. Cette action est irréversible.\n\nLes données encore présentes sur vos propres appareils seront effacées lorsque vous vous y déconnecterez.',

  'export.readme': `Export des données Applycator
=============================

Cette archive contient tout ce que le serveur Applycator conserve pour votre compte.

account.json     Votre profil, vos modes de connexion, les conditions acceptées et vos appareils connectés.
activity.json    Les événements de sécurité de votre compte (connexions, changements de mot de passe…).
data/*.json      Vos données, un fichier par type (candidatures, fiches du coffre, brouillons…).
files/           Les documents et pièces jointes que vous avez importés, tels quels.

Les fichiers JSON sont du texte brut : ils s’ouvrent dans n’importe quel éditeur et peuvent être importés ailleurs.
Non inclus : votre mot de passe (le serveur n’en garde qu’une empreinte irréversible) et les clés API
des fournisseurs d’IA (elles ne quittent jamais vos appareils).
`,
} satisfies Translation<typeof en>;
