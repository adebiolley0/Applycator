import { z } from 'zod';
import type { AiTask } from '../types';
import type { Id, Requirement, Strength, VaultEntry } from '../../core/types';
import { ENTRY_TYPES } from '../../core/domain';
import { getLocale, type Locale } from '../../i18n';

/** The person's language, named in English for the prompt. */
const LANGUAGE_NAME: Record<Locale, string> = { en: 'English', fr: 'French', de: 'German', nl: 'Dutch', es: 'Spanish', it: 'Italian' }; // i18n-ignore: AI prompt

export const EvidenceMatches = z.object({
  matches: z.array(
    z.object({
      requirement: z.string().describe('Requirement reference, e.g. R3'),
      entries: z.array(z.string()).describe('Entry references that support it, e.g. E12; empty if none'),
      strength: z.enum(['strong', 'weak', 'gap']),
      reason: z.string().describe('One short sentence explaining the rating'),
    }),
  ),
});
export type EvidenceMatches = z.infer<typeof EvidenceMatches>;

const SYSTEM = `You help a job seeker see how well their own records back each requirement of a job posting.

You get numbered requirements (R1, R2, …) and numbered entries from the person's career vault (E1, E2, …).
For every requirement, return:
- entries: the vault entries that are real evidence for it (at most 4, best first). Only use references from the list.
- strength:
  - "strong": the entries clearly and directly show it (e.g. the right technology used in a real role or project, the degree itself, enough years).
  - "weak": related or partial evidence (adjacent technology, fewer years, only mentioned as a skill without a concrete use).
  - "gap": nothing in the vault supports it.
- reason: one short, specific sentence written for the person, naming the job, project or degree (e.g. "Used PyTorch for 3 years at Initech" or "No evidence of TPU work"). Never mention the R/E reference codes in the reason.

Judge only from the entries given; do not assume anything about the person that is not written there. Return one item per requirement.`;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

function describeEntry(e: VaultEntry): string {
  const fields = Object.entries(e.fields)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');
  return [`${ENTRY_TYPES[e.type].label}: ${e.title}`, fields, e.body ? clip(e.body.replace(/\s+/g, ' '), 300) : '', e.tags.length ? `tags: ${e.tags.join(', ')}` : '']
    .filter(Boolean)
    .join(' | ');
}

export interface MatchInput {
  title: string;
  company: string;
  requirements: Requirement[];
  entries: VaultEntry[];
}

/** Only must-have and nice-to-have requirements are matched; logistics entries (salary etc.) are never sent. */
export function matchableRequirements(reqs: Requirement[]) {
  return reqs.filter((r) => r.kind === 'must' || r.kind === 'nice');
}
export function shareableEntries(entries: VaultEntry[]) {
  return entries.filter((e) => e.type !== 'logistics');
}

/** The answer format for one request: only the reference codes that exist in this request are allowed. */
export function matchSchema(reqCount: number, entryCount: number): z.ZodType<EvidenceMatches> {
  const refs = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`) as [string, ...string[]];
  const entryRef = entryCount > 0 ? z.enum(refs('E', entryCount)) : z.string();
  return z.object({
    matches: z.array(
      z.object({
        requirement: reqCount > 0 ? z.enum(refs('R', reqCount)) : z.string(),
        entries: z.array(entryRef).describe('Entry references that support it, e.g. E12; empty if none'),
        strength: z.enum(['strong', 'weak', 'gap']),
        reason: z.string().describe('One short sentence explaining the rating, without reference codes'),
      }),
    ),
  });
}

export function matchEvidenceTask(input: MatchInput): AiTask<EvidenceMatches> {
  const reqs = matchableRequirements(input.requirements);
  const entries = shareableEntries(input.entries);
  const reqLines = reqs.map((r, i) => `R${i + 1} [${r.kind === 'must' ? 'must-have' : 'nice-to-have'}] ${r.text}`).join('\n');
  const entryLines = entries.map((e, i) => `E${i + 1} ${describeEntry(e)}`).join('\n');
  return {
    name: 'match-evidence',
    system: SYSTEM,
    // The reasons are read by the person, so they come back in the app's language; requirements and entries stay as written.
    prompt: `Role: ${input.title} at ${input.company}\n\n<requirements>\n${reqLines}\n</requirements>\n\n<vault>\n${entryLines || '(empty)'}\n</vault>\n\nWrite each reason in ${LANGUAGE_NAME[getLocale()]}.`, // i18n-ignore: AI prompt
    schema: matchSchema(reqs.length, entries.length),
    maxOutputTokens: 8000,
    effort: 'low',
  };
}

/** Removes leftover reference codes such as "(E5)" or "E1, E2" from a reason. */
export function cleanReason(reason: string): string {
  return reason
    .replace(/\s*\((?:[ER]\d+(?:\s*(?:,|and|&)\s*)?)+\)/g, '')
    .replace(/\b[ER]\d+\b/g, '')
    .replace(/\s+([,.;)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export interface EvidenceSuggestion {
  requirementId: Id;
  entryIds: Id[];
  strength: Strength;
  reason: string;
}

/** Maps the R/E references back to ids, dropping anything the model made up. */
export function toSuggestions(result: EvidenceMatches, input: MatchInput): EvidenceSuggestion[] {
  const reqs = matchableRequirements(input.requirements);
  const entries = shareableEntries(input.entries);
  const ref = (s: string, prefix: string) => {
    const m = s.trim().toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`));
    return m ? Number(m[1]) - 1 : -1;
  };
  const byReq = new Map<Id, EvidenceSuggestion>();
  for (const m of result.matches) {
    const r = reqs[ref(m.requirement, 'R')];
    if (!r || byReq.has(r.id)) continue;
    const entryIds = [...new Set(m.entries.map((e) => entries[ref(e, 'E')]?.id).filter((id): id is Id => Boolean(id)))].slice(0, 4);
    // A rating without evidence can only be a gap.
    const strength: Strength = entryIds.length === 0 ? 'gap' : m.strength;
    byReq.set(r.id, { requirementId: r.id, entryIds, strength, reason: cleanReason(m.reason) });
  }
  return reqs.flatMap((r) => (byReq.has(r.id) ? [byReq.get(r.id)!] : []));
}
