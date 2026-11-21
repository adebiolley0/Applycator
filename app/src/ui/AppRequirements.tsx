import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { ListChecks, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { db } from '../db';
import type { Application, Requirement, RequirementKind, Strength, VaultEntry } from '../core/types';
import { ENTRY_TYPES, REQ_KINDS, uid } from '../core/domain';
import { Empty, ICON_SMALL, Notice, SearchInput, Sheet, Tabs, confirmDialog, toast, useSettings } from './common';
import { isAiReady } from '../ai/defaults';
import { aiErrorMessage } from '../ai/types';
import { analyseWithAi, suggestEvidenceWithAi } from '../actions';
import { EvidenceReviewSheet } from './AiReview';
import { Search } from 'lucide-react';

type Filter = RequirementKind | 'all';
const STRENGTHS: { id: Strength; label: string }[] = [
  { id: 'strong', label: 'Strong' },
  { id: 'weak', label: 'Weak' },
  { id: 'gap', label: 'Gap' },
];

export function RequirementsTab({ app }: { app: Application }) {
  const reqs = useLiveQuery(() => db.requirements.where('applicationId').equals(app.id).sortBy('order'), [app.id], [] as Requirement[]);
  const entries = useLiveQuery(() => db.entries.toArray(), [], [] as VaultEntry[]);
  const [filter, setFilter] = useState<Filter>('all');
  const [linking, setLinking] = useState<Requirement>();
  const [newText, setNewText] = useState('');
  const [newKind, setNewKind] = useState<RequirementKind>('must');
  const settings = useSettings();
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const aiReady = isAiReady(settings.ai);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [evidence, setEvidence] = useState<Awaited<ReturnType<typeof suggestEvidenceWithAi>>>();

  async function runEvidence() {
    setEvidenceBusy(true);
    setAiError('');
    try {
      setEvidence(await suggestEvidenceWithAi(app));
    } catch (e) {
      setAiError(aiErrorMessage(e));
    } finally {
      setEvidenceBusy(false);
    }
  }

  async function runAnalysis() {
    const touched = reqs.filter((r) => r.strength || r.entryIds.length || r.note.trim()).length;
    const replaced = reqs.length - touched;
    if (replaced > 0) {
      const ok = await confirmDialog({
        title: 'Analyse the posting with AI?',
        message: `AI will replace ${replaced} requirement${replaced === 1 ? '' : 's'} you have not worked on yet. The ${touched} you rated or linked stay.`,
        confirmLabel: 'Analyse',
      });
      if (!ok) return;
    }
    setAiBusy(true);
    setAiError('');
    try {
      const r = await analyseWithAi(app);
      toast(`AI found ${r.added} requirement${r.added === 1 ? '' : 's'}${r.costUsd !== undefined ? ` · about $${r.costUsd.toFixed(4)}` : ''}`);
    } catch (e) {
      setAiError(aiErrorMessage(e));
    } finally {
      setAiBusy(false);
    }
  }

  const count = (k: RequirementKind) => reqs.filter((r) => r.kind === k).length;
  const shown = reqs.filter((r) => (filter === 'all' ? r.kind !== 'ignore' : r.kind === filter));
  const rated = reqs.filter((r) => r.kind === 'must' || r.kind === 'nice');
  const byStrength = (s: Strength) => rated.filter((r) => r.strength === s).length;
  const unrated = rated.length - byStrength('strong') - byStrength('weak') - byStrength('gap');
  const entryById = new Map(entries.map((e) => [e.id, e]));
  const update = (r: Requirement, patch: Partial<Requirement>) => db.requirements.update(r.id, patch);

  async function add() {
    if (!newText.trim()) return;
    await db.requirements.add({
      id: uid(),
      applicationId: app.id,
      kind: newKind,
      text: newText.trim(),
      section: '',
      entryIds: [],
      note: '',
      order: reqs.length,
    });
    setNewText('');
  }

  return (
    <div>
      {app.posting?.text.trim() &&
        (aiReady ? (
          <div className="row-wrap" style={{ marginBottom: 14 }}>
            <button className="btn btn-small" onClick={runAnalysis} disabled={aiBusy}>
              <Sparkles {...ICON_SMALL} aria-hidden />
              {aiBusy ? 'Analysing…' : 'Analyse with AI'}
            </button>
            <button className="btn btn-small" onClick={runEvidence} disabled={evidenceBusy || aiBusy}>
              <Sparkles {...ICON_SMALL} aria-hidden />
              {evidenceBusy ? 'Matching…' : 'Suggest evidence'}
            </button>
            <span className="muted small">Sends the posting, or your requirements and vault entries (not logistics), to your AI provider.</span>
          </div>
        ) : (
          <p className="muted small">
            Tip: turn on AI in <Link to="/settings">Settings</Link> to classify requirements automatically.
          </p>
        ))}
      {aiError && <Notice tone="bad">{aiError}</Notice>}
      {rated.length > 0 && (
        <>
          <div className="match-summary" aria-hidden>
            <i style={{ width: `${(byStrength('strong') / rated.length) * 100}%`, background: 'var(--good)' }} />
            <i style={{ width: `${(byStrength('weak') / rated.length) * 100}%`, background: 'var(--warn)' }} />
            <i style={{ width: `${(byStrength('gap') / rated.length) * 100}%`, background: 'var(--bad)' }} />
          </div>
          <p className="small row-wrap" style={{ marginBottom: 14 }}>
            <span className="badge badge-good">{byStrength('strong')} strong</span>
            <span className="badge badge-warn">{byStrength('weak')} weak</span>
            <span className="badge badge-bad">{byStrength('gap')} gaps</span>
            <span className="muted">{unrated} not rated</span>
          </p>
        </>
      )}
      <Tabs
        ariaLabel="Requirement type"
        value={filter}
        onChange={setFilter}
        options={[{ id: 'all' as Filter, label: 'All', count: reqs.length - count('ignore') }, ...REQ_KINDS.map((k) => ({ id: k.id as Filter, label: k.label, count: count(k.id) }))]}
      />
      <div style={{ height: 14 }} />
      {reqs.length === 0 && (
        <Empty icon={ListChecks} title="No requirements yet">
          Add them below, or paste the job text in the Posting tab to extract them.
        </Empty>
      )}
      {reqs.length > 0 && count('ignore') === reqs.length && filter === 'all' && (
        <Notice>The posting’s sections could not be recognised, so every line was set to “Ignored”. Open the Ignored filter and re-classify the lines that matter.</Notice>
      )}
      <div className="list">
        {shown.map((r) => (
          <div key={r.id} className={`req kind-${r.kind}`}>
            <div className="req-head">
              <div className="grow">
                <div>{r.text}</div>
                {r.section && <div className="card-meta">From: {r.section}</div>}
              </div>
              <button
                className="icon-btn small"
                aria-label="Delete requirement"
                onClick={async () => {
                  if (await confirmDialog({ title: 'Delete this requirement?', message: r.text, confirmLabel: 'Delete', danger: true })) await db.requirements.delete(r.id);
                }}
              >
                <Trash2 {...ICON_SMALL} />
              </button>
            </div>
            <div className="req-controls">
              <select value={r.kind} aria-label="Type" onChange={(e) => update(r, { kind: e.target.value as RequirementKind })}>
                {REQ_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
              {(r.kind === 'must' || r.kind === 'nice') && (
                <div className="seg" role="group" aria-label="How well you match">
                  {STRENGTHS.map((s) => (
                    <button
                      key={s.id}
                      className={r.strength === s.id ? `on-${s.id}` : ''}
                      aria-pressed={r.strength === s.id}
                      onClick={() => update(r, { strength: r.strength === s.id ? undefined : s.id })}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
              <button className="btn btn-small" onClick={() => setLinking(r)}>
                Evidence{r.entryIds.length ? ` (${r.entryIds.length})` : ''}
              </button>
            </div>
            {r.aiReason && <div className="card-meta">AI: {r.aiReason}</div>}
            {r.entryIds.length > 0 && (
              <div className="evidence">
                {r.entryIds.map((id) => {
                  const e = entryById.get(id);
                  return (
                    <span key={id} className="pill">
                      {e ? `${ENTRY_TYPES[e.type].label}: ${e.title}` : 'Deleted entry'}
                      <button aria-label="Remove evidence" onClick={() => update(r, { entryIds: r.entryIds.filter((x) => x !== id) })}>
                        <X size={13} strokeWidth={2.4} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      <h2 className="section-label">Add a requirement</h2>
      <input value={newText} placeholder="e.g. 3+ years of Python" aria-label="New requirement" onChange={(e) => setNewText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      <div className="row" style={{ marginTop: 8 }}>
        <select className="grow" value={newKind} aria-label="Type of new requirement" onChange={(e) => setNewKind(e.target.value as RequirementKind)}>
          {REQ_KINDS.filter((k) => k.id !== 'ignore').map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <button className="btn btn-primary" onClick={add} disabled={!newText.trim()}>
          <Plus {...ICON_SMALL} aria-hidden />
          Add
        </button>
      </div>

      {evidence && (
        <EvidenceReviewSheet
          app={app}
          suggestions={evidence.suggestions}
          requirements={evidence.requirements}
          entries={evidence.entries}
          costText={evidence.costText}
          onClose={() => setEvidence(undefined)}
        />
      )}
      {linking && <EvidencePicker requirement={reqs.find((r) => r.id === linking.id) ?? linking} entries={entries} onClose={() => setLinking(undefined)} />}
    </div>
  );
}

function EvidencePicker(props: { requirement: Requirement; entries: VaultEntry[]; onClose: () => void }) {
  const { requirement: r, entries } = props;
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const matches = entries
    .filter((e) => !needle || `${e.title} ${e.body} ${e.tags.join(' ')} ${Object.values(e.fields).join(' ')}`.toLowerCase().includes(needle))
    .sort((a, b) => Number(r.entryIds.includes(b.id)) - Number(r.entryIds.includes(a.id)) || a.title.localeCompare(b.title));
  const toggle = (id: string) =>
    db.requirements.update(r.id, {
      entryIds: r.entryIds.includes(id) ? r.entryIds.filter((x) => x !== id) : [...r.entryIds, id],
    });
  return (
    <Sheet title="Link evidence from your vault" onClose={props.onClose}>
      <p className="small muted">{r.text}</p>
      <SearchInput value={q} onChange={setQ} placeholder="Search your vault" ariaLabel="Search your vault" autoFocus icon={<Search {...ICON_SMALL} aria-hidden />} />
      {entries.length === 0 && <Empty title="Your vault is empty">Add experience, skills and accomplishments in the Vault tab first.</Empty>}
      <div style={{ marginTop: 6 }}>
        {matches.map((e) => (
          <label key={e.id} className="check-row">
            <input type="checkbox" checked={r.entryIds.includes(e.id)} onChange={() => toggle(e.id)} />
            <span>
              <strong>{e.title}</strong>
              <span className="card-meta" style={{ display: 'block' }}>
                {ENTRY_TYPES[e.type].label}
                {e.body ? ` · ${e.body.slice(0, 90)}` : ''}
              </span>
            </span>
          </label>
        ))}
      </div>
      <div className="sheet-foot">
        <button className="btn btn-primary btn-block" onClick={props.onClose}>
          Done
        </button>
      </div>
    </Sheet>
  );
}
