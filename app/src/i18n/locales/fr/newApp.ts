import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/newApp.ts';

export default {
  title: 'Nouvelle candidature',
  theJob: 'Le poste',
  jobLink: 'Lien de l’annonce',
  recognised: 'Reconnu : {ats}',
  jobLinkHint: 'Les liens Greenhouse, Lever et Ashby sont lus automatiquement ; les autres pages, si possible.',
  alreadyHave: 'Vous avez déjà une candidature pour ce lien : {title} ({status}).',
  reading: 'Lecture…',
  readAgain: 'Relire',
  readPosting: 'Lire l’annonce',
  hidePaste: 'Masquer le texte collé',
  showPaste: 'Coller le texte à la place',
  unreachable: 'Impossible d’ouvrir la page de l’annonce depuis ici. Collez plutôt le texte ci-dessous.',
  readResult: {
    one: 'Lu depuis {ats} : « {title} ». {count} champ de formulaire trouvé.',
    other: 'Lu depuis {ats} : « {title} ». {count} champs de formulaire trouvés.',
  },
  readResultLocation: {
    one: 'Lu depuis {ats} : « {title} », {location}. {count} champ de formulaire trouvé.',
    other: 'Lu depuis {ats} : « {title} », {location}. {count} champs de formulaire trouvés.',
  },
  untitled: 'sans titre',
  jobText: 'Texte de l’annonce',
  jobTextPlaceholder: 'Collez ici la description complète du poste',
  roleTitle: 'Intitulé du poste',
  theCompany: 'L’entreprise',
  companyName: 'Nom de l’entreprise',
  existingBefore: 'Entreprise connue. Vous y avez déjà postulé : {list}.',
  existingNone: 'Entreprise connue. Aucune candidature précédente.',
  website: 'Site de l’entreprise',
  careersPage: 'Page carrières',
  create: 'Créer la candidature',
  needed: 'Indiquez un intitulé de poste et le nom de l’entreprise.',
} satisfies Translation<typeof en>;
