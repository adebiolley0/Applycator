import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AnthropicProvider } from './providers/anthropic';
import { createProvider } from './registry';
import { estimateCost, isAiReady, DEFAULT_AI_SETTINGS } from './defaults';
import { AiError } from './types';
import { analysePostingTask, mergeRequirements, PostingAnalysis } from './tasks/analysePosting';
import type { Requirement } from '../core/types';

type Captured = { url: string; headers: Headers; body: any };

/** Fake fetch that answers like the Messages API and records the request. */
function fakeApi(reply: { status?: number; json: unknown }, captured: Captured[] = []) {
  const impl = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : undefined;
    const headers = new Headers(request?.headers ?? init?.headers);
    const raw = request ? await request.clone().text() : init?.body ? String(init.body) : '';
    captured.push({ url: request?.url ?? String(input), headers, body: raw ? JSON.parse(raw) : undefined });
    return new Response(JSON.stringify(reply.json), { status: reply.status ?? 200, headers: { 'content-type': 'application/json' } });
  };
  return { impl: impl as typeof fetch, captured };
}

const message = (text: string, stop_reason = 'end_turn') => ({
  id: 'msg_1',
  type: 'message',
  role: 'assistant',
  model: 'claude-haiku-5-5',
  content: [{ type: 'text', text }],
  stop_reason,
  stop_sequence: null,
  usage: { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
});

const task = {
  name: 'test',
  system: 'Be helpful.',
  prompt: 'Hello',
  schema: z.object({ answer: z.number() }),
};

const provider = (impl: typeof fetch) => new AnthropicProvider({ apiKey: 'sk-ant-test', model: 'claude-haiku-5-5', fetch: impl, maxRetries: 0 });

describe('AnthropicProvider', () => {
  it('sends a structured-output request and returns validated data with usage', async () => {
    const { impl, captured } = fakeApi({ json: message('{"answer": 4}') });
    const r = await provider(impl).generate(task);
    expect(r.data).toEqual({ answer: 4 });
    expect(r.usage).toEqual({ inputTokens: 1200, outputTokens: 300 });
    expect(r.model).toBe('claude-haiku-5-5');

    const req = captured[0];
    expect(req.url).toBe('https://api.anthropic.com/v1/messages');
    // The key from Settings, and nothing picked up from the environment.
    expect(req.headers.get('authorization')).toBe('Bearer sk-ant-test');
    expect(req.headers.get('anthropic-dangerous-direct-browser-access')).toBe('true');
    expect(req.body).toMatchObject({
      model: 'claude-haiku-5-5',
      system: 'Be helpful.',
      messages: [{ role: 'user', content: 'Hello' }],
      output_config: { effort: 'low', format: { type: 'json_schema' } },
    });
    expect(req.body.output_config.format.schema.properties.answer.type).toBe('number');
  });

  it.each([
    [401, 'auth'],
    [403, 'auth'],
    [429, 'rate_limit'],
    [400, 'bad_request'],
    [404, 'bad_request'],
    [500, 'provider'],
    [529, 'provider'],
  ])('maps HTTP %i to %s', async (status, kind) => {
    const { impl } = fakeApi({ status, json: { type: 'error', error: { type: 'x', message: 'nope' } } });
    await expect(provider(impl).generate(task)).rejects.toMatchObject({ name: 'AiError', kind });
  });

  it('reports refusals, truncation and wrong shapes', async () => {
    await expect(provider(fakeApi({ json: message('', 'refusal') }).impl).generate(task)).rejects.toMatchObject({ kind: 'refused' });
    await expect(provider(fakeApi({ json: message('{"answer"', 'max_tokens') }).impl).generate(task)).rejects.toMatchObject({ kind: 'truncated' });
    await expect(provider(fakeApi({ json: message('{"answer": "four"}') }).impl).generate(task)).rejects.toMatchObject({ kind: 'invalid_output' });
  });

  it('maps network failures', async () => {
    const failing = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    await expect(provider(failing).generate(task)).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('registry', () => {
  it('refuses to build a provider until AI is set up', async () => {
    expect(isAiReady(DEFAULT_AI_SETTINGS)).toBe(false);
    await expect(createProvider(DEFAULT_AI_SETTINGS)).rejects.toBeInstanceOf(AiError);
    const p = await createProvider({ ...DEFAULT_AI_SETTINGS, enabled: true, apiKeys: { anthropic: ' sk-ant-x ' } });
    expect(p.id).toBe('anthropic');
  });
  it('estimates cost for known models only', () => {
    expect(estimateCost('anthropic', 'claude-haiku-5-5', { inputTokens: 1_000_000, outputTokens: 1_000_000 })).toBeCloseTo(0.6);
    expect(estimateCost('anthropic', 'some-other-model', { inputTokens: 1, outputTokens: 1 })).toBeUndefined();
  });
});

describe('analyse posting', () => {
  it('builds a prompt that carries the posting', () => {
    const t = analysePostingTask({ title: 'ML Engineer', company: 'Acme', text: 'Must know Python' });
    expect(t.prompt).toContain('<posting>\nMust know Python\n</posting>');
    expect(t.prompt).toContain('Role: ML Engineer');
  });

  it('accepts a full analysis and rejects unknown kinds', () => {
    const ok = PostingAnalysis.safeParse({
      requirements: [{ text: 'Python', kind: 'must', section: 'Requirements' }],
      deadline: null,
      location: 'London',
      workModel: 'Hybrid',
      salary: null,
    });
    expect(ok.success).toBe(true);
    expect(PostingAnalysis.safeParse({ requirements: [{ text: 'x', kind: 'maybe', section: '' }], deadline: null, location: null, workModel: null, salary: null }).success).toBe(false);
  });

  const req = (id: string, text: string, patch: Partial<Requirement> = {}): Requirement => ({
    id,
    applicationId: 'a',
    kind: 'ignore',
    text,
    section: '',
    entryIds: [],
    note: '',
    order: 0,
    ...patch,
  });

  it('keeps requirements the user worked on and replaces the rest', () => {
    const existing = [
      req('1', 'Strong Python skills', { strength: 'strong' }),
      req('2', 'Free lunch'),
      req('3', 'Knows SQL', { entryIds: ['e1'] }),
      req('4', 'Some line', { note: 'ask about this' }),
    ];
    const m = mergeRequirements(existing, [
      { text: 'Strong Python skills.', kind: 'must', section: 'Requirements' },
      { text: 'Experience with JAX', kind: 'nice', section: 'Nice to have' },
      { text: 'experience with jax', kind: 'nice', section: '' },
      { text: '  ', kind: 'must', section: '' },
    ]);
    expect(m.removeIds).toEqual(['2']);
    expect(m.kept).toBe(3);
    expect(m.add).toEqual([{ text: 'Experience with JAX', kind: 'nice', section: 'Nice to have' }]);
  });
});
