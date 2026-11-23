import { GLOSSARY } from './glossary.ts';
import type { Locale } from './locales.ts';

/**
 * A message is a string, or a set of plural forms chosen by the `count` parameter
 * (Intl.PluralRules categories; `other` is required, the rest optional).
 *
 * In the text, `{name}` is replaced by a parameter, and `<tag>…</tag>` marks a part the
 * screen wraps (a link, bold text). Tags cannot nest.
 */
export type PluralMessage = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string };
export type Message = string | PluralMessage;
export type Namespace = Record<string, Message>;
export type Catalog = Record<string, Namespace>;

/** The same shape as `T` (all keys present), with any message allowed for each key. */
export type Translation<T extends Namespace> = { [K in keyof T]: Message };

/** Exceptions a person has looked at and accepted, keyed by "namespace.key". */
export interface Exceptions {
  /** Glossary terms that do not apply to this message, with a reason in a comment next to it. */
  glossary?: Record<string, string[]>;
  /** Messages that are rightly the same as the English (names, abbreviations), per language or for all. */
  same?: Record<string, Locale[] | true>;
}

export interface Problem {
  key: string;
  locale: Locale;
  problem: string;
}

const forms = (m: Message): string[] => (typeof m === 'string' ? [m] : Object.values(m).filter((v): v is string => typeof v === 'string'));
const placeholders = (s: string) => new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
const tags = (s: string) => [...s.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort().join(',');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const lower = (s: string) => s.normalize('NFC').toLowerCase();

/** Words that are the same in every language and never need translating. */
const UNIVERSAL = /^(?:[\s\d\W]*|ok|cv|cvs|pdf|word|docx|txt|url|api|applycator|google|gmail|github|linkedin|anthropic|mistral|claude|e-mail|email|e-?mails?|wi-?fi|ios|android|iphone|ipad|https?:\/\/\S*)$/i;

const strictTerms = GLOSSARY.filter((t) => t.strict).map((t) => ({
  ...t,
  en: new RegExp(`(?<![\\w-])(?:${t.forms.en.map(escape).join('|')})(?![\\w-])`, 'i'),
}));

/** Checks one language's translation of a catalog against the English original. */
export function checkTranslation(en: Catalog, other: Catalog, locale: Locale, exceptions: Exceptions = {}): Problem[] {
  const problems: Problem[] = [];
  for (const [ns, messages] of Object.entries(en)) {
    for (const [name, source] of Object.entries(messages)) {
      const key = `${ns}.${name}`;
      const add = (problem: string) => problems.push({ key, locale, problem });
      const target = other[ns]?.[name];
      if (target === undefined) {
        add('missing');
        continue;
      }
      const sourceForms = forms(source);
      const targetForms = forms(target);
      if (typeof source !== typeof target && typeof source === 'string') add('the English is a plain message but the translation has plural forms');
      if (typeof target !== 'string' && !target.other) add('plural message without an "other" form');
      if (targetForms.some((f) => !f.trim()) && sourceForms.every((f) => f.trim())) add('empty translation');

      // Placeholders: everything the translation uses must exist, and nothing the English needs may be dropped.
      const sourceParams = new Set(sourceForms.flatMap((f) => [...placeholders(f)]));
      for (const f of targetForms) for (const p of placeholders(f)) if (!sourceParams.has(p)) add(`unknown placeholder {${p}}`);
      const otherForm = typeof target === 'string' ? target : target.other;
      for (const p of sourceParams) if (p !== 'count' && !placeholders(otherForm ?? '').has(p)) add(`placeholder {${p}} is missing`);

      // Tags must match, so the screen can wrap the same parts.
      const sourceTags = tags(sourceForms.join(' '));
      for (const f of targetForms) if (tags(f) !== tags(sourceForms[0]) && tags(f) !== sourceTags) add(`tags differ: "${tags(f)}" instead of "${tags(sourceForms[0])}"`);

      // Untranslated text.
      const same = exceptions.same?.[key];
      const sameAllowed = same === true || (Array.isArray(same) && same.includes(locale));
      if (locale !== 'en' && !sameAllowed && sourceForms.some((f, i) => f === targetForms[i] && /\p{L}{3}/u.test(f) && !UNIVERSAL.test(f.trim()))) {
        add('identical to the English (translate it, or list it under "same" if that is right)');
      }

      // Glossary.
      if (locale !== 'en') {
        const skip = exceptions.glossary?.[key] ?? [];
        // Placeholders are names, not words: {email} is not the word "email".
        const english = sourceForms.join(' \n ').replace(/\{\w+\}/g, ' ');
        const translated = lower(targetForms.join(' \n '));
        for (const term of strictTerms) {
          if (skip.includes(term.id) || !term.en.test(english)) continue;
          if (!term.forms[locale].some((form) => translated.includes(lower(form)))) {
            add(`glossary: "${term.id}" must be translated with ${term.forms[locale].map((f) => `"${f}…"`).join(' or ')}`);
          }
        }
      }
    }
  }
  for (const [ns, messages] of Object.entries(other)) {
    for (const name of Object.keys(messages)) if (en[ns]?.[name] === undefined) problems.push({ key: `${ns}.${name}`, locale, problem: 'not in the English catalog (remove it)' });
  }
  return problems;
}

/** Exceptions that refer to keys that no longer exist, so the list does not rot. */
export function staleExceptions(en: Catalog, exceptions: Exceptions): string[] {
  const exists = (key: string) => {
    const [ns, ...rest] = key.split('.');
    return en[ns]?.[rest.join('.')] !== undefined;
  };
  return [...Object.keys(exceptions.glossary ?? {}), ...Object.keys(exceptions.same ?? {})].filter((k) => !exists(k));
}

export const formatProblems = (problems: Problem[]) => problems.map((p) => `  [${p.locale}] ${p.key}: ${p.problem}`).join('\n');
