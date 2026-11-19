import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Answer, DocKind, EntryType, InboxItem, VaultDocument, VaultEntry } from '../core/types';
import { DOC_KINDS, ENTRY_TYPES, ENTRY_TYPE_ORDER, fmtDate, nowIso, uid } from '../core/domain';
import { extractText } from '../core/pdf';
import { copyText } from '../core/export';
import { AutoTextarea, Chips, Empty, Field, Select, Sheet, TextArea, TextInput, TopBar, toast, useDraft } from './common';

type Tab = 'entries' | 'documents' | 'answers' | 'inbox';

export const blankEntry = (type: EntryType, patch: Partial<VaultEntry> = {}): VaultEntry => ({
  id: uid(),
  type,
  title: '',
  body: '',
  fields: {},
  tags: [],
  createdAt: nowIso(),
  updatedAt: nowIso(),
  ...patch,
});

export function VaultPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'entries';
  const entries = useLiveQuery(() => db.entries.toArray(), [], [] as VaultEntry[]);
  const documents = useLiveQuery(() => db.documents.toArray(), [], [] as VaultDocument[]);
  const answers = useLiveQuery(() => db.answers.toArray(), [], [] as Answer[]);
  const inbox = useLiveQuery(() => db.inbox.toArray(), [], [] as InboxItem[]);

  return (
    <>
      <TopBar
        title="Vault"
        actions={
          <Link className="icon-btn" to="/search" aria-label="Search">
            ⌕
          </Link>
        }
      />
      <main className="page">
        <Chips
          ariaLabel="Vault sections"
          value={tab}
          onChange={(t) => setParams({ tab: t }, { replace: true })}
          options={[
            { id: 'entries', label: 'Entries', count: entries.length },
            { id: 'documents', label: 'Documents', count: documents.length },
            { id: 'answers', label: 'Answer bank', count: answers.length },
            { id: 'inbox', label: 'Inbox', count: inbox.length },
          ]}
        />
        {tab === 'entries' && <EntriesTab entries={entries} />}
        {tab === 'documents' && <DocumentsTab documents={documents} />}
        {tab === 'answers' && <AnswersTab answers={answers} />}
        {tab === 'inbox' && <InboxTab inbox={inbox} />}
      </main>
    </>
  );
}

function entrySummary(e: VaultEntry): string {
  const f = e.fields;
  const dates = [f.start, f.end || (f.start ? 'now' : '')].filter(Boolean).join(' – ') || f.date || '';
  return [f.company || f.school || f.issuer || f.venue || f.context || f.category, f.level || f.metric || f.value, dates].filter(Boolean).join(' · ');
}

