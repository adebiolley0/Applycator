import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { DocKind, EntryType, VaultEntry } from '../core/types';
import { DOC_KINDS, ENTRY_TYPES, fmtDate } from '../core/domain';
import { saveOrShare } from '../core/export';
import { Empty, SavedInput, Select, TopBar } from './common';
import { EntrySheet, TypePicker, blankEntry } from './VaultPage';

/** A stored document, with the import helper: select text, then create a vault entry from it. */
export function DocumentPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const doc = useLiveQuery(() => db.documents.get(id), [id]);
  const made = useLiveQuery(async () => (await db.entries.toArray()).filter((e) => e.sourceDocId === id), [id], [] as VaultEntry[]);
  const [selection, setSelection] = useState('');
  const [picking, setPicking] = useState<string>();
  const [entry, setEntry] = useState<VaultEntry>();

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

  if (!doc) return <TopBar title="Document" back="/vault?tab=documents" />;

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
      <TopBar title={doc.name} sub={`Added ${fmtDate(doc.createdAt)}`} back="/vault?tab=documents" />
      <main className="page no-tabs" style={{ paddingBottom: 120 }}>
        <SavedInput label="Name" value={doc.name} onSave={(name) => db.documents.update(id, { name })} />
        <Select label="Kind" value={doc.kind} onChange={(kind: DocKind) => db.documents.update(id, { kind })} options={DOC_KINDS} />
        <div className="row-wrap" style={{ marginBottom: 12 }}>
          <button className="btn btn-small" onClick={() => saveOrShare(doc.name, doc.blob)}>
            Open original file
          </button>
          <button
            className="btn btn-small btn-danger"
            onClick={async () => {
              if (!confirm(`Delete “${doc.name}” from your vault? Entries created from it are kept.`)) return;
              await db.documents.delete(id);
              navigate('/vault?tab=documents', { replace: true });
            }}
          >
            Delete
          </button>
        </div>

        {made.length > 0 && (
          <p className="small muted">
            {made.length} entr{made.length === 1 ? 'y' : 'ies'} created from this document: {made.map((e) => e.title || ENTRY_TYPES[e.type].label).join(', ')}
          </p>
        )}
        {doc.text ? (
          <>
            <div className="notice notice-info">Select any part of the text below, then tap “Create entry from selection”.</div>
            <div id="doc-text" className="doc-text">
              {doc.text}
            </div>
          </>
        ) : (
          <Empty title="No readable text">This file is stored, but its text could not be read (scanned PDFs and Word files are not read yet).</Empty>
        )}
      </main>
      {selection && !picking && !entry && (
        <div className="selection-bar">
          <div className="small muted" style={{ marginBottom: 6 }}>
            Selected: “{selection.slice(0, 70)}
            {selection.length > 70 ? '…' : ''}”
          </div>
          <button className="btn btn-primary btn-block" onMouseDown={(e) => e.preventDefault()} onClick={() => setPicking(selection)}>
            Create entry from selection
          </button>
        </div>
      )}
      {picking && <TypePicker onClose={() => setPicking(undefined)} onPick={(type) => start(type, picking)} />}
      {entry && <EntrySheet key={entry.id} initial={entry} onClose={() => setEntry(undefined)} />}
    </>
  );
}
