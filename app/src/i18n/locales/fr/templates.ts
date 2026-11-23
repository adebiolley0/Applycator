import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/templates.ts';

export default {
  followUpName: 'Relance après candidature',
  followUpSubject: 'Suivi de ma candidature : {{role}}',
  followUpBody: `Bonjour {{contact_first_name}},

J’ai postulé le {{applied_date}} au poste de {{role}} chez {{company}} et je me permets de revenir vers vous afin de connaître l’état d’avancement de ma candidature. Ce poste m’intéresse toujours vivement, et je reste à votre disposition pour vous transmettre tout élément complémentaire.

Je vous remercie par avance de votre retour.

Bien cordialement,
{{my_name}}`,

  thankYouName: 'Remerciement après un entretien',
  thankYouSubject: 'Remerciements – entretien pour le poste de {{role}}',
  thankYouBody: `Bonjour {{contact_first_name}},

Je vous remercie d’avoir pris le temps d’échanger avec moi au sujet du poste de {{role}} chez {{company}}. J’ai beaucoup apprécié notre entretien, qui n’a fait que renforcer mon intérêt pour ce poste.

N’hésitez pas à me faire savoir si je peux vous communiquer d’autres informations.

Bien cordialement,
{{my_name}}`,

  feedbackName: 'Demander un retour',
  feedbackSubject: 'Retour sur ma candidature : {{role}}',
  feedbackBody: `Bonjour {{contact_first_name}},

Je vous remercie de m’avoir fait part de votre décision concernant le poste de {{role}}. Si vous disposez de quelques minutes, j’apprécierais beaucoup d’avoir votre retour sur ma candidature ou sur mes entretiens ; il me serait précieux pour progresser.

Je souhaiterais vivement rester en contact pour de futures opportunités chez {{company}}.

Bien cordialement,
{{my_name}}`,

  withdrawName: 'Retirer ma candidature',
  withdrawSubject: 'Retrait de ma candidature : {{role}}',
  withdrawBody: `Bonjour {{contact_first_name}},

Je vous remercie de l’intérêt que vous avez porté à ma candidature pour le poste de {{role}} chez {{company}}. Ayant accepté une autre offre, je souhaite retirer ma candidature.

Je vous remercie, ainsi que votre équipe, pour le temps que vous m’avez consacré, et vous souhaite pleine réussite dans ce recrutement.

Bien cordialement,
{{my_name}}`,

  acceptName: 'Accepter une offre',
  acceptSubject: 'Acceptation de votre offre : {{role}}',
  acceptBody: `Bonjour {{contact_first_name}},

Je vous remercie pour votre offre concernant le poste de {{role}} chez {{company}}. C’est avec un grand plaisir que je l’accepte, et je me réjouis de rejoindre l’équipe.

Pourriez-vous m’indiquer les prochaines étapes ?

Bien cordialement,
{{my_name}}`,

  declineName: 'Décliner une offre',
  declineSubject: 'Votre offre pour le poste de {{role}}',
  declineBody: `Bonjour {{contact_first_name}},

Je vous remercie sincèrement pour votre offre concernant le poste de {{role}} chez {{company}}. Après mûre réflexion, j’ai décidé de ne pas y donner suite.

J’ai eu grand plaisir à rencontrer l’équipe et j’espère que nos chemins se croiseront à nouveau.

Bien cordialement,
{{my_name}}`,
} satisfies Translation<typeof en>;
