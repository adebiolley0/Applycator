import { z } from 'zod';
import { AiError, type AiProvider, type AiResult, type AiTask } from '../types';

export interface MistralOptions {
  apiKey: string;
  model: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
  baseUrl?: string;
  maxRetries?: number;
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** Mistral adapter: chat completions with a strict JSON schema response format. */
export class MistralProvider implements AiProvider {
  readonly id = 'mistral' as const;

  constructor(private opts: MistralOptions) {}

  async generate<T>(task: AiTask<T>, signal?: AbortSignal): Promise<AiResult<T>> {
    const body = {
      model: this.opts.model,
      max_tokens: task.maxOutputTokens ?? 8000,
      messages: [
        { role: 'system', content: task.system },
        { role: 'user', content: task.prompt },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: safeName(task.name), strict: true, schema: toJsonSchema(task.schema) },
      },
    };

    const res = await this.post(body, signal);
    const json = (await res.json().catch(() => ({}))) as MistralResponse;
    const choice = json.choices?.[0];
    if (choice?.finish_reason === 'length' || choice?.finish_reason === 'model_length') {
      throw new AiError('truncated', 'The answer hit the output limit.');
    }
    const text = typeof choice?.message?.content === 'string' ? choice.message.content : '';
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new AiError('invalid_output', 'The answer was not valid JSON.');
    }
    const checked = task.schema.safeParse(parsed);
    if (!checked.success) throw new AiError('invalid_output', checked.error.message);
    return {
      data: checked.data,
      model: json.model ?? this.opts.model,
      usage: { inputTokens: json.usage?.prompt_tokens ?? 0, outputTokens: json.usage?.completion_tokens ?? 0 },
    };
  }

  private async post(body: unknown, signal?: AbortSignal): Promise<Response> {
    const doFetch = this.opts.fetch ?? fetch;
    const retries = this.opts.maxRetries ?? 2;
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await doFetch(`${this.opts.baseUrl ?? 'https://api.mistral.ai'}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${this.opts.apiKey}` },
          body: JSON.stringify(body),
          signal,
        });
      } catch (e) {
        if (signal?.aborted) throw new AiError('network', 'The request was cancelled.', e);
        if (attempt < retries) {
          await wait(attempt);
          continue;
        }
        throw new AiError('network', e instanceof Error ? e.message : String(e), e);
      }
      if (res.ok) return res;
      if (RETRYABLE.has(res.status) && attempt < retries) {
        await wait(attempt, res.headers.get('retry-after'));
        continue;
      }
      const detail = await res.text().catch(() => '');
      throw new AiError(kindFor(res.status), `Mistral answered ${res.status}: ${detail.slice(0, 300)}`);
    }
  }
}

interface MistralResponse {
  model?: string;
  choices?: { finish_reason?: string; message?: { content?: unknown } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

function kindFor(status: number) {
  if (status === 401 || status === 403) return 'auth' as const;
  if (status === 429) return 'rate_limit' as const;
  if (status === 400 || status === 404 || status === 422) return 'bad_request' as const;
  return 'provider' as const;
}

const wait = (attempt: number, retryAfter?: string | null) => {
  const seconds = Number(retryAfter);
  const ms = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 20_000) : 500 * 2 ** attempt;
  return new Promise((r) => setTimeout(r, ms));
};

const safeName = (name: string) => name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'answer';

/** JSON Schema for the task's zod schema, without the meta keys some providers reject. */
export function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io: 'output' }) as Record<string, unknown>;
  return rest;
}
