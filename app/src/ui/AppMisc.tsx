import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, FileText, FolderOpen, History, Link2, ListTodo, NotebookPen, Paperclip, Plus, Trash2, UserRound, X } from 'lucide-react';
import { db } from '../db';
import type { Application, Contact, Note, Resource, Task, TimelineEvent } from '../core/types';
import { fmtDate, nowIso, uid } from '../core/domain';
import { saveOrShare } from '../core/export';
import { AutoTextarea, Empty, ICON, ICON_SMALL, Sheet, TextArea, TextInput, confirmDialog, toast, useDraft } from './common';

export function TasksTab({ app }: { app: Application }) {
  const tasks = useLiveQuery(() => db.tasks.where('applicationId').equals(app.id).toArray(), [app.id], [] as Task[]);
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? '9').localeCompare(b.due ?? '9'));

  async function add() {
    if (!text.trim()) return;
    await db.tasks.add({ id: uid(), applicationId: app.id, text: text.trim(), due: due || undefined, done: false, createdAt: nowIso() });
    setText('');
    setDue('');
  }

  return (
    <div>
      <input value={text} placeholder="e.g. Ask Alex for a referral" aria-label="New task" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      <div className="row" style={{ marginTop: 8, marginBottom: 16 }}>
        <input className="grow" type="date" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="btn btn-primary" onClick={add} disabled={!text.trim()}>
          <Plus {...ICON_SMALL} aria-hidden />
          Add task
        </button>
      </div>
      {tasks.length === 0 && (
        <Empty icon={ListTodo} title="No tasks">
          Your own to-dos for this application, with optional due dates.
        </Empty>
      )}
      {sorted.length > 0 && (
        <div className="group">
          {sorted.map((t) => (
            <div key={t.id} className="group-row" style={{ alignItems: 'flex-start' }}>
              <input type="checkbox" checked={t.done} aria-label={t.text} onChange={() => db.tasks.update(t.id, { done: !t.done })} style={{ marginTop: 3 }} />
              <span className={`grow ${t.done ? 'done' : ''}`} style={t.done ? { textDecoration: 'line-through', color: 'var(--ink-3)' } : undefined}>
                {t.text}
                {t.due && (
                  <span className="card-meta" style={{ display: 'block' }}>
                    Due {fmtDate(t.due)}
                  </span>
                )}
              </span>
              <button className="icon-btn small" aria-label="Delete task" onClick={() => db.tasks.delete(t.id)}>
                <X {...ICON_SMALL} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NotesTab({ app }: { app: Application }) {
  const notes = useLiveQuery(() => db.notes.where('applicationId').equals(app.id).toArray(), [app.id], [] as Note[]);
  const [text, setText] = useState('');
  const sorted = [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  async function add() {
    if (!text.trim()) return;
    await db.notes.add({ id: uid(), applicationId: app.id, text: text.trim(), createdAt: nowIso() });
    setText('');
  }

  return (
    <div>
      <AutoTextarea value={text} onChange={setText} minRows={3} placeholder="Write a note…" ariaLabel="New note" />
      <button className="btn btn-primary btn-block" style={{ margin: '8px 0 16px' }} onClick={add} disabled={!text.trim()}>
        Add note
      </button>
      {notes.length === 0 && <Empty icon={NotebookPen} title="No notes yet" />}
      <div className="list">
        {sorted.map((n) => (
          <div key={n.id} className="card">
            <div className="spread">
              <span className="card-meta" style={{ marginTop: 0 }}>
                {fmtDate(n.createdAt, true)}
              </span>
              <button
                className="icon-btn small"
                aria-label="Delete note"
                onClick={async () => {
                  if (await confirmDialog({ title: 'Delete this note?', confirmLabel: 'Delete', danger: true })) await db.notes.delete(n.id);
                }}
              >
                <Trash2 {...ICON_SMALL} />
              </button>
            </div>
            <div className="pre">{n.text}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const blankContact = (app: Application): Contact => ({
  id: uid(),
  companyId: app.companyId,
  applicationId: app.id,
  name: '',
  role: '',
  email: '',
  linkedin: '',
  notes: '',
});

export function PeopleTab({ app }: { app: Application }) {
  const contacts = useLiveQuery(() => db.contacts.where('companyId').equals(app.companyId).toArray(), [app.companyId], [] as Contact[]);
  const [editing, setEditing] = useState<Contact>();
  return (
    <div>
      {contacts.length === 0 && (
        <Empty icon={UserRound} title="No contacts yet">
          Recruiters, hiring managers, people who referred you. Contacts are shared across this company’s applications.
        </Empty>
      )}
      {contacts.length > 0 && (
        <div className="group">
          {contacts.map((c) => (
            <button key={c.id} className="group-row" onClick={() => setEditing(c)}>
              <span className="avatar" aria-hidden style={{ background: 'var(--sheet-2)', color: 'var(--ink-2)' }}>
                {(c.name || '?')[0].toUpperCase()}
              </span>
              <span className="grow">
                <span className="card-title" style={{ display: 'block' }}>
                  {c.name || 'Unnamed'}
                </span>
                <span className="card-meta" style={{ display: 'block' }}>
                  {[c.role, c.email].filter(Boolean).join(' · ')}
                </span>
              </span>
              <ChevronRight {...ICON} className="chev" aria-hidden />
            </button>
          ))}
        </div>
      )}
      <button className="btn btn-block" style={{ marginTop: 12 }} onClick={() => setEditing(blankContact(app))}>
        <Plus {...ICON_SMALL} aria-hidden />
        Add contact
      </button>
      {editing && <ContactSheet key={editing.id} initial={editing} isNew={!contacts.some((c) => c.id === editing.id)} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

function ContactSheet(props: { initial: Contact; isNew: boolean; onClose: () => void }) {
  const [c, patch] = useDraft(props.initial);
  return (
    <Sheet title={props.isNew ? 'Add contact' : 'Contact'} onClose={props.onClose}>
      <TextInput label="Name" value={c.name} onChange={(name) => patch({ name })} autoFocus={props.isNew} />
      <TextInput label="Role" value={c.role} onChange={(role) => patch({ role })} placeholder="Recruiter, hiring manager…" />
      <TextInput label="Email" type="email" value={c.email} onChange={(email) => patch({ email })} />
      <TextInput label="LinkedIn" type="url" value={c.linkedin} onChange={(linkedin) => patch({ linkedin })} />
      <TextArea label="Notes" value={c.notes} onChange={(notes) => patch({ notes })} />
      <div className="row">
        <button
          className="btn btn-primary grow"
          disabled={!c.name.trim()}
          onClick={async () => {
            await db.contacts.put(c);
            props.onClose();
          }}
        >
          Save
        </button>
        {!props.isNew && (
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: 'Delete this contact?', confirmLabel: 'Delete', danger: true }))) return;
              await db.contacts.delete(c.id);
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

export function ResourcesTab({ app }: { app: Application }) {
  const resources = useLiveQuery(() => db.resources.where('applicationId').equals(app.id).toArray(), [app.id], [] as Resource[]);
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  async function addLink() {
    if (!url.trim()) return;
    await db.resources.add({ id: uid(), applicationId: app.id, kind: 'url', label: label.trim() || url.trim(), value: url.trim(), createdAt: nowIso() });
    setLabel('');
    setUrl('');
  }

  async function addFiles(files: FileList | null) {
    for (const file of Array.from(files ?? [])) {
      await db.resources.add({ id: uid(), applicationId: app.id, kind: 'file', label: file.name, value: file.type, blob: file, createdAt: nowIso() });
    }
    if (fileInput.current) fileInput.current.value = '';
  }

  return (
    <div>
      {resources.length === 0 && (
        <Empty icon={FolderOpen} title="No files or links yet">
          Keep anything related to this application here: files you sent, research links, the take-home brief.
        </Empty>
      )}
      {resources.length > 0 && (
        <div className="group">
          {resources.map((r) => (
            <div key={r.id} className="group-row">
              {r.kind === 'url' ? <Link2 {...ICON} aria-hidden /> : <FileText {...ICON} aria-hidden />}
              <span className="grow">
                {r.kind === 'url' ? (
                  <a href={r.value} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
                    {r.label}
                  </a>
                ) : (
                  <button
                    className="link-btn"
                    onClick={() => (r.blob ? void saveOrShare(r.label, r.blob) : toast('This file is still downloading from your other device.'))}
                  >
                    {r.label}
                  </button>
                )}
                <span className="card-meta" style={{ display: 'block' }}>
                  {r.kind === 'url' ? 'Link' : r.blob ? 'File' : 'File · downloading…'} · added {fmtDate(r.createdAt)}
                </span>
              </span>
              <button
                className="icon-btn small"
                aria-label={`Delete ${r.label}`}
                onClick={async () => {
                  if (await confirmDialog({ title: `Delete “${r.label}”?`, confirmLabel: 'Delete', danger: true })) await db.resources.delete(r.id);
                }}
              >
                <Trash2 {...ICON_SMALL} />
              </button>
            </div>
          ))}
        </div>
      )}
      <h2 className="section-label">Add a link</h2>
      <TextInput label="Link" type="url" value={url} onChange={setUrl} placeholder="https://…" />
      <TextInput label="Label (optional)" value={label} onChange={setLabel} />
      <div className="row-wrap">
        <button className="btn btn-primary" onClick={addLink} disabled={!url.trim()}>
          <Link2 {...ICON_SMALL} aria-hidden />
          Add link
        </button>
        <button className="btn" onClick={() => fileInput.current?.click()}>
          <Paperclip {...ICON_SMALL} aria-hidden />
          Add files
        </button>
        <input ref={fileInput} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      </div>
    </div>
  );
}

export function TimelineTab({ app }: { app: Application }) {
  const events = useLiveQuery(() => db.events.where('applicationId').equals(app.id).toArray(), [app.id], [] as TimelineEvent[]);
  const sorted = [...events].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div>
      {sorted.length === 0 && <Empty icon={History} title="Nothing has happened yet" />}
      <div className="timeline">
        {sorted.map((e) => (
          <div key={e.id} className="timeline-item">
            <time>{fmtDate(e.at, true)}</time>
            <span>{e.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
