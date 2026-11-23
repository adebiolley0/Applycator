import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/templates.ts';

export default {
  followUpName: 'Opvolging na sollicitatie',
  followUpSubject: 'Stand van zaken sollicitatie: {{role}}',
  followUpBody: `Beste {{contact_first_name}},

Op {{applied_date}} heb ik gesolliciteerd naar de functie van {{role}} bij {{company}}. Graag hoor ik hoe het staat met mijn sollicitatie. Ik ben nog steeds zeer geïnteresseerd in de functie en stuur u graag aanvullende informatie als dat helpt.

Alvast hartelijk dank voor uw tijd.

Met vriendelijke groet,
{{my_name}}`,

  thankYouName: 'Bedankje na een gesprek',
  thankYouSubject: 'Bedankt voor het gesprek: {{role}}',
  thankYouBody: `Beste {{contact_first_name}},

Hartelijk dank dat u de tijd nam om met mij te spreken over de functie van {{role}} bij {{company}}. Ik vond het een prettig gesprek en ben nu nog enthousiaster over de functie.

Mocht u nog iets van mij nodig hebben, dan hoor ik het graag.

Met vriendelijke groet,
{{my_name}}`,

  feedbackName: 'Om feedback vragen',
  feedbackSubject: 'Feedback op mijn sollicitatie: {{role}}',
  feedbackBody: `Beste {{contact_first_name}},

Hartelijk dank voor het bericht over uw besluit over de functie van {{role}}. Als u een paar minuten heeft, zou ik feedback op mijn sollicitatie of de gesprekken zeer op prijs stellen; daar kan ik veel van leren.

Graag blijf ik in contact over toekomstige functies bij {{company}}.

Met vriendelijke groet,
{{my_name}}`,

  withdrawName: 'Sollicitatie intrekken',
  withdrawSubject: 'Intrekking sollicitatie: {{role}}',
  withdrawBody: `Beste {{contact_first_name}},

Hartelijk dank dat u mij in overweging hebt genomen voor de functie van {{role}} bij {{company}}. Inmiddels heb ik een ander aanbod aangenomen en daarom trek ik mijn sollicitatie in.

Ik waardeer de tijd die u en het team in mij hebben gestoken en wens u veel succes bij het invullen van de functie.

Met vriendelijke groet,
{{my_name}}`,

  acceptName: 'Aanbod accepteren',
  acceptSubject: 'Acceptatie aanbod: {{role}}',
  acceptBody: `Beste {{contact_first_name}},

Hartelijk dank voor het aanbod voor de functie van {{role}} bij {{company}}. Met veel plezier neem ik het aan, en ik kijk ernaar uit om het team te komen versterken.

Wilt u mij laten weten wat de volgende stappen zijn?

Met vriendelijke groet,
{{my_name}}`,

  declineName: 'Aanbod afwijzen',
  declineSubject: 'Uw aanbod voor de functie van {{role}}',
  declineBody: `Beste {{contact_first_name}},

Hartelijk dank voor het aanbod voor de functie van {{role}} bij {{company}}. Na zorgvuldige overweging heb ik besloten het aanbod niet aan te nemen.

Ik vond het erg prettig om het team te leren kennen en hoop dat onze wegen elkaar nog eens kruisen.

Met vriendelijke groet,
{{my_name}}`,
} satisfies Translation<typeof en>;
