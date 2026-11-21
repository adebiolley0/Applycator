import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Banknote, Building2, CalendarClock, Check, ExternalLink, Laptop, Mail, MapPin, Trash2 } from 'lucide-react';
import { db, deleteApplication, logEvent, setStatus } from '../db';
import type { Application, Company, Contact, Status } from '../core/types';
import { ACTIVE_STATUSES, STATUSES, fmtDate, isClosed, nowIso, statusLabel } from '../core/domain';
import { nextFollowUp } from '../core/reminders';
import { fillTemplate, mailtoUrl } from '../core/templates';
import { copyText } from '../core/export';
import { ATS_LABELS } from '../core/ats';
import { reparseRequirements } from '../actions';
import { Field, ICON_SMALL, Monogram, Notice, SavedInput, Sheet, StatusBadge, Tabs, TextArea, TextInput, TopBar, confirmDialog, toDateInput, toast, useSettings } from './common';
import { RequirementsTab } from './AppRequirements';
import { SubmitTab } from './AppSubmit';
import { InterviewsTab } from './AppInterviews';
import { NotesTab, PeopleTab, ResourcesTab, TasksTab, TimelineTab } from './AppMisc';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'requirements', label: 'Requirements' },
  { id: 'submit', label: 'To submit' },
  { id: 'interviews', label: 'Interviews' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'notes', label: 'Notes' },
  { id: 'people', label: 'People' },
  { id: 'files', label: 'Files' },
  { id: 'posting', label: 'Posting' },
  { id: 'timeline', label: 'Timeline' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function ApplicationPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as TabId) || 'overview';
  const app = useLiveQuery(() => db.applications.get(id), [id]);
  const company = useLiveQuery(() => (app ? db.companies.get(app.companyId) : undefined), [app?.companyId]);

  if (!app) return <TopBar title="Application" back="/" />;
  return (
    <>
      <TopBar title={app.title} sub={company?.name} back="/" actions={<StatusBadge status={app.status} />} />
      <main className="page">
        <div className="subtabs">
          <Tabs ariaLabel="Sections" value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} options={[...TABS]} />
        </div>
        {tab === 'overview' && <OverviewTab app={app} company={company} />}
        {tab === 'requirements' && <RequirementsTab app={app} />}
        {tab === 'submit' && <SubmitTab app={app} />}
        {tab === 'interviews' && <InterviewsTab app={app} company={company} />}
        {tab === 'tasks' && <TasksTab app={app} />}
        {tab === 'notes' && <NotesTab app={app} />}
        {tab === 'people' && <PeopleTab app={app} />}
        {tab === 'files' && <ResourcesTab app={app} />}
        {tab === 'posting' && <PostingTab app={app} />}
        {tab === 'timeline' && <TimelineTab app={app} />}
      </main>
    </>
  );
}

