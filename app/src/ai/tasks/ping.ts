import { z } from 'zod';
import type { AiTask } from '../types';

/** Tiny request used by "Test connection" in Settings. */
export function pingTask(): AiTask<{ ok: boolean }> {
  return {
    name: 'test-connection',
    system: 'You are a connection check. Answer with ok set to true.',
    prompt: 'Connection check.',
    schema: z.object({ ok: z.boolean() }),
    maxOutputTokens: 1000,
    effort: 'low',
  };
}
