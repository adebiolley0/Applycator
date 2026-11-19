import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { MistralProvider, toJsonSchema } from './providers/mistral';
import { createProvider } from './registry';
import { DEFAULT_AI_SETTINGS } from './defaults';
import { PostingAnalysis } from './tasks/analysePosting';

const completion = (content: string, finish_reason = 'stop') => ({
  id: 'cmpl_1',
  model: 'mistral-small-latest',
  choices: [{ index: 0, finish_reason, message: { role: 'assistant', content } }],
  usage: { prompt_tokens: 800, completion_tokens: 120, total_tokens: 920 },
});

function fakeApi(replies: { status?: number; json: unknown }[]) {
  const calls: { url: string; init: RequestInit; body: any }[] = [];
  const impl = (async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init!, body: JSON.parse(String(init!.body)) });
    const r = replies[Math.min(calls.length - 1, replies.length - 1)];
    return new Response(JSON.stringify(r.json), { status: r.status ?? 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { impl, calls };
}

const task = { name: 'my task!', system: 'Be precise.', prompt: 'Hi', schema: z.object({ answer: z.number(), note: z.string().nullable() }) };
const provider = (impl: typeof fetch) => new MistralProvider({ apiKey: 'mk-test', model: 'mistral-small-latest', fetch: impl, maxRetries: 1 });

describe('MistralProvider', () => {
  it('sends a strict JSON-schema request and returns validated data', async () => {
    const { impl, calls } = fakeApi([{ json: completion('{"answer": 7, "note": null}') }]);
    const r = await provider(impl).generate(task);
    expect(r).toEqual({ data: { answer: 7, note: null }, model: 'mistral-small-latest', usage: { inputTokens: 800, outputTokens: 120 } });
    const c = calls[0];
    expect(c.url).toBe('https://api.mistral.ai/v1/chat/completions');
    expect(new Headers(c.init.headers).get('authorization')).toBe('Bearer mk-test');
    expect(c.body.messages).toEqual([
      { role: 'system', content: 'Be precise.' },
      { role: 'user', content: 'Hi' },
    ]);
    expect(c.body.response_format.type).toBe('json_schema');
    expect(c.body.response_format.json_schema).toMatchObject({ name: 'my_task_', strict: true });
    expect(c.body.response_format.json_schema.schema).toMatchObject({
      type: 'object',
      required: ['answer', 'note'],
      additionalProperties: false,
    });
    expect(c.body.response_format.json_schema.schema.$schema).toBeUndefined();
  });

  it('retries a rate-limited request once, then succeeds', async () => {
    const { impl, calls } = fakeApi([{ status: 429, json: { message: 'slow down' } }, { json: completion('{"answer": 1, "note": "x"}') }]);
    const r = await provider(impl).generate(task);
    expect(calls).toHaveLength(2);
    expect(r.data.answer).toBe(1);
  });

  it.each([
    [401, 'auth'],
    [422, 'bad_request'],
    [404, 'bad_request'],
    [500, 'provider'],
  ])('maps HTTP %i to %s', async (status, kind) => {
    const { impl } = fakeApi([{ status, json: { message: 'nope' } }]);
    await expect(provider(impl).generate(task)).rejects.toMatchObject({ name: 'AiError', kind });
  });

  it('reports truncated, malformed and wrongly shaped answers', async () => {
    await expect(provider(fakeApi([{ json: completion('{"answer"', 'length') }]).impl).generate(task)).rejects.toMatchObject({ kind: 'truncated' });
    await expect(provider(fakeApi([{ json: completion('not json') }]).impl).generate(task)).rejects.toMatchObject({ kind: 'invalid_output' });
    await expect(provider(fakeApi([{ json: completion('{"answer": "7", "note": null}') }]).impl).generate(task)).rejects.toMatchObject({ kind: 'invalid_output' });
  });

  it('maps network failures after retrying', async () => {
    let n = 0;
    const failing = (async () => {
      n++;
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    await expect(provider(failing).generate(task)).rejects.toMatchObject({ kind: 'network' });
    expect(n).toBe(2);
  });

  it('turns the posting schema into a strict JSON schema', () => {
    const s = toJsonSchema(PostingAnalysis) as any;
    expect(s.additionalProperties).toBe(false);
    expect(s.properties.requirements.items.additionalProperties).toBe(false);
    expect(s.required).toEqual(['requirements', 'deadline', 'location', 'workModel', 'salary']);
  });

  it('uses the key saved for Mistral, not another provider’s', async () => {
    const settings = { ...DEFAULT_AI_SETTINGS, enabled: true, provider: 'mistral' as const, model: 'mistral-small-latest', apiKeys: { anthropic: 'sk-ant-x' } };
    await expect(createProvider(settings)).rejects.toMatchObject({ kind: 'not_configured' });
    const p = await createProvider({ ...settings, apiKeys: { ...settings.apiKeys, mistral: 'mk' } });
    expect(p.id).toBe('mistral');
  });
});
