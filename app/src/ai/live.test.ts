/**
 * Real calls to an AI provider. Skipped unless AI_LIVE is set, so normal test runs cost nothing.
 *
 *   AI_LIVE=mistral MISTRAL_API_KEY=... npx vitest run src/ai/live.test.ts
 */
import { describe, expect, it } from 'vitest';
import { MistralProvider } from './providers/mistral';
import { analysePostingTask, PostingAnalysis } from './tasks/analysePosting';
import { pingTask } from './tasks/ping';
import { extractEntriesTask, toProposals } from './tasks/extractEntries';
import { matchEvidenceTask, toSuggestions } from './tasks/matchEvidence';
import type { Requirement } from '../core/types';
import { writeFileSync } from 'node:fs';
import { EnvHttpProxyAgent, fetch as undiciFetch } from 'undici';

// Go through HTTPS_PROXY when one is set (e.g. a sandbox that adds the API key on the way out).
const dispatcher = new EnvHttpProxyAgent();
const proxiedFetch = ((url: string, init?: RequestInit) => undiciFetch(url, { ...(init as object), dispatcher })) as unknown as typeof fetch;

const live = process.env.AI_LIVE === 'mistral';

const POSTING = `Machine Learning Engineer, Research Platform

About us
We build tools that help scientists run experiments at scale. We value curiosity and kindness.

What you'll do
- Design and maintain distributed training pipelines (PyTorch, Kubernetes)
- Work closely with research scientists to turn prototypes into reliable tools
- Own on-call for the training platform one week per month

What we're looking for
- 4+ years of software engineering experience, including 2+ in machine learning
- Strong Python; experience with PyTorch or JAX
- MSc or PhD in computer science or a related field, or equivalent experience

Nice to have
- Publications at NeurIPS, ICML or ICLR
- Experience with TPUs

Location: London, hybrid (3 days per week in the office). Visa sponsorship available.
Salary: £95,000 – £125,000.
Applications close on 15 January 2027.

Benefits
- 30 days holiday
- Free lunch`;

describe.skipIf(!live)('Mistral (live)', () => {
  const provider = new MistralProvider({ apiKey: process.env.MISTRAL_API_KEY ?? 'proxy-injected', model: process.env.MISTRAL_MODEL ?? 'mistral-small-latest', fetch: proxiedFetch });

  it('answers the connection check', async () => {
    const r = await provider.generate(pingTask());
    expect(r.data.ok).toBe(true);
    expect(r.usage.inputTokens).toBeGreaterThan(0);
  }, 60_000);

  it('analyses a real posting', async () => {
    const r = await provider.generate(analysePostingTask({ title: 'Machine Learning Engineer', company: 'Example Labs', text: POSTING }));
    const a: PostingAnalysis = r.data;
    console.log(JSON.stringify({ model: r.model, usage: r.usage, ...a }, null, 2));

    const find = (re: RegExp) => a.requirements.find((x) => re.test(x.text));
    expect(find(/python/i)?.kind).toBe('must');
    expect(find(/neurips|icml|iclr|publication/i)?.kind).toBe('nice');
    expect(find(/training pipelines/i)?.kind).toBe('responsibility');
    expect(a.requirements.some((x) => /lunch|holiday/i.test(x.text))).toBe(false);
    expect(a.deadline).toBe('2027-01-15');
    expect(a.workModel).toBe('Hybrid');
    expect(a.location ?? '').toMatch(/London/);
    expect(a.salary ?? '').toMatch(/95/);
  }, 120_000);
});

const CV = `JANE DOE
London · jane.doe@example.com · +44 7700 900000 · github.com/janedoe

EXPERIENCE
Senior Data Engineer, Initech, London                                    Mar 2021 – present
- Rebuilt the batch pipeline in Python and Airflow, cutting nightly processing time from 6h to 1.5h
- Led a team of 4 engineers migrating 120 jobs from Hadoop to Spark on Kubernetes
- Introduced data quality checks that reduced incident tickets by 35%

Machine Learning Engineer, Globex, Paris                                 Sep 2018 – Feb 2021
- Trained and deployed PyTorch recommendation models serving 2M users
- Built the feature store used by 3 product teams

EDUCATION
MSc Computer Science (Machine Learning), ETH Zurich                      2016 – 2018
Thesis: Efficient attention for long documents. Grade: 5.6/6
BSc Mathematics, University of Lyon                                      2013 – 2016

PUBLICATIONS
"Sparse attention for long documents", NeurIPS Workshop on Efficient ML, 2018

SKILLS
Python, SQL, PyTorch, Spark, Airflow, Kubernetes, Terraform
Languages: English (fluent), French (native)

AWARDS
Initech Engineering Excellence Award, 2023`;

