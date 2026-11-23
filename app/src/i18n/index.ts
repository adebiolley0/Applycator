/**
 * Translations for the app. English is the source; every other language must translate every
 * message (a missing one is a type error), and a test checks placeholders, tags and the
 * glossary (shared/i18n/glossary.ts). See docs/I18N.md.
 *
 *   t('apps.title')                          → "Applications" / "Candidatures" / …
 *   t('apps.activeCount', { count: 3 })      → plural forms chosen by the language's rules
 *   <T k="requirements.aiTip" tags={{ link: (s) => <Link to="/settings">{s}</Link> }} />
 *
 * Strings are looked up when they are needed, never stored at import time, so a change of
 * language takes effect everywhere (the root of the app is re-rendered with the new language).
 */
import { useSyncExternalStore } from 'react';
import type { Message, Translation } from '../../../shared/i18n/check.ts';
import { DEFAULT_LOCALE, FORMAT_TAG, isLocale, pickLocale, type Locale } from '../../../shared/i18n/locales.ts';
import en from './locales/en/index.ts';

export { LOCALES, LOCALE_NAMES, type Locale } from '../../../shared/i18n/locales.ts';

export type Messages = typeof en;
export type MessageKey = { [N in keyof Messages]: `${N & string}.${keyof Messages[N] & string}` }[keyof Messages];
export type LocaleCatalog = { [N in keyof Messages]: Translation<Messages[N]> };
export type Params = Record<string, string | number>;

const loaders = import.meta.glob<{ default: LocaleCatalog }>(['./locales/*/index.ts', '!./locales/en/index.ts']);
const STORAGE_KEY = 'applycator.locale';

let locale: Locale = DEFAULT_LOCALE;
let dict: LocaleCatalog = en;
const listeners = new Set<() => void>();

// ---------------------------------------------------------------------------------------------
// Looking up messages
// ---------------------------------------------------------------------------------------------

function lookup(key: string): Message | undefined {
  const dot = key.indexOf('.');
  const ns = key.slice(0, dot);
  const name = key.slice(dot + 1);
  const pick = (c: LocaleCatalog) => (c as unknown as Record<string, Record<string, Message> | undefined>)[ns]?.[name];
  return pick(dict) ?? pick(en);
}

const numberFormat = new Map<Locale, Intl.NumberFormat>();
const pluralRules = new Map<Locale, Intl.PluralRules>();

export function formatNumber(n: number): string {
  let f = numberFormat.get(locale);
  if (!f) numberFormat.set(locale, (f = new Intl.NumberFormat(FORMAT_TAG[locale])));
  return f.format(n);
}

function choose(message: Message, count: unknown): string {
  if (typeof message === 'string') return message;
  const n = typeof count === 'number' ? count : Number(count);
  let rules = pluralRules.get(locale);
  if (!rules) pluralRules.set(locale, (rules = new Intl.PluralRules(FORMAT_TAG[locale])));
  if (n === 0 && message.zero !== undefined) return message.zero;
  return message[rules.select(Number.isNaN(n) ? 0 : n)] ?? message.other;
}

const fill = (text: string, params?: Params) =>
  params ? text.replace(/\{(\w+)\}/g, (all, name: string) => (name in params ? (typeof params[name] === 'number' ? formatNumber(params[name] as number) : String(params[name])) : all)) : text;

/** The message with parameters filled in and its tags still in place (for <T>). */
export function raw(key: MessageKey, params?: Params): string {
  const message = lookup(key);
  if (message === undefined) return key;
  return fill(choose(message, params?.count), params);
}

/** The message as plain text. Tags (<link>…</link>) are dropped, their text kept. */
export function t(key: MessageKey, params?: Params): string {
  return raw(key, params).replace(/<(\w+)>(.*?)<\/\1>/gs, '$2');
}

// ---------------------------------------------------------------------------------------------
// Choosing the language
// ---------------------------------------------------------------------------------------------

export const getLocale = (): Locale => locale;
export const formatTag = (): string => FORMAT_TAG[locale];

/** The language the person picked on this device, or 'auto' to follow the device. */
export function chosenLocale(): Locale | 'auto' {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isLocale(stored) ? stored : 'auto';
  } catch {
    return 'auto';
  }
}

export const deviceLocale = (): Locale => pickLocale(globalThis.navigator?.languages ?? globalThis.navigator?.language);

async function load(next: Locale): Promise<LocaleCatalog> {
  if (next === 'en') return en;
  const loader = loaders[`./locales/${next}/index.ts`];
  return loader ? (await loader()).default : en;
}

/** Switches the language. `choice` 'auto' follows the device's language from now on. */
export async function setLocale(choice: Locale | 'auto'): Promise<void> {
  try {
    if (choice === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Without storage the choice lasts until the app is closed.
  }
  await apply(choice === 'auto' ? deviceLocale() : choice);
}

async function apply(next: Locale): Promise<void> {
  const catalog = await load(next);
  locale = next;
  dict = catalog;
  if (globalThis.document) document.documentElement.lang = next;
  for (const listener of listeners) listener();
}

/** Loads the language to start with: the one picked on this device, else the device's own. */
export async function initI18n(): Promise<void> {
  const choice = chosenLocale();
  await apply(choice === 'auto' ? deviceLocale() : choice).catch(() => apply(DEFAULT_LOCALE));
}

export function onLocaleChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current language, re-rendering when it changes. */
export function useLocale(): Locale {
  return useSyncExternalStore(onLocaleChange, getLocale, getLocale);
}

// ---------------------------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------------------------

/** A list joined the way the language does it: "a, b and c" / "a, b et c" / "a, b und c". */
export function formatList(items: string[], type: 'conjunction' | 'disjunction' = 'conjunction'): string {
  return new Intl.ListFormat(FORMAT_TAG[locale], { style: 'long', type }).format(items);
}

/** Only for tests: switch language without touching storage or the page. */
export async function setLocaleForTest(next: Locale): Promise<void> {
  await apply(next);
}
