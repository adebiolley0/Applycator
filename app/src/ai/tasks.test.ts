import { describe, expect, it } from 'vitest';
import type { Requirement, VaultEntry } from '../core/types';
import { extractEntriesTask, toProposals, ExtractedEntries } from './tasks/extractEntries';
import { cleanReason, matchEvidenceTask, matchSchema, toSuggestions } from './tasks/matchEvidence';
import { toJsonSchema } from './providers/mistral';

const entry = (id: string, patch: Partial<VaultEntry>): VaultEntry => ({
  id,
  type: 'skill',
  title: '',
  body: '',
  fields: {},
  tags: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...patch,
});
const req = (id: string, kind: Requirement['kind'], text: string): Requirement => ({
  id,
  applicationId: 'a',
  kind,
  text,
  section: '',
  entryIds: [],
  note: '',
  order: 0,
});

describe('extract entries', () => {
  it('puts the document in the prompt and lists field keys per type', () => {
    const t = extractEntriesTask({ documentName: 'cv.pdf', text: 'Jane Doe' });
    expect(t.prompt).toContain('<document>\nJane Doe\n</document>');
    expect(t.system).toContain('experience: title = Role');
    expect(t.system).toContain('start (YYYY-MM)');
  });

  it('builds entries, drops unknown fields, flags duplicates and repeats', () => {
    const existing = [entry('old', { type: 'skill', title: 'Python' })];
    const result: ExtractedEntries = {
      entries: [
        {
          type: 'experience',
          title: 'Data Engineer',
          body: 'Built pipelines.',
          fields: [
            { key: 'company', value: 'Initech' },
            { key: 'start', value: '2021-03' },
            { key: 'salary', value: 'secret' },
            { key: 'location', value: '  ' },
          ],
          tags: ['Data', '#pipelines', 'data'],
        },
        { type: 'skill', title: 'python', body: '', fields: [], tags: [] },
        { type: 'skill', title: 'SQL', body: '', fields: [], tags: [] },
        { type: 'skill', title: 'SQL ', body: '', fields: [], tags: [] },
        { type: 'award', title: '  ', body: '', fields: [], tags: [] },
      ],
    };
    const p = toProposals(result, existing, 'doc1');
    expect(p.map((x) => [x.entry.type, x.entry.title, x.duplicateOf])).toEqual([
      ['experience', 'Data Engineer', undefined],
      ['skill', 'python', 'old'],
      ['skill', 'SQL', undefined],
    ]);
    expect(p[0].entry.fields).toEqual({ company: 'Initech', start: '2021-03' });
    expect(p[0].entry.tags).toEqual(['data', 'pipelines']);
    expect(p[0].entry.sourceDocId).toBe('doc1');
  });

  it('has a strict schema providers accept', () => {
    const s = toJsonSchema(ExtractedEntries) as any;
    expect(s.properties.entries.items.properties.type.enum).toContain('accomplishment');
    expect(s.properties.entries.items.additionalProperties).toBe(false);
  });
});

describe('match evidence', () => {
  const requirements = [
    req('r1', 'must', 'Strong Python'),
    req('r2', 'responsibility', 'Run experiments'),
    req('r3', 'nice', 'Experience with TPUs'),
    req('r4', 'must', 'MSc in computer science'),
  ];
  const entries = [
    entry('e1', { type: 'skill', title: 'Python', tags: ['python'] }),
    entry('e2', { type: 'logistics', title: 'Salary expectations', fields: { value: '120k' } }),
    entry('e3', { type: 'education', title: 'MSc Computer Science', fields: { school: 'ETH', end: '2019-09' } }),
  ];
  const input = { title: 'ML Engineer', company: 'Acme', requirements, entries };

  it('numbers only must/nice requirements and never sends logistics entries', () => {
    const t = matchEvidenceTask(input);
    expect(t.prompt).toContain('R1 [must-have] Strong Python');
    expect(t.prompt).toContain('R2 [nice-to-have] Experience with TPUs');
    expect(t.prompt).toContain('R3 [must-have] MSc in computer science');
    expect(t.prompt).not.toContain('Run experiments');
    expect(t.prompt).not.toContain('Salary');
    expect(t.prompt).not.toContain('120k');
    expect(t.prompt).toContain('E2 Education: MSc Computer Science | school: ETH; end: 2019-09');
  });

  it('maps references back to ids and ignores made-up ones', () => {
    const s = toSuggestions(
      {
        matches: [
          { requirement: 'R1', entries: ['E1', 'E9', 'e1'], strength: 'strong', reason: 'Python listed as a skill' },
          { requirement: 'r3', entries: ['E2'], strength: 'strong', reason: 'MSc' },
          { requirement: 'R2', entries: [], strength: 'weak', reason: 'No TPU work' },
          { requirement: 'R7', entries: ['E1'], strength: 'strong', reason: 'invented' },
          { requirement: 'R1', entries: [], strength: 'gap', reason: 'duplicate answer' },
        ],
      },
      input,
    );
    expect(s).toEqual([
      { requirementId: 'r1', entryIds: ['e1'], strength: 'strong', reason: 'Python listed as a skill' },
      { requirementId: 'r3', entryIds: [], strength: 'gap', reason: 'No TPU work' },
      { requirementId: 'r4', entryIds: ['e3'], strength: 'strong', reason: 'MSc' },
    ]);
  });
});

it('cleans reference codes out of reasons', () => {
  expect(cleanReason('Expert Python (E9) used in real projects (E1, E2).')).toBe('Expert Python used in real projects.');
  expect(cleanReason('MSc from ETH Zurich (E6 and E7)')).toBe('MSc from ETH Zurich');
  expect(cleanReason('No evidence of TPU work.')).toBe('No evidence of TPU work.');
});

it('only allows reference codes that exist in the request', () => {
  const schema = matchSchema(2, 3);
  const ok = { matches: [{ requirement: 'R2', entries: ['E3'], strength: 'strong', reason: 'x' }] };
  expect(schema.safeParse(ok).success).toBe(true);
  expect(schema.safeParse({ matches: [{ requirement: 'R3', entries: [], strength: 'gap', reason: 'x' }] }).success).toBe(false);
  expect(schema.safeParse({ matches: [{ requirement: 'R1', entries: ['Led a team of 4'], strength: 'strong', reason: 'x' }] }).success).toBe(false);
  const json = toJsonSchema(schema) as any;
  expect(json.properties.matches.items.properties.entries.items.enum).toEqual(['E1', 'E2', 'E3']);
});
