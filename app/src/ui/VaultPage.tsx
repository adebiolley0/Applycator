import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Answer, DocKind, EntryType, InboxItem, VaultDocument, VaultEntry } from '../core/types';
import { DOC_KINDS, ENTRY_TYPES, ENTRY_TYPE_ORDER, fmtDate, nowIso, uid } from '../core/domain';
import { extractText } from '../core/pdf';
import { copyText } from '../core/export';
import { Archive, ChevronRight, FileText, FileUp, Inbox, LoaderCircle, MessageSquareQuote, Search } from 'lucide-react';
import { t, getLocale } from '../i18n';
import { AutoTextarea, Empty, Field, ICON, ICON_SMALL, SearchInput, Select, Sheet, Tabs, TextArea, TextInput, TopBar, confirmDialog, toast, useDraft, type PrimaryAction } from './common';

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
  // What "+" does depends on the section being shown.
  const [action, setAction] = useState<PrimaryAction>();

  return (
    <>
      <TopBar
        title={t('vault.title')}
        home
        primary={action}
        actions={
          <Link className="icon-btn only-narrow" to="/search" aria-label={t('vault.search')}>
            <Search {...ICON} />
          </Link>
        }
      />
      <main className="page has-dock">
        <Tabs
          ariaLabel={t('vault.sections')}
          value={tab}
          onChange={(next) => setParams({ tab: next }, { replace: true })}
          options={[
            { id: 'entries', label: t('vault.tabEntries'), count: entries.length },
            { id: 'documents', label: t('vault.tabDocuments'), count: documents.length },
            { id: 'answers', label: t('vault.tabAnswers'), count: answers.length },
            { id: 'inbox', label: t('vault.tabInbox'), count: inbox.length },
          ]}
        />
        <div style={{ height: 16 }} />
        {tab === 'entries' && <EntriesTab entries={entries} setAction={setAction} />}
        {tab === 'documents' && <DocumentsTab documents={documents} setAction={setAction} />}
        {tab === 'answers' && <AnswersTab answers={answers} setAction={setAction} />}
        {tab === 'inbox' && <InboxTab inbox={inbox} setAction={setAction} />}
      </main>
    </>
  );
}

type SetAction = (action: PrimaryAction | undefined) => void;

/** Registers a section's main action while that section is shown. */
function useSectionAction(setAction: SetAction, label: string | undefined, run: () => void) {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    setAction(label ? { label, short: t('vault.add'), onClick: () => latest.current() } : undefined);
    return () => setAction(undefined);
  }, [label, setAction]);
}

function entrySummary(e: VaultEntry): string {
  const f = e.fields;
  const dates = [f.start, f.end || (f.start ? t('vault.now') : '')].filter(Boolean).join(' – ') || f.date || '';
  return [f.company || f.school || f.issuer || f.venue || f.context || f.category, f.level || f.metric || f.value, dates].filter(Boolean).join(' · ');
}