describe.skipIf(!live)('CV extraction and evidence matching (live)', () => {
  const provider = new MistralProvider({ apiKey: process.env.MISTRAL_API_KEY ?? 'proxy-injected', model: process.env.MISTRAL_MODEL ?? 'mistral-small-latest', fetch: proxiedFetch });
  const out = process.env.AI_LIVE_OUT;

  it('extracts vault entries from a CV and matches them to a posting', async () => {
    const extracted = await provider.generate(extractEntriesTask({ documentName: 'jane-cv.pdf', text: CV }));
    const proposals = toProposals(extracted.data, [], 'doc');
    const entries = proposals.map((p) => p.entry);
    const has = (type: string, re: RegExp) => entries.some((e) => e.type === type && re.test(`${e.title} ${e.body} ${Object.values(e.fields).join(' ')}`));

    expect(has('experience', /Senior Data Engineer/)).toBe(true);
    expect(has('experience', /Machine Learning Engineer/)).toBe(true);
    expect(has('education', /MSc/)).toBe(true);
    expect(has('accomplishment', /6h|1\.5h|processing time/i)).toBe(true);
    expect(has('skill', /PyTorch/)).toBe(true);
    expect(has('publication', /Sparse attention/i)).toBe(true);
    // Contact details must not become entries.
    expect(entries.some((e) => /jane\.doe@|7700/.test(`${e.title} ${e.body} ${Object.values(e.fields).join(' ')}`))).toBe(false);
    const exp = entries.find((e) => e.type === 'experience' && /Senior Data Engineer/.test(e.title));
    expect(exp?.fields.company).toMatch(/Initech/);
    expect(exp?.fields.start).toBe('2021-03');
    expect(exp?.fields.end ?? '').toBe('');
    expect(entries.filter((e) => e.type === 'skill' && /Python|PyTorch|SQL/.test(e.title)).every((e) => !e.fields.level)).toBe(true);

    const reqs: Requirement[] = [
      ['must', '4+ years of software engineering experience, including 2+ in machine learning'],
      ['must', 'Strong Python'],
      ['must', 'Experience with PyTorch or JAX'],
      ['must', 'MSc or PhD in computer science or a related field'],
      ['nice', 'Publications at NeurIPS, ICML or ICLR'],
      ['nice', 'Experience with TPUs'],
      ['responsibility', 'Own on-call for the training platform'],
    ].map(([kind, text], i) => ({ id: `r${i}`, applicationId: 'a', kind: kind as Requirement['kind'], text, section: '', entryIds: [], note: '', order: i }));
    const input = { title: 'ML Engineer', company: 'Example Labs', requirements: reqs, entries };
    const matched = await provider.generate(matchEvidenceTask(input));
    const suggestions = toSuggestions(matched.data, input);
    const s = (i: number) => suggestions.find((x) => x.requirementId === `r${i}`);
    if (out) {
      const title = (id: string) => entries.find((e) => e.id === id)?.title;
      writeFileSync(out, JSON.stringify({
        extraction: { usage: extracted.usage, entries: entries.map((e) => ({ type: e.type, title: e.title, fields: e.fields, body: e.body, tags: e.tags })) },
        raw: matched.data.matches,
        matching: { usage: matched.usage, suggestions: suggestions.map((x) => ({ requirement: reqs.find((r) => r.id === x.requirementId)?.text, strength: x.strength, evidence: x.entryIds.map(title), reason: x.reason })) },
      }, null, 2));
    }

    expect(suggestions).toHaveLength(6);
    expect(s(1)?.strength).toBe('strong');
    expect(s(2)?.strength).toBe('strong');
    expect(s(3)?.strength).toBe('strong');
    expect(s(5)?.strength).toBe('gap');
    expect(s(5)?.entryIds).toEqual([]);
    expect(s(1)?.entryIds.length).toBeGreaterThan(0);
    expect(suggestions.every((x) => !/\b[ER]\d+\b/.test(x.reason))).toBe(true);

  }, 180_000);
});
