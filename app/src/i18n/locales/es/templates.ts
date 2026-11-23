import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/templates.ts';

export default {
  followUpName: 'Seguimiento tras la candidatura',
  followUpSubject: 'Seguimiento de mi candidatura: {{role}}',
  followUpBody: `Buenos días, {{contact_first_name}}:

El {{applied_date}} envié mi candidatura para el puesto de {{role}} en {{company}} y quería consultarle en qué punto se encuentra el proceso. El puesto me sigue interesando mucho, y con gusto le facilitaré cualquier información adicional que pueda serle útil.

Muchas gracias por su tiempo.

Un cordial saludo,
{{my_name}}`,

  thankYouName: 'Agradecimiento tras una entrevista',
  thankYouSubject: 'Gracias por la entrevista: {{role}}',
  thankYouBody: `Buenos días, {{contact_first_name}}:

Muchas gracias por dedicarme su tiempo para hablar sobre el puesto de {{role}} en {{company}}. Disfruté mucho de nuestra conversación, y mi interés por el puesto es ahora aún mayor.

Quedo a su disposición para cualquier otra información que necesite.

Un cordial saludo,
{{my_name}}`,

  feedbackName: 'Pedir comentarios',
  feedbackSubject: 'Comentarios sobre mi candidatura: {{role}}',
  feedbackBody: `Buenos días, {{contact_first_name}}:

Gracias por comunicarme su decisión sobre el puesto de {{role}}. Si dispone de unos minutos, le agradecería mucho que me hiciera llegar sus comentarios sobre mi candidatura o las entrevistas; me ayudarían a mejorar.

Me encantaría seguir en contacto de cara a futuras oportunidades en {{company}}.

Un cordial saludo,
{{my_name}}`,

  withdrawName: 'Retirar mi candidatura',
  withdrawSubject: 'Retirada de mi candidatura: {{role}}',
  withdrawBody: `Buenos días, {{contact_first_name}}:

Gracias por tenerme en cuenta para el puesto de {{role}} en {{company}}. He aceptado otra oferta, por lo que deseo retirar mi candidatura.

Le agradezco el tiempo que usted y su equipo me han dedicado, y le deseo mucho éxito en el proceso de selección.

Un cordial saludo,
{{my_name}}`,

  acceptName: 'Aceptar una oferta',
  acceptSubject: 'Aceptación de la oferta: {{role}}',
  acceptBody: `Buenos días, {{contact_first_name}}:

Muchas gracias por la oferta para el puesto de {{role}} en {{company}}. Me complace aceptarla y estoy deseando incorporarme al equipo.

Quedo a la espera de que me indique los próximos pasos.

Un cordial saludo,
{{my_name}}`,

  declineName: 'Rechazar una oferta',
  declineSubject: 'Oferta para el puesto de {{role}}',
  declineBody: `Buenos días, {{contact_first_name}}:

Muchas gracias por la oferta para el puesto de {{role}} en {{company}}. Tras pensarlo detenidamente, he decidido no aceptarla.

Ha sido un placer conocer al equipo y espero que nuestros caminos vuelvan a cruzarse.

Un cordial saludo,
{{my_name}}`,
} satisfies Translation<typeof en>;
