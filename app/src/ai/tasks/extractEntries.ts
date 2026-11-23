import { z } from 'zod';
import type { AiTask } from '../types';
import type { EntryType, Id, VaultEntry } from '../../core/types';
import { ENTRY_TYPES, ENTRY_TYPE_ORDER, nowIso, uid } from '../../core/domain';

const ENTRY_TYPE_IDS = ENTRY_TYPE_ORDER as [EntryType, ...EntryType[]];

export const ExtractedEntries = z.object({
  entries: z.array(
    z.object({
      type: z.enum(ENTRY_TYPE_IDS),
      title: z.string(),
      body: z.string().describe('Description in the person’s own words from the document; empty if nothing to add'),
      fields: z.array(z.object({ key: z.string(), value: z.string() })).describe('Only keys allowed for this type'),
      tags: z.array(z.string()).describe('2 to 5 short lowercase keywords'),
    }),
  ),
});
export type ExtractedEntries = z.infer<typeof ExtractedEntries>;

// Built when a task is made, not at import time: the labels come from the app's messages.
const fieldGuide = () =>
  ENTRY_TYPE_ORDER.map((t) => {
    const def = ENTRY_TYPES[t];
    const keys = def.fields.map((f) => `${f.key}${f.type === 'month' ? ' (YYYY-MM)' : ''}`).join(', ');
    return `- ${t}: title = ${def.titleLabel}; body = ${def.bodyLabel}; field keys: ${keys || 'none'}`;
  }).join('\n');

const system = () => `You turn a person's CV, cover letter or similar document into structured entries for their personal career vault.

Entry types and their fields:
${fieldGuide()}

Rules:
- Use only facts stated in the document. Never invent employers, dates, numbers, skills or results.
- One entry per job, degree, project, award, publication or certification.
- Create a separate "accomplishment" entry for each concrete achievement, especially ones with a measurable result; put the number in the "metric" field and the job or project it belongs to in "context".
- Create one "skill" entry per distinct skill or tool that the document clearly claims (not every word in a list of buzzwords; group trivial variants).
- Do not create "logistics" entries for contact details (name, email, phone, address); you may create them for work authorisation, languages spoken or notice period if stated.
- Dates: YYYY-MM when the month is known, otherwise YYYY-01.
- A role, degree or project marked "present", "current", "now" or "today", or with no end date, is ongoing: do not include an "end" field for it at all. Never guess an end date.
- Only fill a field when the document states it. In particular, leave "level" out unless the document gives a level (e.g. "fluent", "native", "advanced"), and leave "category" out unless obvious from a heading.
- Keep wording close to the document; fix only obvious typos.`;

export function extractEntriesTask(input: { documentName: string; text: string }): AiTask<ExtractedEntries> {
  return {
    name: 'extract-entries',
    system: system(),
    prompt: `Document: ${input.documentName}\n\n<document>\n${input.text}\n</document>`,
    schema: ExtractedEntries,
    maxOutputTokens: 16000,
    effort: 'low',
  };
}

export interface EntryProposal {
  entry: VaultEntry;
  /** Set when an entry of the same type and title already exists in the vault. */
  duplicateOf?: Id;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Turns the AI answer into vault entries ready for review. Unknown field keys are dropped. */
export function toProposals(result: ExtractedEntries, existing: VaultEntry[], sourceDocId: Id): EntryProposal[] {
  const index = new Map(existing.map((e) => [`${e.type}|${norm(e.title)}`, e.id]));
  const seen = new Set<string>();
  const out: EntryProposal[] = [];
  for (const raw of result.entries) {
    const title = raw.title.trim();
    if (!title) continue;
    const key = `${raw.type}|${norm(title)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const allowed = new Set(ENTRY_TYPES[raw.type].fields.map((f) => f.key));
    const fields: Record<string, string> = {};
    for (const f of raw.fields) if (allowed.has(f.key) && f.value.trim()) fields[f.key] = f.value.trim();
    const now = nowIso();
    out.push({
      entry: {
        id: uid(),
        type: raw.type,
        title,
        body: raw.body.trim(),
        fields,
        tags: [...new Set(raw.tags.map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean))].slice(0, 6),
        sourceDocId,
        createdAt: now,
        updatedAt: now,
      },
      duplicateOf: index.get(key),
    });
  }
  return out;
}
