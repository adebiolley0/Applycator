import type { z } from 'zod';
import { t, type MessageKey } from '../i18n';

/**
 * Provider-agnostic AI contract. Features describe a task (instructions, input,
 * expected output shape as a zod schema); a provider adapter turns it into
 * a request for its own API and returns validated data.
 */

export type ProviderId = 'anthropic' | 'mistral';

export interface AiSettings {
  enabled: boolean;
  provider: ProviderId;
  model: string;
  /** One key per provider, stored only on this device. */
  apiKeys: Partial<Record<ProviderId, string>>;
}

export interface AiTask<T> {
  /** Short id used for usage tracking, e.g. "analyse-posting". */
  name: string;
  /** Stable instructions (kept identical across calls so providers can cache them). */
  system: string;
  /** The variable input for this call. */
  prompt: string;
  /** Shape of the answer. Providers must return data that passes this schema. */
  schema: z.ZodType<T>;
  /** Upper bound for the answer length. */
  maxOutputTokens?: number;
  /** Hint for how hard the model should think. Providers map it to their own setting. */
  effort?: 'low' | 'medium' | 'high';
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiResult<T> {
  data: T;
  usage: AiUsage;
  model: string;
}

export interface AiProvider {
  readonly id: ProviderId;
  generate<T>(task: AiTask<T>, signal?: AbortSignal): Promise<AiResult<T>>;
}

export type AiErrorKind =
  | 'not_configured'
  | 'auth'
  | 'rate_limit'
  | 'network'
  | 'refused'
  | 'truncated'
  | 'invalid_output'
  | 'bad_request'
  | 'provider';

/** Every provider maps its failures onto these kinds, so the UI can explain them the same way. */
export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'AiError';
  }
}

/** What people are told for each kind of failure (message keys, looked up when shown). */
export const AI_ERROR_TEXT: Record<AiErrorKind, MessageKey> = {
  not_configured: 'ai.errorNotConfigured',
  auth: 'ai.errorAuth',
  rate_limit: 'ai.errorRateLimit',
  network: 'ai.errorNetwork',
  refused: 'ai.errorRefused',
  truncated: 'ai.errorTruncated',
  invalid_output: 'ai.errorInvalidOutput',
  bad_request: 'ai.errorBadRequest',
  provider: 'ai.errorProvider',
};

export function aiErrorMessage(e: unknown): string {
  return e instanceof AiError ? t(AI_ERROR_TEXT[e.kind]) : e instanceof Error ? e.message : String(e);
}
