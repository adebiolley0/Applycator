import { db, getSettings } from '../db';
import { nowIso, uid } from '../core/domain';
import { createProvider } from './registry';
import { estimateCost } from './defaults';
import type { AiResult, AiSettings, AiTask } from './types';

/**
 * Runs an AI task with the provider chosen in Settings and records its token usage.
 * Throws AiError (see types.ts) on failure.
 */
export async function runAi<T>(task: AiTask<T>, opts: { signal?: AbortSignal; settings?: AiSettings } = {}): Promise<AiResult<T> & { costUsd?: number }> {
  const settings = opts.settings ?? (await getSettings()).ai;
  const provider = await createProvider(settings);
  const result = await provider.generate(task, opts.signal);
  const costUsd = estimateCost(settings.provider, settings.model.trim(), result.usage);
  await db.aiUsage.add({
    id: uid(),
    task: task.name,
    provider: settings.provider,
    model: result.model,
    inputTokens: result.usage.inputTokens,
    outputTokens: result.usage.outputTokens,
    costUsd,
    at: nowIso(),
  });
  return { ...result, costUsd };
}
