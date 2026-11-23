// @vitest-environment node
/**
 * Checks every language against the English source: nothing missing or extra, the same
 * placeholders and tags, the glossary's words for its terms, nothing left untranslated.
 * Also scans the screens for English text that was typed in directly instead of using t().
 *
 * Limit the run to some namespaces while working on them:  I18N_NS=apps,vault npx vitest run src/i18n
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkTranslation, formatProblems, staleExceptions, type Catalog, type Exceptions } from '../../../shared/i18n/check.ts';
import { GLOSSARY } from '../../../shared/i18n/glossary.ts';
import { LOCALES, pickLocale, type Locale } from '../../../shared/i18n/locales.ts';
import en from './locales/en/index.ts';
import fr from './locales/fr/index.ts';
import de from './locales/de/index.ts';
import nl from './locales/nl/index.ts';
import es from './locales/es/index.ts';
import it from './locales/it/index.ts';
import { formatList, raw, setLocaleForTest, t } from './index.ts';

const catalogs: Record<Locale, Catalog> = { en, fr, de, nl, es, it } as unknown as Record<Locale, Catalog>;
const only = process.env.I18N_NS?.split(',').map((s) => s.trim()).filter(Boolean);
const pick = (c: Catalog): Catalog => (only ? Object.fromEntries(Object.entries(c).filter(([ns]) => only.includes(ns))) : c);

// Each English namespace file may export the exceptions a person accepted for it, keyed by message name.
const modules = import.meta.glob<{ exceptions?: Exceptions }>('./locales/en/*.ts', { eager: true });
const exceptions: Exceptions = { glossary: {}, same: {} };
for (const [path, mod] of Object.entries(modules)) {
  const ns = path.split('/').pop()!.replace(/\.ts$/, '');
  if (ns === 'index') continue;
  for (const [name, terms] of Object.entries(mod.exceptions?.glossary ?? {})) exceptions.glossary![`${ns}.${name}`] = terms;
  for (const [name, locales] of Object.entries(mod.exceptions?.same ?? {})) exceptions.same![`${ns}.${name}`] = locales;
}

describe('translations', () => {
  for (const locale of LOCALES.filter((l) => l !== 'en')) {
    test(`${locale} matches the English`, () => {
      const problems = checkTranslation(pick(catalogs.en), pick(catalogs[locale]), locale, exceptions);
      expect(problems, `\n${formatProblems(problems)}\n`).toEqual([]);
    });
  }

  test('no exception refers to a message that no longer exists', () => {
    expect(staleExceptions(catalogs.en, exceptions)).toEqual([]);
  });

  test('every translation file is checked for completeness by the compiler', () => {
    // "satisfies Translation<…>" makes a missing message a type error; "as Translation" would hide it.
    const lazy: string[] = [];
    for (const locale of LOCALES.filter((l) => l !== 'en')) {
      const dir = join(__dirname, 'locales', locale);
      for (const file of readdirSync(dir)) {
        if (file === 'index.ts') continue;
        if (/\bas Translation</.test(readFileSync(join(dir, file), 'utf8'))) lazy.push(`${locale}/${file}`);
      }
    }
    expect(lazy, 'Use "satisfies Translation<typeof en>" instead of "as Translation<…>"').toEqual(only ? lazy : []);
  });

  test('glossary terms have forms in every language', () => {
    for (const term of GLOSSARY) for (const locale of LOCALES) expect(term.forms[locale].length, `${term.id} / ${locale}`).toBeGreaterThan(0);
  });
});

describe('screens use translations, not typed-in English', () => {
  // Text between tags, and the props that hold visible text. A line can opt out with "i18n-ignore"
  // (for example a brand name or a sample value), with a comment saying why.
  const TEXT_NODE = />([^<>{}\n]*\p{L}{2,}[^<>{}\n]*)</gu;
  const PROP = /\b(aria-label|placeholder|title|label|alt|hint|confirmLabel|cancelLabel|message|sub|ariaLabel)="([^"]*\p{L}{2,}[^"]*)"/gu;
  // A line of words between tags. A lone identifier ("onClose," in a list) is code, unless it is a capitalised word on its own.
  const TEXT_LINE = /^\s*(?=[^\n]*\p{L}{2})\p{L}[\p{L}\p{N} ,.’!?:…–—/&%+-]*$/u;
  const IDENTIFIER = /^\s*(?:[a-z_$][\w$]*,?|[A-Z][\w$]*,|[a-z_$][\w$]*:\s.*|.*[a-z]\w+\.[a-z]\w+.*)\s*$/;
  const CODE_WORD = /^(else|return|default|break|continue|try|finally|async|await|export|import|from|type|interface|const|let|var|readonly|private|public|protected)\b/;
  // A quoted sentence or label: "Delete this note?", 'Hide pasted text'. Single capitalised words are
  // checked too, apart from key names and other values that are not shown to people.
  const STRING = /(['"])((?:[A-Z][\p{L}’]*|[A-Z]{2,})(?:[ ,][\p{L}\p{N}’,.…?!:()%/+-]+)+|[A-Z][a-z]{2,}[.!?…]?)\1/gu;
  const NOT_TEXT = /^(Escape|Enter|Tab|Backspace|Arrow\w+|Content-Type|Bearer \S+|GET|POST|PUT|PATCH|DELETE|HEAD|Promise|Error|TypeError|AbortError|NotFoundError|Notification|Instrument Sans Variable|Instrument Serif|Georgia|Helvetica|Inter|Calibri|Arial|Times New Roman|Applycator|Google|Mistral|Anthropic|Claude \w+|LinkedIn|GitHub|Greenhouse|Lever|Ashby|Workday|Gmail|Chrome|Firefox|Safari|Edge|Windows|Linux|macOS|Android|iPhone|iPad|iOS)$/;
  const src = join(__dirname, '..');
  const files = [
    ...readdirSync(join(src, 'ui')).filter((f) => f.endsWith('.tsx')).map((f) => join(src, 'ui', f)),
    join(src, 'App.tsx'),
    ...['core/domain.ts', 'core/reminders.ts', 'core/templates.ts', 'core/export.ts', 'actions.ts', 'notify.ts', 'sync/engine.ts', 'sync/google.ts', 'sync/session.ts', 'sync/api.ts', 'ai/types.ts'].map((f) => join(src, f)),
  ];

  for (const file of files) {
    const name = file.split('/src/')[1];
    test(name, () => {
      const found: string[] = [];
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/^\s*\/\/ i18n-ignore-file/.test(line)) found.length = 0;
          if (line.includes('i18n-ignore') || /^\s*(\/\/|\*|\/\*|\{\s*\/\*)/.test(line) || /\b(import|export \* from|from) ['"]/.test(line)) return;
          for (const m of line.matchAll(STRING)) if (!NOT_TEXT.test(m[2]) && line[m.index - 1] !== '=') found.push(`${i + 1}: ${m[1]}${m[2]}${m[1]}`);
          for (const m of line.matchAll(TEXT_NODE)) {
            const text = m[1].trim();
            // "=> Promise<", "a > b && c <": code, not text.
            if (!text || /[=()&|;?!]|^(Promise|Partial|Record|Array|Set|Map|Readonly)\b/.test(text) || line[m.index - 1] === '=') continue;
            found.push(`${i + 1}: ${text}`);
          }
          // Text alone on its line between tags (JSX that Prettier wrapped).
          if (TEXT_LINE.test(line) && !IDENTIFIER.test(line) && !CODE_WORD.test(line.trim())) found.push(`${i + 1}: ${line.trim()}`);
          for (const m of line.matchAll(PROP)) found.push(`${i + 1}: ${m[1]}="${m[2]}"`);
        });
      expect(found).toEqual([]);
    });
  }
});

describe('the runtime', () => {
  test('falls back to English for an unknown language and picks languages from preferences', () => {
    expect(pickLocale('fr-BE,fr;q=0.9,en;q=0.8')).toBe('fr');
    expect(pickLocale('pt-BR, de;q=0.5')).toBe('de');
    expect(pickLocale(['nl-NL', 'en'])).toBe('nl');
    expect(pickLocale('ja')).toBe('en');
    expect(pickLocale(undefined)).toBe('en');
  });

  test('plurals, parameters, tags and lists', async () => {
    await setLocaleForTest('en');
    expect(t('common.waiting', { count: 1 })).toBe('1 waiting');
    expect(t('common.waiting', { count: 3 })).toBe('3 waiting');
    expect(raw('common.signInHint')).toMatch(/<link>.+<\/link>/);
    expect(t('common.signInHint')).not.toMatch(/<link>/);
    expect(formatList(['a', 'b', 'c'])).toBe('a, b and c');
    await setLocaleForTest('fr');
    expect(formatList(['a', 'b', 'c'])).toBe('a, b et c');
    expect(t('common.waiting', { count: 1200 })).toMatch(/^1 200 /);
    await setLocaleForTest('en');
  });
});
