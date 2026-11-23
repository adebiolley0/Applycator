import type { EmailTemplate, Settings } from './types';
import { DEFAULT_AI_SETTINGS } from '../ai/defaults';

/** The starting email templates, in the language the app is shown in. */
export const defaultTemplates = (): EmailTemplate[] => DEFAULT_TEMPLATES;

export const DEFAULT_TEMPLATES: EmailTemplate[] = [
  {
    id: 'follow-up',
    name: 'Follow-up after applying',
    subject: 'Following up on my application: {{role}}',
    body: `Hi {{contact_first_name}},

I applied for the {{role}} position at {{company}} on {{applied_date}} and wanted to check in on the status of my application. I'm still very interested in the role and would be glad to share anything else that would help.

Thank you for your time.

Best regards,
{{my_name}}`,
  },
  {
    id: 'thank-you',
    name: 'Thank-you after an interview',
    subject: 'Thank you: {{role}} interview',
    body: `Hi {{contact_first_name}},

Thank you for taking the time to speak with me about the {{role}} position at {{company}}. I enjoyed our conversation and came away even more interested in the role.

Please let me know if I can provide anything else.

Best regards,
{{my_name}}`,
  },
  {
    id: 'feedback',
    name: 'Ask for feedback',
    subject: 'Feedback on my application: {{role}}',
    body: `Hi {{contact_first_name}},

Thank you for letting me know about your decision on the {{role}} position. If you have a few minutes, I would really appreciate any feedback on my application or interviews; it would help me improve.

I'd be glad to stay in touch about future roles at {{company}}.

Best regards,
{{my_name}}`,
  },
  {
    id: 'withdraw',
    name: 'Withdraw my application',
    subject: 'Withdrawing my application: {{role}}',
    body: `Hi {{contact_first_name}},

Thank you for considering me for the {{role}} position at {{company}}. I have accepted another offer and would like to withdraw my application.

I appreciate the time you and the team spent with me, and I wish you all the best in filling the role.

Best regards,
{{my_name}}`,
  },
  {
    id: 'accept',
    name: 'Accept an offer',
    subject: 'Offer acceptance: {{role}}',
    body: `Hi {{contact_first_name}},

Thank you for the offer for the {{role}} position at {{company}}. I'm delighted to accept, and I look forward to joining the team.

Please let me know the next steps.

Best regards,
{{my_name}}`,
  },
  {
    id: 'decline',
    name: 'Decline an offer',
    subject: 'Offer for {{role}}',
    body: `Hi {{contact_first_name}},

Thank you very much for the offer for the {{role}} position at {{company}}. After careful thought, I have decided to decline.

I enjoyed meeting the team and hope our paths cross again.

Best regards,
{{my_name}}`,
  },
];

export const DEFAULT_SETTINGS: Settings = {
  profile: { name: '', email: '', phone: '', address: '', links: '' },
  followUpDays: [7, 14],
  ghostDays: 30,
  // Read each time it is used, so the templates come in the language the app is shown in.
  get templates() {
    return defaultTemplates();
  },
  ai: DEFAULT_AI_SETTINGS,
};

export type Placeholders = Record<string, string>;

/** Replaces {{name}} placeholders. Unknown or empty ones are left visible so they get noticed. */
export function fillTemplate(text: string, values: Placeholders): string {
  return text.replace(/\{\{\s*([\w]+)\s*\}\}/g, (whole, key: string) => {
    const v = values[key];
    return v ? v : whole;
  });
}

export function mailtoUrl(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
