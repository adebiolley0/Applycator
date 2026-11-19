import { useState } from 'react';
import { db, logEvent } from '../db';
import type { Application, Requirement, VaultEntry } from '../core/types';
import { ENTRY_TYPES, nowIso } from '../core/domain';
import type { EntryProposal } from '../ai/tasks/extractEntries';
import type { EvidenceSuggestion } from '../ai/tasks/matchEvidence';
import { Sheet, toast } from './common';

const summary = (e: VaultEntry) =>
  [e.fields.company || e.fields.school || e.fields.issuer || e.fields.venue || e.fields.context, [e.fields.start, e.fields.end || (e.fields.start ? 'now' : '')].filter(Boolean).join(' – ') || e.fields.date, e.fields.metric]
    .filter(Boolean)
    .join(' · ');

/** Review of entries the AI found in a document. Nothing is saved until the user confirms. */
export function EntryReviewSheet(props: { proposals: EntryProposal[]; costText: string; onClose: () => void }) {
  const [picked, setPicked] = useState(() => new Set(props.proposals.filter((p) => !p.duplicateOf).map((p) => p.entry.id)));
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  async function add() {
    const chosen = props.proposals.filter((p) => picked.has(p.entry.id)).map((p) => p.entry);
    await db.entries.bulkAdd(chosen);
    toast(`${chosen.length} entr${chosen.length === 1 ? 'y' : 'ies'} added to your vault`);
    props.onClose();
  }

  return (
    <Sheet title={`AI found ${props.proposals.length} entries`} onClose={props.onClose} wide>
      <p className="muted small">
        Check what to add. You can edit any entry later in the Vault. Likely duplicates of entries you already have are unchecked.{props.costText}
      </p>
      {props.proposals.map((p) => (
        <label key={p.entry.id} className="check-row">
          <input type="checkbox" checked={picked.has(p.entry.id)} onChange={() => toggle(p.entry.id)} />
          <span className="grow">
            <span className="badge">{ENTRY_TYPES[p.entry.type].label}</span> <strong>{p.entry.title}</strong>
            {p.duplicateOf && <span className="badge badge-warn" style={{ marginLeft: 6 }}>Already in vault</span>}
            {summary(p.entry) && <span className="card-meta" style={{ display: 'block' }}>{summary(p.entry)}</span>}
            {p.entry.body && <span className="card-meta" style={{ display: 'block' }}>{p.entry.body.slice(0, 160)}{p.entry.body.length > 160 ? '…' : ''}</span>}
          </span>
        </label>
      ))}
      <div className="row" style={{ position: 'sticky', bottom: 0, background: 'var(--bg)', paddingTop: 8 }}>
        <button className="btn grow" onClick={() => setPicked(picked.size ? new Set() : new Set(props.proposals.map((p) => p.entry.id)))}>
          {picked.size ? 'Uncheck all' : 'Check all'}
        </button>
        <button className="btn btn-primary grow" disabled={!picked.size} onClick={add}>
          Add {picked.size}
        </button>
      </div>
    </Sheet>
  );
}

const STRENGTH_CLASS = { strong: 'badge-good', weak: 'badge-warn', gap: 'badge-bad' } as const;
const STRENGTH_LABEL = { strong: 'Strong', weak: 'Weak', gap: 'Gap' } as const;

/** Review of AI-suggested evidence per requirement. Requirements the user already rated or linked start unchecked. */
export function EvidenceReviewSheet(props: {
  app: Application;
  suggestions: EvidenceSuggestion[];
  requirements: Requirement[];
  entries: VaultEntry[];
  costText: string;
  onClose: () => void;
}) {
  const reqById = new Map(props.requirements.map((r) => [r.id, r]));
  const entryById = new Map(props.entries.map((e) => [e.id, e]));
  const untouched = (s: EvidenceSuggestion) => {
    const r = reqById.get(s.requirementId);
    return Boolean(r && !r.strength && r.entryIds.length === 0);
  };
  const [picked, setPicked] = useState(() => new Set(props.suggestions.filter(untouched).map((s) => s.requirementId)));
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  async function apply() {
    const chosen = props.suggestions.filter((s) => picked.has(s.requirementId));
    await db.transaction('rw', db.requirements, async () => {
      for (const s of chosen) {
        const r = reqById.get(s.requirementId);
        if (!r) continue;
        await db.requirements.update(r.id, {
          entryIds: [...new Set([...r.entryIds, ...s.entryIds])],
          strength: s.strength,
          aiReason: s.reason,
        });
      }
    });
    await db.applications.update(props.app.id, { updatedAt: nowIso() });
    await logEvent(props.app.id, 'ai', `AI evidence applied to ${chosen.length} requirement${chosen.length === 1 ? '' : 's'}`);
    toast(`Applied to ${chosen.length} requirement${chosen.length === 1 ? '' : 's'}`);
    props.onClose();
  }

  const counts = (['strong', 'weak', 'gap'] as const).map((k) => `${props.suggestions.filter((s) => s.strength === k).length} ${k}`).join(', ');
  return (
    <Sheet title="Suggested evidence" onClose={props.onClose} wide>
      <p className="muted small">
        {counts}. Check the suggestions to apply: the rating is set and the entries are linked (your existing links are kept).
        Requirements you already worked on start unchecked.{props.costText}
      </p>
      {props.suggestions.map((s) => {
        const r = reqById.get(s.requirementId);
        if (!r) return null;
        return (
          <label key={s.requirementId} className="check-row" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
            <input type="checkbox" checked={picked.has(s.requirementId)} onChange={() => toggle(s.requirementId)} />
            <span className="grow">
              <span className={`badge ${STRENGTH_CLASS[s.strength]}`}>{STRENGTH_LABEL[s.strength]}</span> {r.text}
              <span className="card-meta" style={{ display: 'block' }}>{s.reason}</span>
              {s.entryIds.length > 0 && (
                <span className="evidence" style={{ marginTop: 4 }}>
                  {s.entryIds.map((id) => (
                    <span key={id} className="pill">
                      {entryById.get(id)?.title ?? 'Entry'}
                    </span>
                  ))}
                </span>
              )}
              {(r.strength || r.entryIds.length > 0) && <span className="card-meta" style={{ display: 'block' }}>You already rated or linked this one.</span>}
            </span>
          </label>
        );
      })}
      <div className="row" style={{ position: 'sticky', bottom: 0, background: 'var(--bg)', paddingTop: 8 }}>
        <button className="btn grow" onClick={() => setPicked(picked.size ? new Set() : new Set(props.suggestions.map((s) => s.requirementId)))}>
          {picked.size ? 'Uncheck all' : 'Check all'}
        </button>
        <button className="btn btn-primary grow" disabled={!picked.size} onClick={apply}>
          Apply {picked.size}
        </button>
      </div>
    </Sheet>
  );
}