function EntriesTab({ entries }: { entries: VaultEntry[] }) {
  const [editing, setEditing] = useState<VaultEntry>();
  const [choosing, setChoosing] = useState(false);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = entries.filter(
    (e) => !needle || `${e.title} ${e.body} ${e.tags.join(' ')} ${Object.values(e.fields).join(' ')}`.toLowerCase().includes(needle),
  );

  return (
    <div>
      {entries.length === 0 ? (
        <Empty title="Your vault is empty">
          Add your experience, accomplishments, skills and diplomas once, then reuse them in every application. Tip: upload your CV under
          Documents and create entries by selecting its text.
        </Empty>
      ) : (
        <input type="search" placeholder="Search entries" aria-label="Search entries" value={q} onChange={(e) => setQ(e.target.value)} />
      )}
      {ENTRY_TYPE_ORDER.map((type) => {
        const group = shown
          .filter((e) => e.type === type)
          .sort((a, b) => (b.fields.start || b.fields.date || '').localeCompare(a.fields.start || a.fields.date || '') || a.title.localeCompare(b.title));
        if (!group.length) return null;
        return (
          <section key={type}>
            <h3>
              {ENTRY_TYPES[type].plural} · {group.length}
            </h3>
            <div className="list">
              {group.map((e) => (
                <button key={e.id} className="card" onClick={() => setEditing(e)}>
                  <div className="card-title">{e.title || 'Untitled'}</div>
                  {entrySummary(e) && <div className="card-meta">{entrySummary(e)}</div>}
                  {e.tags.length > 0 && <div className="card-meta">{e.tags.map((t) => `#${t}`).join(' ')}</div>}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <button className="fab" onClick={() => setChoosing(true)}>
        ＋ Add entry
      </button>
      {choosing && (
        <TypePicker
          onClose={() => setChoosing(false)}
          onPick={(type) => {
            setChoosing(false);
            setEditing(blankEntry(type));
          }}
        />
      )}
      {editing && <EntrySheet key={editing.id} initial={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

export function TypePicker(props: { onPick: (type: EntryType) => void; onClose: () => void }) {
  return (
    <Sheet title="What do you want to add?" onClose={props.onClose}>
      <div className="list">
        {ENTRY_TYPE_ORDER.map((type) => (
          <button key={type} className="card" onClick={() => props.onPick(type)}>
            <span className="card-title">{ENTRY_TYPES[type].label}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function EntrySheet(props: { initial: VaultEntry; onClose: () => void; onSaved?: () => void }) {
  const [e, patch] = useDraft(props.initial);
  const [tags, setTags] = useState(props.initial.tags.join(', '));
  const exists = useLiveQuery(async () => Boolean(await db.entries.get(props.initial.id)), [props.initial.id], false);
  const def = ENTRY_TYPES[e.type];
  const setField = (key: string, value: string) => patch({ fields: { ...e.fields, [key]: value } });

  async function save() {
    await db.entries.put({
      ...e,
      title: e.title.trim(),
      tags: tags
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean),
      updatedAt: nowIso(),
    });
    toast('Saved to your vault');
    props.onSaved?.();
    props.onClose();
  }

  return (
    <Sheet title={exists ? def.label : `New ${def.label.toLowerCase()}`} onClose={props.onClose}>
      <Select
        label="Type"
        value={e.type}
        onChange={(type) => patch({ type })}
        options={ENTRY_TYPE_ORDER.map((t) => ({ id: t, label: ENTRY_TYPES[t].label }))}
      />
      <TextInput label={def.titleLabel} value={e.title} onChange={(title) => patch({ title })} autoFocus={!exists} />
      {def.fields.map((f) =>
        f.type === 'textarea' ? (
          <TextArea key={f.key} label={f.label} value={e.fields[f.key] ?? ''} onChange={(v) => setField(f.key, v)} rows={2} />
        ) : (
          <TextInput key={f.key} label={f.label} type={f.type ?? 'text'} value={e.fields[f.key] ?? ''} onChange={(v) => setField(f.key, v)} />
        ),
      )}
      <TextArea label={def.bodyLabel} value={e.body} onChange={(body) => patch({ body })} rows={4} />
      <TextInput label="Tags (comma-separated)" value={tags} onChange={setTags} placeholder="python, leadership" />
      <div className="row">
        <button className="btn btn-primary grow" onClick={save} disabled={!e.title.trim()}>
          Save
        </button>
        {exists && (
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!confirm('Delete this entry from your vault?')) return;
              await db.entries.delete(e.id);
              props.onClose();
            }}
          >
            Delete
          </button>
        )}
      </div>
    </Sheet>
  );
}

function DocumentsTab({ documents }: { documents: VaultDocument[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const sorted = [...documents].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  async function upload(files: FileList | null) {
    setBusy(true);
    try {
      for (const file of Array.from(files ?? [])) {
        let text = '';
        try {
          text = await extractText(file);
        } catch {
          toast(`Could not read the text of ${file.name}. The file is still saved.`);
        }
        const kind: DocKind = /cv|resume|résumé/i.test(file.name) ? 'cv' : /cover|letter|motivation/i.test(file.name) ? 'cover_letter' : 'other';
        await db.documents.add({ id: uid(), name: file.name, kind, mime: file.type, blob: file, text, createdAt: nowIso() });
      }
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div>
      <button className="btn btn-primary btn-block" onClick={() => input.current?.click()} disabled={busy}>
        {busy ? 'Reading…' : '＋ Add documents (PDF or text)'}
      </button>
      <input ref={input} type="file" multiple hidden accept=".pdf,.txt,.md,.tex,.doc,.docx,application/pdf,text/*" onChange={(e) => upload(e.target.files)} />
      {documents.length === 0 && (
        <Empty title="No documents yet">
          Upload your CV as a PDF, past cover letters, diplomas and certificates. Originals are kept exactly as uploaded.
        </Empty>
      )}
      <div className="list" style={{ marginTop: 12 }}>
        {sorted.map((d) => (
          <Link key={d.id} className="card" to={`/vault/doc/${d.id}`}>
            <div className="spread">
              <span className="card-title">{d.name}</span>
              <span className="badge">{DOC_KINDS.find((k) => k.id === d.kind)?.label}</span>
            </div>
            <div className="card-meta">
              Added {fmtDate(d.createdAt)} · {d.text ? `${d.text.length.toLocaleString()} characters of text` : 'no readable text'}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function AnswersTab({ answers }: { answers: Answer[] }) {
  const [editing, setEditing] = useState<Answer>();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = answers
    .filter((a) => !needle || `${a.question} ${a.content} ${a.tags.join(' ')}`.toLowerCase().includes(needle))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const blank = (): Answer => ({ id: uid(), question: '', content: '', tags: [], createdAt: nowIso(), updatedAt: nowIso() });

  return (
    <div>
      {answers.length === 0 ? (
        <Empty title="No saved answers yet">
          Keep reusable answers to common questions here (“Why this company?”, “Describe a conflict…”). Use {'{{company}}'} and {'{{role}}'} as
          placeholders; they are filled in when you insert an answer.
        </Empty>
      ) : (
        <input type="search" placeholder="Search answers" aria-label="Search answers" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 8 }} />
      )}
      <div className="list">
        {shown.map((a) => (
          <button key={a.id} className="card" onClick={() => setEditing(a)}>
            <div className="card-title">{a.question || 'Untitled'}</div>
            <div className="card-meta">
              {a.content.slice(0, 120)}
              {a.content.length > 120 ? '…' : ''}
            </div>
          </button>
        ))}
      </div>
      <button className="fab" onClick={() => setEditing(blank())}>
        ＋ Add answer
      </button>
      {editing && <AnswerSheet key={editing.id} initial={editing} isNew={!answers.some((a) => a.id === editing.id)} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

function AnswerSheet(props: { initial: Answer; isNew: boolean; onClose: () => void }) {
  const [a, patch] = useDraft(props.initial);
  return (
    <Sheet title={props.isNew ? 'New answer' : 'Answer'} onClose={props.onClose} wide>
      <TextInput label="Question" value={a.question} onChange={(question) => patch({ question })} autoFocus={props.isNew} />
      <TextArea label="Answer" value={a.content} onChange={(content) => patch({ content })} rows={8} hint={`${a.content.length} characters`} />
      <div className="row-wrap">
        <button
          className="btn btn-primary grow"
          disabled={!a.question.trim()}
          onClick={async () => {
            await db.answers.put({ ...a, updatedAt: nowIso() });
            props.onClose();
          }}
        >
          Save
        </button>
        <button
          className="btn"
          onClick={async () => {
            await copyText(a.content);
            toast('Copied');
          }}
        >
          Copy
        </button>
        {!props.isNew && (
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!confirm('Delete this answer?')) return;
              await db.answers.delete(a.id);
              props.onClose();
            }}
          >
            Delete
          </button>
        )}
      </div>
    </Sheet>
  );
}

function InboxTab({ inbox }: { inbox: InboxItem[] }) {
  const [text, setText] = useState('');
  const [converting, setConverting] = useState<InboxItem>();
  const [entry, setEntry] = useState<{ entry: VaultEntry; from: InboxItem }>();
  const sorted = [...inbox].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  async function add() {
    if (!text.trim()) return;
    await db.inbox.add({ id: uid(), text: text.trim(), createdAt: nowIso() });
    setText('');
  }

  return (
    <div>
      <Field label="Quick capture" hint="Jot it down now, turn it into a proper entry later.">
        <AutoTextarea value={text} onChange={setText} minRows={2} placeholder="e.g. Got praise from the VP for the migration, cut latency 40%" ariaLabel="Quick capture" />
      </Field>
      <button className="btn btn-primary btn-block" onClick={add} disabled={!text.trim()}>
        Add to inbox
      </button>
      {inbox.length === 0 && <Empty title="Inbox is empty" />}
      <div className="list" style={{ marginTop: 12 }}>
        {sorted.map((item) => (
          <div key={item.id} className="card">
            <div className="pre">{item.text}</div>
            <div className="card-meta">{fmtDate(item.createdAt, true)}</div>
            <div className="row-wrap" style={{ marginTop: 8 }}>
              <button className="btn btn-small btn-primary" onClick={() => setConverting(item)}>
                Make an entry
              </button>
              <button className="btn btn-small btn-danger" onClick={() => confirm('Delete this note?') && db.inbox.delete(item.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
      {converting && (
        <TypePicker
          onClose={() => setConverting(undefined)}
          onPick={(type) => {
            setEntry({ entry: blankEntry(type, { body: converting.text }), from: converting });
            setConverting(undefined);
          }}
        />
      )}
      {entry && <EntrySheet key={entry.entry.id} initial={entry.entry} onClose={() => setEntry(undefined)} onSaved={() => db.inbox.delete(entry.from.id)} />}
    </div>
  );
}
