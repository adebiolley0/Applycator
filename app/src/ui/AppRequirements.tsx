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
import { t, type MessageKey } from '../i18n';
import { T } from '../i18n/T';

type Filter = RequirementKind | 'all';
const STRENGTHS: { id: Strength; label: MessageKey }[] = [
  { id: 'strong', label: 'requirements.strong' },
  { id: 'weak', label: 'requirements.weak' },
  { id: 'gap', label: 'requirements.gap' },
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
        title: t('requirements.analyseConfirmTitle'),
        message: t('requirements.analyseConfirmMessage', { count: replaced, touched }),
        confirmLabel: t('requirements.analyse'),
      });
      if (!ok) return;
    }
    setAiBusy(true);
    setAiError('');
    try {
      const r = await analyseWithAi(app);
      toast(`${t('requirements.aiFound', { count: r.added })}${r.costUsd !== undefined ? ` · ${t('ai.aboutCost', { cost: r.costUsd.toFixed(4) })}` : ''}`);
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
      {/* The AI actions are always shown; without AI set up they are greyed out, with the way to turn it on. */}
      {app.posting?.text.trim() && (
        <>
          <div className="row-wrap" style={{ marginBottom: aiReady ? 14 : 6 }}>
            <button className="btn btn-small" onClick={runAnalysis} disabled={!aiReady || aiBusy}>
              <Sparkles {...ICON_SMALL} aria-hidden />
              {aiBusy ? t('requirements.analysing') : t('requirements.analyseWithAi')}
            </button>
            <button className="btn btn-small" onClick={runEvidence} disabled={!aiReady || evidenceBusy || aiBusy}>
              <Sparkles {...ICON_SMALL} aria-hidden />
              {evidenceBusy ? t('requirements.matching') : t('requirements.suggestEvidence')}
            </button>
            {aiReady && <span className="muted small">{t('requirements.aiPrivacy')}</span>}
          </div>
          {!aiReady && (
            <p className="muted small">
              <T k="requirements.aiTip" tags={{ link: (s) => <Link to="/settings">{s}</Link> }} />
            </p>
          )}
        </>
      )}
      {aiError && <Notice tone="bad">{aiError}</Notice>}
      {rated.length > 0 && (
        <>
          <div className="match-summary" aria-hidden>
            <i style={{ width: `${(byStrength('strong') / rated.length) * 100}%`, background: 'var(--good)' }} />
            <i style={{ width: `${(byStrength('weak') / rated.length) * 100}%`, background: 'var(--warn)' }} />
            <i style={{ width: `${(byStrength('gap') / rated.length) * 100}%`, background: 'var(--bad)' }} />
          </div>
          <p className="small row-wrap" style={{ marginBottom: 14 }}>
            <span className="badge badge-good">{t('requirements.countStrong', { count: byStrength('strong') })}</span>
            <span className="badge badge-warn">{t('requirements.countWeak', { count: byStrength('weak') })}</span>
            <span className="badge badge-bad">{t('requirements.countGaps', { count: byStrength('gap') })}</span>
            <span className="muted">{t('requirements.countNotRated', { count: unrated })}</span>
          </p>
        </>
      )}
      <Tabs
        ariaLabel={t('requirements.typeFilter')}
        value={filter}
        onChange={setFilter}
        options={[{ id: 'all' as Filter, label: t('requirements.all'), count: reqs.length - count('ignore') }, ...REQ_KINDS.map((k) => ({ id: k.id as Filter, label: k.label, count: count(k.id) }))]}
      />
      <div style={{ height: 14 }} />
      {reqs.length === 0 && (
        <Empty icon={ListChecks} title={t('requirements.emptyTitle')}>
          {t('requirements.emptyBody')}
        </Empty>
      )}
      {reqs.length > 0 && count('ignore') === reqs.length && filter === 'all' && (
        <Notice>{t('requirements.allIgnored', { ignored: REQ_KINDS.find((k) => k.id === 'ignore')?.label ?? '' })}</Notice>
      )}
      <div className="list">
        {shown.map((r) => (
          <div key={r.id} className={`req kind-${r.kind}`}>
            <div className="req-head">
              <div className="grow">
                <div>{r.text}</div>
                {r.section && <div className="card-meta">{t('requirements.fromSection', { section: r.section })}</div>}
              </div>
              <button
                className="icon-btn small"
                aria-label={t('requirements.deleteLabel')}
                onClick={async () => {
                  if (await confirmDialog({ title: t('requirements.deleteConfirmTitle'), message: r.text, confirmLabel: t('requirements.delete'), danger: true })) await db.requirements.delete(r.id);
                }}
              >
                <Trash2 {...ICON_SMALL} />
              </button>
            </div>
            <div className="req-controls">
              <select value={r.kind} aria-label={t('requirements.type')} onChange={(e) => update(r, { kind: e.target.value as RequirementKind })}>
                {REQ_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
              {(r.kind === 'must' || r.kind === 'nice') && (
                <div className="seg" role="group" aria-label={t('requirements.howWellYouMatch')}>
                  {STRENGTHS.map((s) => (
                    <button
                      key={s.id}
                      className={r.strength === s.id ? `on-${s.id}` : ''}
                      aria-pressed={r.strength === s.id}
                      onClick={() => update(r, { strength: r.strength === s.id ? undefined : s.id })}
                    >
                      {t(s.label)}
                    </button>
                  ))}
                </div>
              )}
              <button className="btn btn-small" onClick={() => setLinking(r)}>
                {r.entryIds.length ? t('requirements.evidenceCount', { count: r.entryIds.length }) : t('requirements.evidence')}
              </button>
            </div>
            {r.aiReason && <div className="card-meta">{t('requirements.aiReason', { reason: r.aiReason })}</div>}
            {r.entryIds.length > 0 && (
              <div className="evidence">
                {r.entryIds.map((id) => {
                  const e = entryById.get(id);
                  return (
                    <span key={id} className="pill">
                      {e ? `${ENTRY_TYPES[e.type].label}: ${e.title}` : t('requirements.deletedEntry')}
                      <button aria-label={t('requirements.removeEvidence')} onClick={() => update(r, { entryIds: r.entryIds.filter((x) => x !== id) })}>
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

      <h2 className="section-label">{t('requirements.addTitle')}</h2>
      <input value={newText} placeholder={t('requirements.newPlaceholder')} aria-label={t('requirements.newLabel')} onChange={(e) => setNewText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      <div className="row" style={{ marginTop: 8 }}>
        <select className="grow" value={newKind} aria-label={t('requirements.newTypeLabel')} onChange={(e) => setNewKind(e.target.value as RequirementKind)}>
          {REQ_KINDS.filter((k) => k.id !== 'ignore').map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <button className="btn btn-primary" onClick={add} disabled={!newText.trim()}>
          <Plus {...ICON_SMALL} aria-hidden />
          {t('requirements.add')}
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
    <Sheet title={t('requirements.pickerTitle')} onClose={props.onClose}>
      <p className="small muted">{r.text}</p>
      <SearchInput value={q} onChange={setQ} placeholder={t('requirements.searchVault')} ariaLabel={t('requirements.searchVault')} autoFocus icon={<Search {...ICON_SMALL} aria-hidden />} />
      {entries.length === 0 && <Empty title={t('requirements.vaultEmptyTitle')}>{t('requirements.vaultEmptyBody')}</Empty>}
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
          {t('requirements.done')}
        </button>
      </div>
    </Sheet>
  );
}
