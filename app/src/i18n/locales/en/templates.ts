import type { Exceptions } from '../../../../../shared/i18n/check.ts';

// The starting email templates. Each language writes them as a professional would in that
// language: formal toward the recipient, with the usual greeting and closing. Keep every {{placeholder}}.
export default {
  followUpName: 'Follow-up after applying',
  followUpSubject: 'Following up on my application: {{role}}',
  followUpBody: `Hi {{contact_first_name}},

I applied for the {{role}} position at {{company}} on {{applied_date}} and wanted to check in on the status of my application. I'm still very interested in the role and would be glad to share anything else that would help.

Thank you for your time.

Best regards,
{{my_name}}`,

  thankYouName: 'Thank-you after an interview',
  thankYouSubject: 'Thank you: {{role}} interview',
  thankYouBody: `Hi {{contact_first_name}},

Thank you for taking the time to speak with me about the {{role}} position at {{company}}. I enjoyed our conversation and came away even more interested in the role.

Please let me know if I can provide anything else.

Best regards,
{{my_name}}`,

  feedbackName: 'Ask for feedback',
  feedbackSubject: 'Feedback on my application: {{role}}',
  feedbackBody: `Hi {{contact_first_name}},

Thank you for letting me know about your decision on the {{role}} position. If you have a few minutes, I would really appreciate any feedback on my application or interviews; it would help me improve.

I'd be glad to stay in touch about future roles at {{company}}.

Best regards,
{{my_name}}`,

  withdrawName: 'Withdraw my application',
  withdrawSubject: 'Withdrawing my application: {{role}}',
  withdrawBody: `Hi {{contact_first_name}},

Thank you for considering me for the {{role}} position at {{company}}. I have accepted another offer and would like to withdraw my application.

I appreciate the time you and the team spent with me, and I wish you all the best in filling the role.

Best regards,
{{my_name}}`,

  acceptName: 'Accept an offer',
  acceptSubject: 'Offer acceptance: {{role}}',
  acceptBody: `Hi {{contact_first_name}},

Thank you for the offer for the {{role}} position at {{company}}. I'm delighted to accept, and I look forward to joining the team.

Please let me know the next steps.

Best regards,
{{my_name}}`,

  declineName: 'Decline an offer',
  declineSubject: 'Offer for {{role}}',
  declineBody: `Hi {{contact_first_name}},

Thank you very much for the offer for the {{role}} position at {{company}}. After careful thought, I have decided to decline.

I enjoyed meeting the team and hope our paths cross again.

Best regards,
{{my_name}}`,
};

// In these messages "company" is only the {{company}} placeholder (the employer's name is put
// in its place), not the word, so the glossary's word for it does not apply.
const placeholderOnly = ['company'];

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  glossary: {
    followUpBody: placeholderOnly,
    thankYouBody: placeholderOnly,
    feedbackBody: placeholderOnly,
    withdrawBody: placeholderOnly,
    acceptBody: placeholderOnly,
    declineBody: placeholderOnly,
  },
};