function EntriesTab({ entries, setAction }: { entries: VaultEntry[]; setAction: SetAction }) {
  const [editing, setEditing] = useState<VaultEntry>();
  const [choosing, setChoosing] = useState(false);
  const [q, setQ] = useState('');
  useSectionAction(setAction, t('vault.addEntry'), () => setChoosing(true));
  const needle = q.trim().toLowerCase();
  const shown = entries.filter(
    (e) => !needle || `${e.title} ${e.body} ${e.tags.join(' ')} ${Object.values(e.fields).join(' ')}`.toLowerCase().includes(needle),
  );

  return (
    <div>
      {entries.length === 0 ? (
        <Empty
          icon={Archive}
          title={t('vault.emptyTitle')}
          action={
            <button className="btn btn-primary" onClick={() => setChoosing(true)}>
              {t('vault.addFirstEntry')}
            </button>
          }
        >
          {t('vault.emptyBody')}
        </Empty>
      ) : (
        <SearchInput value={q} onChange={setQ} placeholder={t('vault.searchEntries')} ariaLabel={t('vault.searchEntries')} icon={<Search {...ICON_SMALL} aria-hidden />} />
      )}
      {ENTRY_TYPE_ORDER.map((type) => {
        const group = shown
          .filter((e) => e.type === type)
          .sort((a, b) => (b.fields.start || b.fields.date || '').localeCompare(a.fields.start || a.fields.date || '') || a.title.localeCompare(b.title));
        if (!group.length) return null;
        return (
          <section key={type}>
            <h2 className="section-label">
              {ENTRY_TYPES[type].plural} · {group.length}
            </h2>
            <div className="group">
              {group.map((e) => (
                <button key={e.id} className="group-row" onClick={() => setEditing(e)}>
                  <span className="grow">
                    <span className="card-title" style={{ display: 'block' }}>
                      {e.title || t('vault.untitled')}
                    </span>
                    {entrySummary(e) && (
                      <span className="card-meta" style={{ display: 'block' }}>
                        {entrySummary(e)}
                      </span>
                    )}
                    {e.tags.length > 0 && (
                      <span className="card-meta" style={{ display: 'block' }}>
                        {e.tags.map((tag) => `#${tag}`).join(' ')}
                      </span>
                    )}
                  </span>
                  <ChevronRight {...ICON} className="chev" aria-hidden />
                </button>
              ))}
            </div>
          </section>
        );
      })}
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
    <Sheet title={t('vault.typePickerTitle')} onClose={props.onClose}>
      <div className="group">
        {ENTRY_TYPE_ORDER.map((type) => (
          <button key={type} className="group-row" onClick={() => props.onPick(type)}>
            <span className="card-title grow">{ENTRY_TYPES[type].label}</span>
            <ChevronRight {...ICON} className="chev" aria-hidden />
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
        .map((tag) => tag.trim().replace(/^#/, ''))
        .filter(Boolean),
      updatedAt: nowIso(),
    });
    toast(t('vault.savedToVault'));
    props.onSaved?.();
    props.onClose();
  }

  return (
    <Sheet title={exists ? def.label : t('vault.newEntryTitle', { type: getLocale() === 'de' ? def.label : def.label.toLowerCase() })} onClose={props.onClose}>
      <Select
        label={t('vault.type')}
        value={e.type}
        onChange={(type) => patch({ type })}
        options={ENTRY_TYPE_ORDER.map((type) => ({ id: type, label: ENTRY_TYPES[type].label }))}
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
      <TextInput label={t('vault.tagsLabel')} value={tags} onChange={setTags} placeholder={t('vault.tagsPlaceholder')} />
      <div className="row">
        <button className="btn btn-primary grow" onClick={save} disabled={!e.title.trim()}>
          {t('vault.save')}
        </button>
        {exists && (
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: t('vault.deleteEntryTitle'), message: t('vault.deleteEntryMessage'), confirmLabel: t('vault.delete'), danger: true }))) return;
              await db.entries.delete(e.id);
              props.onClose();
            }}
          >
            {t('vault.delete')}
          </button>
        )}
      </div>
    </Sheet>
  );
}

