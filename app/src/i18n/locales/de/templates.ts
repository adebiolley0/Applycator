import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/templates.ts';

export default {
  followUpName: 'Nachfassen nach der Bewerbung',
  followUpSubject: 'Nachfrage zu meiner Bewerbung als {{role}}',
  followUpBody: `Guten Tag {{contact_first_name}},

am {{applied_date}} habe ich mich auf die Stelle als {{role}} bei {{company}} beworben und möchte mich nach dem aktuellen Stand meiner Bewerbung erkundigen. Die Position interessiert mich nach wie vor sehr, und gern stelle ich Ihnen weitere Informationen oder Unterlagen zur Verfügung.

Vielen Dank für Ihre Zeit.

Mit freundlichen Grüßen
{{my_name}}`,

  thankYouName: 'Dankesnachricht nach einem Gespräch',
  thankYouSubject: 'Vielen Dank für das Gespräch: {{role}}',
  thankYouBody: `Guten Tag {{contact_first_name}},

vielen Dank, dass Sie sich die Zeit genommen haben, mit mir über die Stelle als {{role}} bei {{company}} zu sprechen. Das Gespräch hat mir sehr gefallen und mein Interesse an der Position noch verstärkt.

Wenn ich Ihnen weitere Unterlagen zukommen lassen kann, geben Sie mir gern Bescheid.

Mit freundlichen Grüßen
{{my_name}}`,

  feedbackName: 'Um Rückmeldung bitten',
  feedbackSubject: 'Rückmeldung zu meiner Bewerbung als {{role}}',
  feedbackBody: `Guten Tag {{contact_first_name}},

vielen Dank, dass Sie mich über Ihre Entscheidung zur Stelle als {{role}} informiert haben. Wenn Sie ein paar Minuten Zeit finden, wäre ich Ihnen für eine kurze Rückmeldung zu meiner Bewerbung oder zu den Gesprächen sehr dankbar – das würde mir helfen, mich weiterzuentwickeln.

Gern würde ich mit Ihnen in Kontakt bleiben, falls bei {{company}} künftig eine passende Stelle frei wird.

Mit freundlichen Grüßen
{{my_name}}`,

  withdrawName: 'Bewerbung zurückziehen',
  withdrawSubject: 'Rücknahme meiner Bewerbung als {{role}}',
  withdrawBody: `Guten Tag {{contact_first_name}},

vielen Dank, dass Sie mich für die Stelle als {{role}} bei {{company}} in Betracht gezogen haben. Inzwischen habe ich ein anderes Angebot angenommen und ziehe meine Bewerbung daher zurück.

Ich danke Ihnen und Ihrem Team für die Zeit, die Sie sich für mich genommen haben, und wünsche Ihnen viel Erfolg bei der Besetzung der Stelle.

Mit freundlichen Grüßen
{{my_name}}`,

  acceptName: 'Angebot annehmen',
  acceptSubject: 'Annahme Ihres Angebots: {{role}}',
  acceptBody: `Guten Tag {{contact_first_name}},

vielen Dank für Ihr Angebot für die Stelle als {{role}} bei {{company}}. Ich nehme es sehr gern an und freue mich darauf, Teil des Teams zu werden.

Bitte teilen Sie mir die nächsten Schritte mit.

Mit freundlichen Grüßen
{{my_name}}`,

  declineName: 'Angebot ablehnen',
  declineSubject: 'Ihr Angebot für die Stelle als {{role}}',
  declineBody: `Guten Tag {{contact_first_name}},

herzlichen Dank für Ihr Angebot für die Stelle als {{role}} bei {{company}}. Nach reiflicher Überlegung habe ich mich jedoch entschieden, es nicht anzunehmen.

Ich habe mich sehr gefreut, das Team kennenzulernen, und hoffe, dass sich unsere Wege wieder kreuzen.

Mit freundlichen Grüßen
{{my_name}}`,
} satisfies Translation<typeof en>;
