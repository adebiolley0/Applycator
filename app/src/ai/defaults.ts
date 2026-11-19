import type { AiSettings, AiUsage, ProviderId } from './types';

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  defaultModel: string;
  suggestedModels: string[];
  keyHint: string;
  keyUrl: string;
  /** USD per million tokens, for the cost estimate shown in Settings. */
  prices: Record<string, { input: number; output: number }>;
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    defaultModel: 'claude-haiku-5-5',
    suggestedModels: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'],
    keyHint: 'Starts with sk-ant-',
    keyUrl: 'https://platform.claude.com/settings/keys',
    prices: {
      'claude-haiku-5-5': { input: 0.1, output: 0.5 },
      'claude-sonnet-5-5': { input: 2, output: 10 },
      'claude-opus-5-5': { input: 4, output: 20 },
    },
  },
  {
    id: 'mistral',
    label: 'Mistral',
    defaultModel: 'mistral-small-latest',
    suggestedModels: ['mistral-small-latest', 'mistral-medium-latest', 'mistral-large-latest'],
    keyHint: 'From the Mistral console (La Plateforme)',
    keyUrl: 'https://console.mistral.ai/api-keys',
    // Prices change often; add them here when confirmed. Unknown models show tokens only.
    prices: {},
  },
];

export const providerInfo = (id: ProviderId) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];

export const DEFAULT_AI_SETTINGS: AiSettings = {
  enabled: false,
  provider: 'anthropic',
  model: PROVIDERS[0].defaultModel,
  apiKeys: {},
};

/** The API key for the selected provider. */
export const keyFor = (s: AiSettings) => (s.apiKeys?.[s.provider] ?? '').trim();

export function isAiReady(s: AiSettings): boolean {
  return s.enabled && Boolean(keyFor(s)) && Boolean(s.model.trim());
}

/** Estimated cost in USD, or undefined when the model's price is unknown. */
export function estimateCost(provider: ProviderId, model: string, usage: AiUsage): number | undefined {
  const price = providerInfo(provider).prices[model];
  if (!price) return undefined;
  return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
}
