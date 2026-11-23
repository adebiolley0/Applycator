// @vitest-environment node
/**
 * Every language against the English: nothing missing or extra, the same placeholders and tags,
 * the glossary's words for its terms, nothing left untranslated. (That every message exists is
 * also checked by the compiler.) To find English typed straight into a screen: npm run i18n:scan
 */
import { describe, expect, test } from 'vitest';
import { checkTranslation, formatProblems, staleExceptions, type Catalog, type Exceptions } from '../../../shared/i18n/check.ts';
import { LOCALES, type Locale } from '../../../shared/i18n/locales.ts';
import en from './locales/en/index.ts';
import fr from './locales/fr/index.ts';
import de from './locales/de/index.ts';
import nl from './locales/nl/index.ts';
import es from './locales/es/index.ts';
import it from './locales/it/index.ts';

const catalogs = { en, fr, de, nl, es, it } as unknown as Record<Locale, Catalog>;

// Each English namespace file may export the exceptions a person accepted, keyed by message name.
const modules = import.meta.glob<{ exceptions?: Exceptions }>('./locales/en/*.ts', { eager: true });
const exceptions: Exceptions = { glossary: {}, same: {} };
for (const [path, mod] of Object.entries(modules)) {
  const ns = path.split('/').pop()!.replace(/\.ts$/, '');
  for (const [name, terms] of Object.entries(mod.exceptions?.glossary ?? {})) exceptions.glossary![`${ns}.${name}`] = terms;
  for (const [name, locales] of Object.entries(mod.exceptions?.same ?? {})) exceptions.same![`${ns}.${name}`] = locales;
}

describe('translations', () => {
  for (const locale of LOCALES.filter((l) => l !== 'en')) {
    test(`${locale} matches the English`, () => {
      const problems = checkTranslation(catalogs.en, catalogs[locale], locale, exceptions);
      expect(problems, `\n${formatProblems(problems)}\n`).toEqual([]);
    });
  }
  test('no exception refers to a message that no longer exists', () => {
    expect(staleExceptions(catalogs.en, exceptions)).toEqual([]);
  });
});
