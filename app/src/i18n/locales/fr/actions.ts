import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/actions.ts';

export default {
  unknownCompany: 'Entreprise inconnue',
  untitledRole: 'Poste sans titre',
  sourceCareersPage: 'Site carrières de l’entreprise',
  submittedVersion: 'Version envoyée',

  created: 'Candidature créée',
  createdFromSite: 'Candidature créée (lue sur {site})',
  createdFromText: 'Candidature créée (à partir du texte collé)',
  aiAnalysed: 'Exigences analysées par l’IA ({found} trouvées, {kept} des vôtres conservées)',
  statusChanged: 'Statut : {from} → {to}',

  noPostingText: 'Enregistrez d’abord le texte de l’annonce (onglet Annonce).',
  noReadableText: 'Ce document ne contient pas de texte lisible.',
  noMatchableRequirements: 'Marquez d’abord certaines exigences comme indispensables ou souhaitables.',
  vaultEmpty: 'Votre coffre est vide. Ajoutez d’abord des fiches (ou extrayez-les de votre CV).',

  aiCost: 'Coût : environ {cost} $.',
} satisfies Translation<typeof en>;
