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
import { t, type MessageKey } from '../i18n';
import { RequirementsTab } from './AppRequirements';
import { SubmitTab } from './AppSubmit';
import { InterviewsTab } from './AppInterviews';
import { NotesTab, PeopleTab, ResourcesTab, TasksTab, TimelineTab } from './AppMisc';

const TABS = [
  { id: 'overview', key: 'application.tabOverview' },
  { id: 'requirements', key: 'application.tabRequirements' },
  { id: 'submit', key: 'application.tabSubmit' },
  { id: 'interviews', key: 'application.tabInterviews' },
  { id: 'tasks', key: 'application.tabTasks' },
  { id: 'notes', key: 'application.tabNotes' },
  { id: 'people', key: 'application.tabPeople' },
  { id: 'files', key: 'application.tabFiles' },
  { id: 'posting', key: 'application.tabPosting' },
  { id: 'timeline', key: 'application.tabTimeline' },
] as const satisfies readonly { id: string; key: MessageKey }[];
type TabId = (typeof TABS)[number]['id'];

export function ApplicationPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as TabId) || 'overview';
  const app = useLiveQuery(() => db.applications.get(id), [id]);
  const company = useLiveQuery(() => (app ? db.companies.get(app.companyId) : undefined), [app?.companyId]);

  if (!app) return <TopBar title={t('application.title')} back="/" />;
  return (
    <>
      <TopBar title={app.title} sub={company?.name} back="/" actions={<StatusBadge status={app.status} />} />
      <main className="page">
        <div className="subtabs">
          <Tabs ariaLabel={t('application.sections')} value={tab} onChange={(next) => setParams({ tab: next }, { replace: true })} options={TABS.map(({ id, key }) => ({ id, label: t(key) }))} />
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
    if (status === 'applied') toast(t('application.markedApplied'));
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
                {t('application.applyBy', { date: fmtDate(app.deadline) })}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="stage-track" role="group" aria-label={t('application.stage')}>
        {ACTIVE_STATUSES.map((s, i) => (
          <button
            key={s}
            className={`stage-step${i <= reached ? ' reached' : ''}${!closed && i === reached ? ' current' : ''}`}
            aria-pressed={app.status === s}
            title={t('application.moveTo', { status: statusLabel(s) })}
            onClick={() => changeStatus(s)}
          >
            <span>{s === 'interviewing' ? t('apps.stageInterviews') : statusLabel(s)}</span>
          </button>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 6 }}>
        <Field label={t('application.status')}>
          <select value={app.status} onChange={(e) => changeStatus(e.target.value as Status)} aria-label={t('application.status')}>
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        {closed && (
          <p className="muted small">
            {app.stageReached ? t('application.closedNoticeReached', { stage: statusLabel(app.stageReached) }) : t('application.closedNotice')}
          </p>
        )}
        {app.appliedAt && !closed && (
          <p className="small">
            {followUp
              ? t('application.appliedOnFollowUp', { date: fmtDate(app.appliedAt), followUp: fmtDate(followUp) })
              : t('application.appliedOn', { date: fmtDate(app.appliedAt) })}
          </p>
        )}
        <div className="row-wrap">
          {app.status === 'saved' || app.status === 'preparing' ? (
            <button className="btn btn-primary btn-small" onClick={() => changeStatus('applied')}>
              <Check {...ICON_SMALL} aria-hidden />
              {t('application.markApplied')}
            </button>
          ) : null}
          <button className="btn btn-small" onClick={() => setEmail('follow-up')}>
            <Mail {...ICON_SMALL} aria-hidden />
            {t('application.writeEmail')}
          </button>
          {app.jobUrl && (
            <a className="btn btn-small" href={app.jobUrl} target="_blank" rel="noreferrer">
              <ExternalLink {...ICON_SMALL} aria-hidden />
              {t('application.openJobPage')}
            </a>
          )}
        </div>
      </div>

      <h3>{t('application.details')}</h3>
      <SavedInput label={t('application.roleTitle')} value={app.title} onSave={(title) => save({ title })} />
      <div className="grid-2">
        <SavedInput label={t('application.location')} value={app.location} onSave={(location) => save({ location })} />
        <SavedInput label={t('application.workModel')} value={app.workModel} onSave={(workModel) => save({ workModel })} placeholder={t('application.workModelPlaceholder')} />
        <SavedInput label={t('application.salary')} value={app.salary} onSave={(salary) => save({ salary })} />
        <SavedInput label={t('application.source')} value={app.source} onSave={(source) => save({ source })} />
        <SavedInput label={t('application.deadline')} type="date" value={toDateInput(app.deadline)} onSave={(v) => save({ deadline: v || undefined })} />
        <SavedInput
          label={t('application.appliedOnLabel')}
          type="date"
          value={toDateInput(app.appliedAt)}
          onSave={(v) => save({ appliedAt: v ? new Date(v).toISOString() : undefined })}
        />
        <Field label={t('application.priority')}>
          <select value={app.priority} onChange={(e) => save({ priority: Number(e.target.value) as 1 | 2 | 3 })}>
            <option value={1}>{t('application.priorityHigh')}</option>
            <option value={2}>{t('application.priorityNormal')}</option>
            <option value={3}>{t('application.priorityLow')}</option>
          </select>
        </Field>
        <Field label={t('application.excitement')}>
          <select value={app.excitement} onChange={(e) => save({ excitement: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {'★'.repeat(n)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <SavedInput label={t('application.appliedEmail')} type="email" value={app.appliedEmail} onSave={(appliedEmail) => save({ appliedEmail })} />
      <SavedInput label={t('application.nextAction')} value={app.nextAction} onSave={(nextAction) => save({ nextAction })} />

      <button
        className="btn btn-danger btn-block"
        style={{ marginTop: 18 }}
        onClick={async () => {
          const ok = await confirmDialog({
            title: t('application.deleteConfirmTitle'),
            message: t('application.deleteConfirmBody', { title: app.title }),
            confirmLabel: t('application.delete'),
            danger: true,
          });
          if (!ok) return;
          await deleteApplication(app.id);
          navigate('/', { replace: true });
        }}
      >
        <Trash2 {...ICON_SMALL} aria-hidden />
        {t('application.deleteApplication')}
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

  const template = settings.templates.find((x) => x.id === templateId) ?? settings.templates[0];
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
    const name = template?.name ?? t('application.emailFallbackName');
    await logEvent(app.id, 'email', contact ? t('application.emailLoggedTo', { name, contact: contact.name }) : t('application.emailLogged', { name }));
    const patch: Partial<Application> = { lastContactAt: nowIso(), updatedAt: nowIso() };
    if (templateId === 'follow-up') patch.followUpsSent = (app.followUpsSent ?? 0) + 1;
    await db.applications.update(app.id, patch);
    props.onSent?.();
    props.onClose();
  }

  return (
    <Sheet title={t('application.writeEmail')} onClose={props.onClose}>
      <Field label={t('application.template')}>
        <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          {settings.templates.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('application.to')} hint={contacts.length ? undefined : t('application.toHint')}>
        <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
          <option value="">{t('application.noContact')}</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {c.email ? `<${c.email}>` : ''}
            </option>
          ))}
        </select>
      </Field>
      <TextInput label={t('application.subject')} value={current.subject} onChange={(subject) => setEdited({ ...current, subject })} />
      <TextArea label={t('application.message')} value={current.body} onChange={(body) => setEdited({ ...current, body })} rows={8} />
      {leftover && <Notice>{t('application.leftoverPlaceholders')}</Notice>}
      <div className="row-wrap">
        <a
          className="btn btn-primary"
          href={mailtoUrl(contact?.email ?? '', current.subject, current.body)}
          onClick={() => void sent()}
        >
          {t('application.openInMail')}
        </a>
        <button
          className="btn"
          onClick={async () => {
            await copyText(`${current.subject}\n\n${current.body}`);
            toast(t('application.copied'));
          }}
        >
          {t('application.copy')}
        </button>
        <button className="btn" onClick={() => void sent()}>
          {t('application.markSent')}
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
    <Sheet title={t('application.congratsTitle')} onClose={onClose}>
      <p>{t('application.acceptedClosed', { status: statusLabel('accepted') })}</p>
      {others.length === 0 ? (
        <p className="muted">{t('application.noOthers')}</p>
      ) : (
        <>
          <p>{t('application.othersOpen', { count: others.length })}</p>
          {others.map((a) => (
            <label key={a.id} className="check-row">
              <input type="checkbox" checked={chosen.has(a.id)} onChange={() => toggle(a.id)} />
              <span>
                {a.title} <span className="muted small">({statusLabel(a.status)})</span>
              </span>
            </label>
          ))}
          <p className="muted small">{t('application.withdrawHint')}</p>
          <button
            className="btn btn-primary btn-block"
            disabled={chosen.size === 0}
            onClick={async () => {
              for (const a of others) if (chosen.has(a.id)) await setStatus(a, 'withdrawn');
              toast(t('application.withdrawnToast', { count: chosen.size }));
              onClose();
            }}
          >
            {t('application.withdrawSelected', { count: chosen.size })}
          </button>
        </>
      )}
      <button className="btn btn-block" style={{ marginTop: 8 }} onClick={onClose}>
        {t('application.keepOpen')}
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
    toast(t('application.postingSaved', { count: added }));
    setEditing(false);
  }

  return (
    <div>
      {p ? (
        <p className="muted small">
          {p.ats !== 'unknown'
            ? t('application.archivedCopyAts', { date: fmtDate(p.fetchedAt), ats: ATS_LABELS[p.ats] })
            : t('application.archivedCopy', { date: fmtDate(p.fetchedAt) })}
        </p>
      ) : (
        <p className="muted">{t('application.noPosting')}</p>
      )}
      <div className="row-wrap" style={{ marginBottom: 14 }}>
        <button className="btn btn-small" onClick={() => setEditing(true)}>
          {p ? t('application.editText') : t('application.pasteJobText')}
        </button>
        {p && (
          <button
            className="btn btn-small"
            onClick={async () => {
              const added = await reparseRequirements(app);
              toast(added ? t('application.requirementsAdded', { count: added }) : t('application.noNewRequirements'));
            }}
          >
            {t('application.extractAgain')}
          </button>
        )}
      </div>
      {p && <div className="doc-text">{p.text}</div>}
      {editing && (
        <Sheet title={t('application.jobTextTitle')} onClose={() => setEditing(false)} wide>
          <TextArea label={t('application.fullDescription')} value={text} onChange={setText} rows={12} />
          <button className="btn btn-primary btn-block" onClick={saveText} disabled={!text.trim()}>
            {t('application.saveAndExtract')}
          </button>
        </Sheet>
      )}
    </div>
  );
}
