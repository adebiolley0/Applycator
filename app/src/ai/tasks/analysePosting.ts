import { z } from 'zod';
import type { AiTask } from '../types';
import type { Requirement, RequirementKind } from '../../core/types';

export const PostingAnalysis = z.object({
  requirements: z.array(
    z.object({
      text: z.string().describe('One requirement or responsibility, close to the original wording, one idea per item'),
      kind: z.enum(['must', 'nice', 'responsibility', 'logistics']),
      section: z.string().describe('Heading of the posting section it came from, or empty'),
    }),
  ),
  deadline: z.string().nullable().describe('Application deadline as YYYY-MM-DD, or null if not stated'),
  location: z.string().nullable(),
  workModel: z.enum(['On-site', 'Hybrid', 'Remote']).nullable(),
  salary: z.string().nullable().describe('Salary or range as written, or null'),
});
export type PostingAnalysis = z.infer<typeof PostingAnalysis>;

const SYSTEM = `You read job postings for a job seeker and turn them into a checklist.

Classify every requirement-like statement in the posting:
- "must": stated as required, minimum, essential, or listed under requirements/qualifications without softening words.
- "nice": preferred, bonus, plus, ideally, nice to have.
- "responsibility": what the person will do in the role.
- "logistics": location, travel, visa or work authorisation, start date, contract type, working hours, clearance.

Rules:
- Split bullets that combine several distinct requirements into separate items; keep one idea per item.
- Keep the original meaning and key terms (technologies, years, degrees). Do not invent requirements that are not in the text.
- Skip company marketing, benefits, perks, and equal-opportunity statements.
- Only return a deadline, location, work model or salary if the posting states it.`;

export function analysePostingTask(input: { title: string; company: string; text: string }): AiTask<PostingAnalysis> {
  return {
    name: 'analyse-posting',
    system: SYSTEM,
    prompt: `Role: ${input.title}\nCompany: ${input.company}\n\n<posting>\n${input.text}\n</posting>`,
    schema: PostingAnalysis,
    maxOutputTokens: 8000,
    effort: 'low',
  };
}

/** A requirement the user has worked on (rated, linked evidence, note) must never be replaced by AI. */
export const isTouched = (r: Requirement) => Boolean(r.strength || r.entryIds.length || r.note.trim());

export interface RequirementMerge {
  removeIds: string[];
  add: { text: string; kind: RequirementKind; section: string }[];
  kept: number;
}

/**
 * Replaces untouched requirements with the AI's list, keeping everything the user worked on.
 * AI items that duplicate a kept requirement are dropped.
 */
export function mergeRequirements(existing: Requirement[], ai: PostingAnalysis['requirements']): RequirementMerge {
  const kept = existing.filter(isTouched);
  const keptTexts = new Set(kept.map((r) => normalise(r.text)));
  const seen = new Set<string>();
  const add = ai
    .map((r) => ({ text: r.text.trim(), kind: r.kind, section: r.section.trim() }))
    .filter((r) => {
      const key = normalise(r.text);
      if (!key || keptTexts.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return { removeIds: existing.filter((r) => !isTouched(r)).map((r) => r.id), add, kept: kept.length };
}

const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
