/** The languages Applycator speaks. English is the source every other language is translated from. */
export const LOCALES = ['en', 'fr', 'de', 'nl', 'es', 'it'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** Each language's name in that language, for the language picker. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  fr: 'Français',
  de: 'Deutsch',
  nl: 'Nederlands',
  es: 'Español',
  it: 'Italiano',
};

/** The tag used for formatting dates and numbers. English uses day-month-year, like the rest. */
export const FORMAT_TAG: Record<Locale, string> = { en: 'en-GB', fr: 'fr', de: 'de', nl: 'nl', es: 'es', it: 'it' };

export const isLocale = (value: unknown): value is Locale => typeof value === 'string' && (LOCALES as readonly string[]).includes(value);

/**
 * Picks the best supported language from a list of preferences, such as `navigator.languages`
 * or an `Accept-Language` header ("fr-BE,fr;q=0.9,en;q=0.8"). Falls back to English.
 */
export function pickLocale(preferences: readonly string[] | string | null | undefined): Locale {
  const list =
    typeof preferences === 'string'
      ? preferences
          .split(',')
          .map((part) => {
            const [tag, ...params] = part.trim().split(';');
            const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
            return { tag: tag.trim(), q: q ? Number(q.slice(2)) : 1 };
          })
          .filter((p) => p.tag && !Number.isNaN(p.q) && p.q > 0)
          .sort((a, b) => b.q - a.q)
          .map((p) => p.tag)
      : (preferences ?? []);
  for (const tag of list) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}