function OverviewTab({ app, company }: { app: Application; company?: Company }) {
  const navigate = useNavigate();
  const settings = useSettings();
  const [email, setEmail] = useState<string | undefined>();
  const [accepted, setAccepted] = useState(false);
  const save = (patch: Partial<Application>) => db.applications.update(app.id, { ...patch, updatedAt: nowIso() });
  const followUp = nextFollowUp(app, settings.followUpDays);
  const closed = isClosed(app.status);
  // For a closed application the track shows how far it got.
  const reached = ACTIVE_STATUSES.indexOf(closed ? (app.stageReached ?? 'saved') : app.status);

  async function changeStatus(status: Status) {
    await setStatus(app, status);
    if (status === 'accepted') setAccepted(true);
    if (status === 'applied') toast('Marked as applied. Drafted items were locked as submitted.');
  }

  return (
    <div>
      <div className="app-head">
        <Monogram name={company?.name ?? ''} />
        <div className="grow">
          <h2>{app.title}</h2>
          <div className="facts">
            {company && (
              <span>
                <Building2 {...ICON_SMALL} aria-hidden />
                <Link to={`/company/${company.id}`}>{company.name}</Link>
              </span>
            )}
            {app.location && (
              <span>
                <MapPin {...ICON_SMALL} aria-hidden />
                {app.location}
              </span>
            )}
            {app.workModel && (
              <span>
                <Laptop {...ICON_SMALL} aria-hidden />
                {app.workModel}
              </span>
            )}
            {app.salary && (
              <span>
                <Banknote {...ICON_SMALL} aria-hidden />
                {app.salary}
              </span>
            )}
            {app.deadline && !app.appliedAt && (
              <span>
                <CalendarClock {...ICON_SMALL} aria-hidden />
                Apply by {fmtDate(app.deadline)}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="stage-track" role="group" aria-label="Stage">
        {ACTIVE_STATUSES.map((s, i) => (
          <button
            key={s}
            className={`stage-step${i <= reached ? ' reached' : ''}${!closed && i === reached ? ' current' : ''}`}
            aria-pressed={app.status === s}
            title={`Move to ${statusLabel(s)}`}
            onClick={() => changeStatus(s)}
          >
            <span>{s === 'interviewing' ? 'Interviews' : statusLabel(s)}</span>
          </button>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 6 }}>
        <Field label="Status">
          <select value={app.status} onChange={(e) => changeStatus(e.target.value as Status)} aria-label="Status">
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        {closed && (
          <p className="muted small">
            This application is closed{app.stageReached ? ` (reached: ${statusLabel(app.stageReached)})` : ''}. Reminders are off.
          </p>
        )}
        {app.appliedAt && !closed && (
          <p className="small">
            Applied {fmtDate(app.appliedAt)}
            {followUp ? ` · next follow-up ${fmtDate(followUp)}` : ''}
          </p>
        )}
        <div className="row-wrap">
          {app.status === 'saved' || app.status === 'preparing' ? (
            <button className="btn btn-primary btn-small" onClick={() => changeStatus('applied')}>
              <Check {...ICON_SMALL} aria-hidden />
              Mark as applied
            </button>
          ) : null}
          <button className="btn btn-small" onClick={() => setEmail('follow-up')}>
            <Mail {...ICON_SMALL} aria-hidden />
            Write email
          </button>
          {app.jobUrl && (
            <a className="btn btn-small" href={app.jobUrl} target="_blank" rel="noreferrer">
              <ExternalLink {...ICON_SMALL} aria-hidden />
              Open job page
            </a>
          )}
        </div>
      </div>

      <h3>Details</h3>
      <SavedInput label="Role title" value={app.title} onSave={(title) => save({ title })} />
      <div className="grid-2">
        <SavedInput label="Location" value={app.location} onSave={(location) => save({ location })} />
        <SavedInput label="Work model" value={app.workModel} onSave={(workModel) => save({ workModel })} placeholder="Remote / hybrid / on-site" />
        <SavedInput label="Salary range" value={app.salary} onSave={(salary) => save({ salary })} />
        <SavedInput label="Found via" value={app.source} onSave={(source) => save({ source })} />
        <SavedInput label="Deadline" type="date" value={toDateInput(app.deadline)} onSave={(v) => save({ deadline: v || undefined })} />
        <SavedInput
          label="Applied on"
          type="date"
          value={toDateInput(app.appliedAt)}
          onSave={(v) => save({ appliedAt: v ? new Date(v).toISOString() : undefined })}
        />
        <Field label="Priority">
          <select value={app.priority} onChange={(e) => save({ priority: Number(e.target.value) as 1 | 2 | 3 })}>
            <option value={1}>High</option>
            <option value={2}>Normal</option>
            <option value={3}>Low</option>
          </select>
        </Field>
        <Field label="Excitement">
          <select value={app.excitement} onChange={(e) => save({ excitement: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {'★'.repeat(n)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <SavedInput label="Email address used to apply" type="email" value={app.appliedEmail} onSave={(appliedEmail) => save({ appliedEmail })} />
      <SavedInput label="Next action" value={app.nextAction} onSave={(nextAction) => save({ nextAction })} />

      <button
        className="btn btn-danger btn-block"
        style={{ marginTop: 18 }}
        onClick={async () => {
          const ok = await confirmDialog({
            title: 'Delete this application?',
            message: `“${app.title}” and everything in it (requirements, drafts, interviews, notes) will be deleted. This cannot be undone.`,
            confirmLabel: 'Delete',
            danger: true,
          });
          if (!ok) return;
          await deleteApplication(app.id);
          navigate('/', { replace: true });
        }}
      >
        <Trash2 {...ICON_SMALL} aria-hidden />
        Delete application
      </button>

      {email && <EmailSheet app={app} company={company} templateId={email} onClose={() => setEmail(undefined)} />}
      {accepted && <AcceptedSheet app={app} onClose={() => setAccepted(false)} />}
    </div>
  );
}

export function EmailSheet(props: { app: Application; company?: Company; templateId: string; onClose: () => void; onSent?: () => void }) {
  const { app, company } = props;
  const settings = useSettings();
  const contacts = useLiveQuery(() => db.contacts.where('companyId').equals(app.companyId).toArray(), [app.companyId], [] as Contact[]);
  const [templateId, setTemplateId] = useState(props.templateId);
  const [contactId, setContactId] = useState('');
  const [edited, setEdited] = useState<{ key: string; subject: string; body: string }>();

  const template = settings.templates.find((t) => t.id === templateId) ?? settings.templates[0];
  const contact = contacts.find((c) => c.id === contactId);
  const values = {
    role: app.title,
    company: company?.name ?? '',
    applied_date: fmtDate(app.appliedAt),
    my_name: settings.profile.name,
    contact_name: contact?.name ?? '',
    contact_first_name: contact?.name.split(' ')[0] ?? '',
  };
  const key = `${templateId}:${contactId}`;
  const current =
    edited?.key === key
      ? edited
      : { key, subject: fillTemplate(template?.subject ?? '', values), body: fillTemplate(template?.body ?? '', values) };
  const leftover = /\{\{\w+\}\}/.test(current.subject + current.body);

  async function sent() {
    await logEvent(app.id, 'email', `Email: ${template?.name ?? 'message'}${contact ? ` to ${contact.name}` : ''}`);
    const patch: Partial<Application> = { lastContactAt: nowIso(), updatedAt: nowIso() };
    if (templateId === 'follow-up') patch.followUpsSent = (app.followUpsSent ?? 0) + 1;
    await db.applications.update(app.id, patch);
    props.onSent?.();
    props.onClose();
  }

  return (
    <Sheet title="Write email" onClose={props.onClose}>
      <Field label="Template">
        <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          {settings.templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="To" hint={contacts.length ? undefined : 'Add contacts in the People tab to fill in the name and address.'}>
        <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
          <option value="">No contact selected</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {c.email ? `<${c.email}>` : ''}
            </option>
          ))}
        </select>
      </Field>
      <TextInput label="Subject" value={current.subject} onChange={(subject) => setEdited({ ...current, subject })} />
      <TextArea label="Message" value={current.body} onChange={(body) => setEdited({ ...current, body })} rows={8} />
      {leftover && <Notice>Some placeholders in {'{{…}}'} are still empty. Fill them in before sending.</Notice>}
      <div className="row-wrap">
        <a
          className="btn btn-primary"
          href={mailtoUrl(contact?.email ?? '', current.subject, current.body)}
          onClick={() => void sent()}
        >
          Open in mail app
        </a>
        <button
          className="btn"
          onClick={async () => {
            await copyText(`${current.subject}\n\n${current.body}`);
            toast('Copied');
          }}
        >
          Copy
        </button>
        <button className="btn" onClick={() => void sent()}>
          Mark as sent
        </button>
      </div>
    </Sheet>
  );
}

function AcceptedSheet({ app, onClose }: { app: Application; onClose: () => void }) {
  const others = useLiveQuery(
    async () => (await db.applications.toArray()).filter((a) => a.id !== app.id && !isClosed(a.status)),
    [app.id],
    [] as Application[],
  );
  const [picked, setPicked] = useState<Set<string> | undefined>();
  const chosen = picked ?? new Set(others.map((a) => a.id));
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };
  return (
    <Sheet title="Congratulations" onClose={onClose}>
      <p>This application is now closed as Accepted.</p>
      {others.length === 0 ? (
        <p className="muted">You have no other open applications.</p>
      ) : (
        <>
          <p>You still have {others.length} open application{others.length === 1 ? '' : 's'}. Withdraw the ones you no longer need:</p>
          {others.map((a) => (
            <label key={a.id} className="check-row">
              <input type="checkbox" checked={chosen.has(a.id)} onChange={() => toggle(a.id)} />
              <span>
                {a.title} <span className="muted small">({statusLabel(a.status)})</span>
              </span>
            </label>
          ))}
          <p className="muted small">Each one has a “Withdraw my application” email template under Write email.</p>
          <button
            className="btn btn-primary btn-block"
            disabled={chosen.size === 0}
            onClick={async () => {
              for (const a of others) if (chosen.has(a.id)) await setStatus(a, 'withdrawn');
              toast(`${chosen.size} application${chosen.size === 1 ? '' : 's'} withdrawn`);
              onClose();
            }}
          >
            Withdraw selected ({chosen.size})
          </button>
        </>
      )}
      <button className="btn btn-block" style={{ marginTop: 8 }} onClick={onClose}>
        Keep them open
      </button>
    </Sheet>
  );
}

function PostingTab({ app }: { app: Application }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(app.posting?.text ?? '');
  const p = app.posting;

  async function saveText() {
    const posting = { ats: p?.ats ?? 'unknown', url: app.jobUrl, html: '', text, fetchedAt: nowIso() } as const;
    await db.applications.update(app.id, { posting, updatedAt: nowIso() });
    const added = await reparseRequirements({ ...app, posting });
    toast(`Posting saved. ${added} new requirement${added === 1 ? '' : 's'} found.`);
    setEditing(false);
  }

  return (
    <div>
      {p ? (
        <p className="muted small">
          Archived copy from {fmtDate(p.fetchedAt)}
          {p.ats !== 'unknown' ? ` · ${ATS_LABELS[p.ats]}` : ''}. It stays here even if the company removes the posting.
        </p>
      ) : (
        <p className="muted">No posting saved yet. Paste the job text to keep a copy and extract its requirements.</p>
      )}
      <div className="row-wrap" style={{ marginBottom: 14 }}>
        <button className="btn btn-small" onClick={() => setEditing(true)}>
          {p ? 'Edit text' : 'Paste job text'}
        </button>
        {p && (
          <button
            className="btn btn-small"
            onClick={async () => {
              const added = await reparseRequirements(app);
              toast(added ? `${added} requirement${added === 1 ? '' : 's'} added` : 'No new requirements found');
            }}
          >
            Extract requirements again
          </button>
        )}
      </div>
      {p && <div className="doc-text">{p.text}</div>}
      {editing && (
        <Sheet title="Job text" onClose={() => setEditing(false)} wide>
          <TextArea label="Full job description" value={text} onChange={setText} rows={12} />
          <button className="btn btn-primary btn-block" onClick={saveText} disabled={!text.trim()}>
            Save and extract requirements
          </button>
        </Sheet>
      )}
    </div>
  );
}