function DocumentsTab({ documents, setAction }: { documents: VaultDocument[]; setAction: SetAction }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const sorted = [...documents].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  useSectionAction(setAction, t('vault.addDocument'), () => input.current?.click());

  async function upload(files: FileList | null) {
    setBusy(true);
    try {
      for (const file of Array.from(files ?? [])) {
        let text = '';
        try {
          text = await extractText(file);
        } catch {
          toast(t('vault.readFailed', { name: file.name }));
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
      <button className="btn btn-block" onClick={() => input.current?.click()} disabled={busy}>
        {busy ? <LoaderCircle {...ICON_SMALL} className="spin" aria-hidden /> : <FileUp {...ICON_SMALL} aria-hidden />}
        {busy ? t('vault.reading') : t('vault.addDocuments')}
      </button>
      <input ref={input} type="file" multiple hidden accept=".pdf,.txt,.md,.tex,.doc,.docx,application/pdf,text/*" onChange={(e) => upload(e.target.files)} />
      {documents.length === 0 && (
        <Empty icon={FileText} title={t('vault.noDocumentsTitle')}>
          {t('vault.noDocumentsBody')}
        </Empty>
      )}
      {sorted.length > 0 && (
        <div className="group" style={{ marginTop: 14 }}>
          {sorted.map((d) => (
            <Link key={d.id} className="group-row" to={`/vault/doc/${d.id}`}>
              <FileText {...ICON} aria-hidden />
              <span className="grow">
                <span className="card-title" style={{ display: 'block' }}>
                  {d.name}
                </span>
                <span className="card-meta" style={{ display: 'block' }}>
                  {t('vault.added', { date: fmtDate(d.createdAt) })} · {d.text ? t('vault.textCharacters', { count: d.text.length }) : t('vault.noReadableText')}
                </span>
              </span>
              <span className="badge">{DOC_KINDS.find((k) => k.id === d.kind)?.label}</span>
              <ChevronRight {...ICON} className="chev" aria-hidden />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function AnswersTab({ answers, setAction }: { answers: Answer[]; setAction: SetAction }) {
  const [editing, setEditing] = useState<Answer>();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = answers
    .filter((a) => !needle || `${a.question} ${a.content} ${a.tags.join(' ')}`.toLowerCase().includes(needle))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const blank = (): Answer => ({ id: uid(), question: '', content: '', tags: [], createdAt: nowIso(), updatedAt: nowIso() });
  useSectionAction(setAction, t('vault.addAnswer'), () => setEditing(blank()));

  return (
    <div>
      {answers.length === 0 ? (
        <Empty
          icon={MessageSquareQuote}
          title={t('vault.noAnswersTitle')}
          action={
            <button className="btn btn-primary" onClick={() => setEditing(blank())}>
              {t('vault.addFirstAnswer')}
            </button>
          }
        >
          {t('vault.noAnswersBody', { company: '{{company}}', role: '{{role}}' })}
        </Empty>
      ) : (
        <div style={{ marginBottom: 12 }}>
          <SearchInput value={q} onChange={setQ} placeholder={t('vault.searchAnswers')} ariaLabel={t('vault.searchAnswers')} icon={<Search {...ICON_SMALL} aria-hidden />} />
        </div>
      )}
      <div className="list">
        {shown.map((a) => (
          <button key={a.id} className="card" onClick={() => setEditing(a)}>
            <div className="card-title">{a.question || t('vault.untitled')}</div>
            <div className="card-meta">
              {a.content.slice(0, 120)}
              {a.content.length > 120 ? '…' : ''}
            </div>
          </button>
        ))}
      </div>
      {editing && <AnswerSheet key={editing.id} initial={editing} isNew={!answers.some((a) => a.id === editing.id)} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

function AnswerSheet(props: { initial: Answer; isNew: boolean; onClose: () => void }) {
  const [a, patch] = useDraft(props.initial);
  return (
    <Sheet title={props.isNew ? t('vault.newAnswer') : t('vault.answer')} onClose={props.onClose} wide>
      <TextInput label={t('vault.question')} value={a.question} onChange={(question) => patch({ question })} autoFocus={props.isNew} />
      <TextArea label={t('vault.answer')} value={a.content} onChange={(content) => patch({ content })} rows={8} hint={t('vault.characters', { count: a.content.length })} />
      <div className="row-wrap">
        <button
          className="btn btn-primary grow"
          disabled={!a.question.trim()}
          onClick={async () => {
            await db.answers.put({ ...a, updatedAt: nowIso() });
            props.onClose();
          }}
        >
          {t('vault.save')}
        </button>
        <button
          className="btn"
          onClick={async () => {
            await copyText(a.content);
            toast(t('vault.copied'));
          }}
        >
          {t('vault.copy')}
        </button>
        {!props.isNew && (
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: t('vault.deleteAnswerTitle'), confirmLabel: t('vault.delete'), danger: true }))) return;
              await db.answers.delete(a.id);
              props.onClose();
            }}
          >
            {t('vault.delete')}
          </button>
        )}
      </div>
    </Sheet>
  );
}

function InboxTab({ inbox, setAction }: { inbox: InboxItem[]; setAction: SetAction }) {
  const [text, setText] = useState('');
  const [converting, setConverting] = useState<InboxItem>();
  const [entry, setEntry] = useState<{ entry: VaultEntry; from: InboxItem }>();
  const sorted = [...inbox].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  useSectionAction(setAction, undefined, () => {});

  async function add() {
    if (!text.trim()) return;
    await db.inbox.add({ id: uid(), text: text.trim(), createdAt: nowIso() });
    setText('');
  }

  return (
    <div>
      <Field label={t('vault.quickCapture')} hint={t('vault.quickCaptureHint')}>
        <AutoTextarea value={text} onChange={setText} minRows={2} placeholder={t('vault.quickCapturePlaceholder')} ariaLabel={t('vault.quickCapture')} />
      </Field>
      <button className="btn btn-primary btn-block" onClick={add} disabled={!text.trim()}>
        {t('vault.addToInbox')}
      </button>
      {inbox.length === 0 && <Empty icon={Inbox} title={t('vault.inboxEmpty')} />}
      <div className="list" style={{ marginTop: 14 }}>
        {sorted.map((item) => (
          <div key={item.id} className="card">
            <div className="pre">{item.text}</div>
            <div className="card-meta">{fmtDate(item.createdAt, true)}</div>
            <div className="row-wrap" style={{ marginTop: 10 }}>
              <button className="btn btn-small btn-primary" onClick={() => setConverting(item)}>
                {t('vault.makeEntry')}
              </button>
              <button
                className="btn btn-small btn-quiet"
                onClick={async () => {
                  if (await confirmDialog({ title: t('vault.deleteNoteTitle'), confirmLabel: t('vault.delete'), danger: true })) await db.inbox.delete(item.id);
                }}
              >
                {t('vault.delete')}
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
