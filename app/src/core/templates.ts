import type { EmailTemplate, Settings } from './types';
import { DEFAULT_AI_SETTINGS } from '../ai/defaults';
import { t } from '../i18n';
import en from '../i18n/locales/en/templates';

/** The ids of the starting templates, with the messages holding their name, subject and body. */
const TEMPLATE_IDS = [
  ['follow-up', 'followUp'], // i18n-ignore: stored template id
  ['thank-you', 'thankYou'], // i18n-ignore: stored template id
  ['feedback', 'feedback'],
  ['withdraw', 'withdraw'],
  ['accept', 'accept'],
  ['decline', 'decline'],
] as const;

/** The starting email templates, in the language the app is shown in. */
export const defaultTemplates = (): EmailTemplate[] =>
  TEMPLATE_IDS.map(([id, m]) => ({
    id,
    name: t(`templates.${m}Name`),
    subject: t(`templates.${m}Subject`),
    body: t(`templates.${m}Body`),
  }));

/** The starting email templates in English. Prefer defaultTemplates(), which follows the app's language. */
export const DEFAULT_TEMPLATES: EmailTemplate[] = TEMPLATE_IDS.map(([id, m]) => ({
  id,
  name: en[`${m}Name`],
  subject: en[`${m}Subject`],
  body: en[`${m}Body`],
}));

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
