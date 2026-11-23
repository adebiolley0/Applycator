import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/templates.ts';

export default {
  followUpName: 'Sollecito dopo la candidatura',
  followUpSubject: 'Aggiornamenti sulla mia candidatura: {{role}}',
  followUpBody: `Gentile {{contact_first_name}},

Il {{applied_date}} ho inviato la mia candidatura per la posizione di {{role}} presso {{company}} e desidererei sapere a che punto è il processo di selezione. La posizione continua a interessarmi molto e resto a Sua disposizione per qualsiasi ulteriore informazione possa esserLe utile.

La ringrazio per l’attenzione.

Cordiali saluti,
{{my_name}}`,

  thankYouName: 'Ringraziamento dopo un colloquio',
  thankYouSubject: 'Ringraziamenti per il colloquio: {{role}}',
  thankYouBody: `Gentile {{contact_first_name}},

La ringrazio per il tempo che mi ha dedicato per parlare della posizione di {{role}} presso {{company}}. Ho apprezzato molto il nostro colloquio, che ha accresciuto ulteriormente il mio interesse per il ruolo.

Resto a Sua disposizione per qualsiasi ulteriore informazione.

Cordiali saluti,
{{my_name}}`,

  feedbackName: 'Chiedere un riscontro',
  feedbackSubject: 'Riscontro sulla mia candidatura: {{role}}',
  feedbackBody: `Gentile {{contact_first_name}},

La ringrazio per avermi comunicato la Sua decisione in merito alla posizione di {{role}}. Se avesse qualche minuto, apprezzerei molto un Suo riscontro sulla mia candidatura o sui colloqui: mi aiuterebbe a migliorare.

Mi farebbe piacere restare in contatto per future opportunità presso {{company}}.

Cordiali saluti,
{{my_name}}`,

  withdrawName: 'Ritirare la candidatura',
  withdrawSubject: 'Ritiro della mia candidatura: {{role}}',
  withdrawBody: `Gentile {{contact_first_name}},

La ringrazio per aver preso in considerazione la mia candidatura per la posizione di {{role}} presso {{company}}. Avendo accettato un’altra offerta, desidero ritirare la mia candidatura.

Ringrazio Lei e il team per il tempo che mi avete dedicato e Le auguro ogni successo nella scelta del candidato.

Cordiali saluti,
{{my_name}}`,

  acceptName: 'Accettare un’offerta',
  acceptSubject: 'Accettazione dell’offerta: {{role}}',
  acceptBody: `Gentile {{contact_first_name}},

La ringrazio per l’offerta relativa alla posizione di {{role}} presso {{company}}. Accetto con grande piacere e non vedo l’ora di entrare a far parte del team.

Resto in attesa di indicazioni sui prossimi passi.

Cordiali saluti,
{{my_name}}`,

  declineName: 'Rifiutare un’offerta',
  declineSubject: 'Offerta per la posizione di {{role}}',
  declineBody: `Gentile {{contact_first_name}},

La ringrazio sentitamente per l’offerta relativa alla posizione di {{role}} presso {{company}}. Dopo un’attenta riflessione, ho deciso di non accettarla.

È stato un piacere conoscere il team e spero che le nostre strade possano incrociarsi di nuovo.

Cordiali saluti,
{{my_name}}`,
} satisfies Translation<typeof en>;
