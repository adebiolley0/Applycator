import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { AiUsageRecord, Settings } from '../core/types';
import { PROVIDERS, isAiReady, keyFor, providerInfo } from '../ai/defaults';
import { aiErrorMessage, type ProviderId } from '../ai/types';
import { Field, Notice, SavedInput } from './common';
import { t, type MessageKey } from '../i18n';

const KEY_HINT: Record<ProviderId, MessageKey> = { anthropic: 'ai.keyHintAnthropic', mistral: 'ai.keyHintMistral' };
const KEY_PLACEHOLDER: Partial<Record<ProviderId, string>> = { anthropic: 'sk-ant-…' }; // i18n-ignore: key format

export function AiSettingsSection({ settings, save }: { settings: Settings; save: (patch: Partial<Settings>) => Promise<unknown> }) {
  const ai = settings.ai;
  const info = providerInfo(ai.provider);
  const setAi = (patch: Partial<Settings['ai']>) => save({ ai: { ...ai, ...patch } });
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  const usage = useLiveQuery(() => db.aiUsage.toArray(), [], [] as AiUsageRecord[]);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const month = usage.filter((u) => new Date(u.at) >= monthStart);
  const tokens = month.reduce((n, u) => n + u.inputTokens + u.outputTokens, 0);
  const cost = month.reduce((n, u) => n + (u.costUsd ?? 0), 0);

  /** Saving a key turns AI on, so it works right after pasting one. Claude uses its default model unless another was chosen. */
  function saveKey(raw: string) {
    const key = raw.trim();
    const patch: Partial<Settings['ai']> = { apiKeys: { ...ai.apiKeys, [ai.provider]: key } };
    if (key) {
      patch.enabled = true;
      if (ai.provider === 'anthropic' && !ai.model.trim()) patch.model = providerInfo('anthropic').defaultModel;
    }
    void setAi(patch);
  }

  async function test() {
    setTesting(true);
    setResult(undefined);
    try {
      const { runAi } = await import('../ai/run');
      const { pingTask } = await import('../ai/tasks/ping');
      const r = await runAi(pingTask(), { settings: { ...ai, enabled: true } });
      setResult({ ok: true, text: t('ai.connected', { model: r.model }) });
    } catch (e) {
      setResult({ ok: false, text: aiErrorMessage(e) });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <h2 className="section-label">{t('ai.sectionTitle')}</h2>
      <p className="muted small">{t('ai.intro')}</p>
      <SavedInput
        label={ai.provider === 'anthropic' ? t('ai.claudeKeyLabel') : t('ai.providerKeyLabel', { provider: info.label })}
        type="password"
        value={keyFor(ai)}
        onSave={saveKey}
        placeholder={KEY_PLACEHOLDER[ai.provider]}
        hint={t('ai.keyHint', { hint: t(KEY_HINT[ai.provider]), url: info.keyUrl })}
        autoComplete="off"
      />
      <label className="check-row">
        <input type="checkbox" checked={ai.enabled} onChange={(e) => setAi({ enabled: e.target.checked })} />
        <span>{t('ai.useAi')}</span>
      </label>
      <p className="muted small">{t('ai.privacy')}</p>
      <div className="row-wrap">
        <button className="btn btn-small" onClick={test} disabled={testing || !keyFor(ai)}>
          {testing ? t('ai.testing') : t('ai.testConnection')}
        </button>
        {ai.enabled && !isAiReady(ai) && <span className="muted small">{t('ai.addKeyToStart')}</span>}
      </div>
      {result && (
        <div style={{ marginTop: 10 }}>
          <Notice tone={result.ok ? 'good' : 'bad'}>{result.text}</Notice>
        </div>
      )}
      <p className="muted small" style={{ marginTop: 8 }}>
        {cost > 0
          ? t('ai.usageWithCost', { count: month.length, tokens, cost: cost.toFixed(cost < 0.1 ? 4 : 2) })
          : t('ai.usage', { count: month.length, tokens })}
      </p>
      <details style={{ marginTop: 8 }}>
        <summary>{t('ai.advanced')}</summary>
        <Field label={t('ai.provider')}>
          <select
            value={ai.provider}
            onChange={(e) => {
              const provider = e.target.value as ProviderId;
              void setAi({ provider, model: providerInfo(provider).defaultModel });
            }}
          >
            {PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
        <SavedInput
          label={t('ai.model')}
          value={ai.model}
          onSave={(model) => setAi({ model: model.trim() })}
          hint={t('ai.suggestedModels', { models: info.suggestedModels.join(', ') })}
        />
      </details>
    </>
  );
}
