import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { DocKind, EntryType, VaultEntry } from '../core/types';
import { DOC_KINDS, ENTRY_TYPES, fmtDate } from '../core/domain';
import { saveOrShare } from '../core/export';
import { Download, FileX, Sparkles, Trash2 } from 'lucide-react';
import { Empty, ICON_SMALL, Notice, SavedInput, Select, TopBar, confirmDialog, toast, useSettings } from './common';
import { isAiReady } from '../ai/defaults';
import { aiErrorMessage } from '../ai/types';
import { extractEntriesWithAi } from '../actions';
import type { EntryProposal } from '../ai/tasks/extractEntries';
import { EntryReviewSheet } from './AiReview';
import { EntrySheet, TypePicker, blankEntry } from './VaultPage';
import { t } from '../i18n';
import { T } from '../i18n/T';

/** A stored document, with the import helper: select text, then create a vault entry from it. */
export function DocumentPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const doc = useLiveQuery(() => db.documents.get(id), [id]);
  const made = useLiveQuery(async () => (await db.entries.toArray()).filter((e) => e.sourceDocId === id), [id], [] as VaultEntry[]);
  const [selection, setSelection] = useState('');
  const [picking, setPicking] = useState<string>();
  const [entry, setEntry] = useState<VaultEntry>();
  const settings = useSettings();
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [review, setReview] = useState<{ proposals: EntryProposal[]; costText: string }>();

  useEffect(() => {
    const onChange = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? '';
      const inside = sel?.anchorNode && document.getElementById('doc-text')?.contains(sel.anchorNode);
      // Keep the last selection while a sheet is open: tapping a button clears the live one.
      if (inside && text) setSelection(text);
      else if (inside) setSelection('');
    };
    document.addEventListener('selectionchange', onChange);
    return () => document.removeEventListener('selectionchange', onChange);
  }, []);

  if (!doc) return <TopBar title={t('document.title')} back="/vault?tab=documents" width="narrow" />;

  function start(type: EntryType, text: string) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const short = lines.length === 1 && lines[0].length <= 80;
    setEntry(blankEntry(type, { title: short ? lines[0] : '', body: short ? '' : text, sourceDocId: id }));
    setPicking(undefined);
    setSelection('');
    window.getSelection()?.removeAllRanges();
  }

  return (
    <>
      <TopBar title={doc.name} sub={t('document.added', { date: fmtDate(doc.createdAt) })} back="/vault?tab=documents" width="narrow" />
      <main className="page narrow" style={{ paddingBottom: 130 }}>
        <SavedInput label={t('document.name')} value={doc.name} onSave={(name) => db.documents.update(id, { name })} />
        <Select label={t('document.kind')} value={doc.kind} onChange={(kind: DocKind) => db.documents.update(id, { kind })} options={DOC_KINDS} />
        <div className="row-wrap" style={{ marginBottom: 14 }}>
          <button
            className="btn btn-small"
            onClick={() => (doc.blob ? void saveOrShare(doc.name, doc.blob) : toast(t('document.stillDownloading')))}
          >
            <Download {...ICON_SMALL} aria-hidden />
            {doc.blob ? t('document.openOriginal') : t('document.downloading')}
          </button>
          <button
            className="btn btn-small btn-danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: t('document.deleteTitle', { name: doc.name }), message: t('document.deleteMessage'), confirmLabel: t('document.delete'), danger: true }))) return;
              await db.documents.delete(id);
              navigate('/vault?tab=documents', { replace: true });
            }}
          >
            <Trash2 {...ICON_SMALL} aria-hidden />
            {t('document.delete')}
          </button>
        </div>

        {/* Always shown when there is text; greyed out until AI is set up. */}
        {doc.text && (
          <div className="row-wrap" style={{ marginBottom: 10 }}>
            <button
              className="btn btn-primary btn-small"
              disabled={!isAiReady(settings.ai) || aiBusy}
              onClick={async () => {
                setAiBusy(true);
                setAiError('');
                try {
                  const r = await extractEntriesWithAi(doc);
                  if (r.proposals.length === 0) setAiError(t('document.aiNothingFound'));
                  else setReview(r);
                } catch (e) {
                  setAiError(aiErrorMessage(e));
                } finally {
                  setAiBusy(false);
                }
              }}
            >
              <Sparkles {...ICON_SMALL} aria-hidden />
              {aiBusy ? t('document.aiReading') : t('document.aiExtract')}
            </button>
            <span className="muted small">
              {isAiReady(settings.ai) ? t('document.aiHint') : <T k="document.aiSetupTip" tags={{ link: (s) => <Link to="/settings">{s}</Link> }} />}
            </span>
          </div>
        )}
        {aiError && <Notice tone="bad">{aiError}</Notice>}
        {made.length > 0 && (
          <p className="small muted">
            {t('document.entriesMade', { count: made.length, titles: made.map((e) => e.title || ENTRY_TYPES[e.type].label).join(', ') })}
          </p>
        )}
        {doc.text ? (
          <>
            <Notice tone="info">{t('document.selectHint')}</Notice>
            <div id="doc-text" className="doc-text">
              {doc.text}
            </div>
          </>
        ) : (
          <Empty icon={FileX} title={t('document.noTextTitle')}>
            {t('document.noTextBody')}
          </Empty>
        )}
      </main>
      {selection && !picking && !entry && (
        <div className="selection-bar">
          <div className="small muted" style={{ marginBottom: 6 }}>
            {t('document.selected', { text: selection.slice(0, 70) + (selection.length > 70 ? '…' : '') })}
          </div>
          <button className="btn btn-primary btn-block" onMouseDown={(e) => e.preventDefault()} onClick={() => setPicking(selection)}>
            {t('document.createFromSelection')}
          </button>
        </div>
      )}
      {picking && <TypePicker onClose={() => setPicking(undefined)} onPick={(type) => start(type, picking)} />}
      {entry && <EntrySheet key={entry.id} initial={entry} onClose={() => setEntry(undefined)} />}
      {review && <EntryReviewSheet proposals={review.proposals} costText={review.costText} onClose={() => setReview(undefined)} />}
    </>
  );
}
