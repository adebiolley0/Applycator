/**
 * Real calls to an AI provider. Skipped unless AI_LIVE is set, so normal test runs cost nothing.
 *
 *   AI_LIVE=mistral MISTRAL_API_KEY=... npx vitest run src/ai/live.test.ts
 */
import { describe, expect, it } from 'vitest';
import { MistralProvider } from './providers/mistral';
import { analysePostingTask, PostingAnalysis } from './tasks/analysePosting';
import { pingTask } from './tasks/ping';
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
