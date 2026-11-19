import { AiError, type AiProvider, type AiSettings } from './types';
import { isAiReady, keyFor } from './defaults';

/** Builds the adapter for the provider chosen in Settings. Adapters load on first use only. */
export async function createProvider(s: AiSettings, fetchImpl?: typeof fetch): Promise<AiProvider> {
  if (!isAiReady(s)) throw new AiError('not_configured', 'AI is not configured.');
  switch (s.provider) {
    case 'anthropic': {
      const { AnthropicProvider } = await import('./providers/anthropic');
      return new AnthropicProvider({ apiKey: keyFor(s), model: s.model.trim(), fetch: fetchImpl });
    }
    case 'mistral': {
      const { MistralProvider } = await import('./providers/mistral');
      return new MistralProvider({ apiKey: keyFor(s), model: s.model.trim(), fetch: fetchImpl });
    }
  }
}
