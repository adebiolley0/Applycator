import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { AiUsageRecord, Settings } from '../core/types';
import { PROVIDERS, isAiReady, keyFor, providerInfo } from '../ai/defaults';
import { aiErrorMessage, type ProviderId } from '../ai/types';
import { Field, Notice, SavedInput } from './common';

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

  async function test() {
    setTesting(true);
    setResult(undefined);
    try {
      const { runAi } = await import('../ai/run');
      const { pingTask } = await import('../ai/tasks/ping');
      const r = await runAi(pingTask(), { settings: { ...ai, enabled: true } });
      setResult({ ok: true, text: `Connected. Model: ${r.model}.` });
    } catch (e) {
      setResult({ ok: false, text: aiErrorMessage(e) });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <h2 className="section-label">AI assistant</h2>
      <label className="check-row">
        <input type="checkbox" checked={ai.enabled} onChange={(e) => setAi({ enabled: e.target.checked })} />
        <span>Use AI features</span>
      </label>
      <p className="muted small">
        When you use an AI feature, only the text it needs (for example one job posting) goes from this device straight to the provider below. Nothing is sent otherwise.
      </p>
      <Field label="Provider">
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
      <SavedInput label="Model" value={ai.model} onSave={(model) => setAi({ model: model.trim() })} hint={`Suggested: ${info.suggestedModels.join(', ')}`} />
      <SavedInput
        label={`${info.label} API key`}
        type="password"
        value={keyFor(ai)}
        onSave={(key) => setAi({ apiKeys: { ...ai.apiKeys, [ai.provider]: key.trim() } })}
        hint={`${info.keyHint}. Kept on this device only, never uploaded to your account. Create one at ${info.keyUrl}`}
        autoComplete="off"
      />
      <div className="row-wrap">
        <button className="btn btn-small" onClick={test} disabled={testing || !keyFor(ai)}>
          {testing ? 'Testing…' : 'Test connection'}
        </button>
        {ai.enabled && !isAiReady(ai) && <span className="muted small">Add an API key to start.</span>}
      </div>
      {result && (
        <div style={{ marginTop: 10 }}>
          <Notice tone={result.ok ? 'good' : 'bad'}>{result.text}</Notice>
        </div>
      )}
      <p className="muted small" style={{ marginTop: 8 }}>
        This month on this device: {month.length} AI request{month.length === 1 ? '' : 's'}, {tokens.toLocaleString()} tokens
        {cost > 0 ? `, about $${cost.toFixed(cost < 0.1 ? 4 : 2)}` : ''}.
      </p>
    </>
  );
}
