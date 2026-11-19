import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { AiError, type AiProvider, type AiResult, type AiTask } from '../types';

export interface AnthropicOptions {
  apiKey: string;
  model: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
  maxRetries?: number;
}

/** Claude adapter: structured outputs through the official SDK. */
export class AnthropicProvider implements AiProvider {
  readonly id = 'anthropic' as const;
  private client: Anthropic;

  constructor(private opts: AnthropicOptions) {
    this.client = new Anthropic({
      apiKey: opts.apiKey,
      // Use only the key from Settings: never pick up tokens, profiles or endpoints from the environment.
      authToken: null,
      baseURL: 'https://api.anthropic.com',
      // The app runs on the user's own device with the user's own key; there is no server to hide it behind.
      dangerouslyAllowBrowser: true,
      maxRetries: opts.maxRetries ?? 2,
      timeout: 120_000,
      ...(opts.fetch ? { fetch: opts.fetch } : {}),
    });
  }

  async generate<T>(task: AiTask<T>, signal?: AbortSignal): Promise<AiResult<T>> {
    let response;
    try {
      response = await this.client.messages.create(
        {
          model: this.opts.model,
          max_tokens: task.maxOutputTokens ?? 8000,
          system: task.system,
          messages: [{ role: 'user', content: task.prompt }],
          output_config: { format: zodOutputFormat(task.schema), effort: task.effort ?? 'low' },
        },
        { signal },
      );
    } catch (e) {
      throw mapError(e);
    }

    // Check why the model stopped before reading the answer.
    if (response.stop_reason === 'refusal') throw new AiError('refused', 'The model declined this request.');
    if (response.stop_reason === 'max_tokens') throw new AiError('truncated', 'The answer hit the output limit.');
    const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new AiError('invalid_output', 'The answer was not valid JSON.');
    }
    // The schema is the contract with the feature, whatever the provider.
    const checked = task.schema.safeParse(json);
    if (!checked.success) throw new AiError('invalid_output', checked.error.message);

    return {
      data: checked.data,
      model: response.model,
      usage: {
        inputTokens:
          response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0),
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}

function mapError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new AiError('auth', e.message, e);
  if (e instanceof Anthropic.RateLimitError) return new AiError('rate_limit', e.message, e);
  if (e instanceof Anthropic.NotFoundError || e instanceof Anthropic.BadRequestError) return new AiError('bad_request', e.message, e);
  if (e instanceof Anthropic.APIConnectionError) return new AiError('network', e.message, e);
  if (e instanceof Anthropic.APIError) {
    if (e.status === 529 || (e.status ?? 0) >= 500) return new AiError('provider', e.message, e);
    return new AiError('provider', e.message, e);
  }
  if (e instanceof Error && /schema|parse|JSON/i.test(e.message)) return new AiError('invalid_output', e.message, e);
  return new AiError('provider', e instanceof Error ? e.message : String(e), e);
}
