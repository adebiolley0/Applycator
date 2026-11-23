import type { Message, Translation } from '../../../shared/i18n/check.ts';
import { DEFAULT_LOCALE, isLocale, pickLocale, type Locale } from '../../../shared/i18n/locales.ts';
import en from './en.ts';
import fr from './fr.ts';
import de from './de.ts';
import nl from './nl.ts';
import es from './es.ts';
import it from './it.ts';

export type MessageKey = keyof typeof en;
export type Params = Record<string, string | number>;
export type ServerCatalog = Translation<typeof en>;

/** The server's messages in every language. */
export const CATALOGS: Record<Locale, ServerCatalog> = { en, fr, de, nl, es, it };

/** A message that is not written yet: the language is only known when it is shown. */
export interface Text {
  key: MessageKey;
  params?: Params;
}

const plural = new Map<Locale, Intl.PluralRules>();

function pick(message: Message, locale: Locale, params: Params): string {
  if (typeof message === 'string') return message;
  const count = Number(params.count ?? 0);
  let rules = plural.get(locale);
  if (!rules) plural.set(locale, (rules = new Intl.PluralRules(locale)));
  return message[rules.select(count) as keyof typeof message] ?? message.other;
}

/** Writes one message in a language, filling in its parameters. */
export function t(locale: Locale, key: MessageKey, params: Params = {}): string {
  const message = CATALOGS[locale]?.[key] ?? en[key];
  return pick(message, locale, params).replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

export const render = (locale: Locale, text: Text) => t(locale, text.key, text.params);

/** The language a request asks for (the app sends its language as Accept-Language). */
export const requestLocale = (req: { headers: Record<string, string | string[] | undefined> }): Locale => {
  const header = req.headers['accept-language'];
  return pickLocale(Array.isArray(header) ? header.join(',') : header);
};

/** The language stored on an account; English when it holds anything unexpected. */
export const localeOf = (user: { locale?: string | null }): Locale => (isLocale(user.locale) ? user.locale : DEFAULT_LOCALE);

export type { Locale };
