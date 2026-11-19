import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, deleteEverything, saveSettings } from '../db';
import type { Answer, Application, Contact, Interview, Note, Settings, Status, SubmitItem, VaultEntry } from '../core/types';
import { ENTRY_TYPES, STATUSES, daysBetween, fmtDate, isClosed, statusLabel } from '../core/domain';
import { ATS_LABELS, domainOf } from '../core/ats';
import { DEFAULT_TEMPLATES } from '../core/templates';
import { AiSettingsSection } from './AiSettings';
import { Empty, SavedInput, StatusBadge, TopBar, toast, useCompanies, useSettings } from './common';

export function CompanyPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const company = useLiveQuery(() => db.companies.get(id), [id]);
  const apps = useLiveQuery(() => db.applications.where('companyId').equals(id).toArray(), [id], [] as Application[]);
  const contacts = useLiveQuery(() => db.contacts.where('companyId').equals(id).toArray(), [id], [] as Contact[]);
  if (!company) return <TopBar title="Company" back />;
  const save = (patch: Partial<typeof company>) => db.companies.update(id, patch);

  return (
    <>
      <TopBar title={company.name} sub={company.ats !== 'unknown' ? `Careers site runs on ${ATS_LABELS[company.ats]}` : undefined} back />
      <main className="page no-tabs">
        <SavedInput label="Name" value={company.name} onSave={(name) => save({ name })} />
        <SavedInput
          label="Website"
          type="url"
          value={company.website}
          onSave={(website) => save({ website, domains: [...new Set([...company.domains, domainOf(website)].filter(Boolean))] })}
        />
        <SavedInput label="Careers page" type="url" value={company.careersUrl} onSave={(careersUrl) => save({ careersUrl })} />
        <SavedInput
          label="Notes: what they do, why you're interested, culture, news"
          value={company.notes}
          onSave={(notes) => save({ notes })}
          multiline
          rows={5}
        />
        <div className="row-wrap">
          {company.website && (
            <a className="btn btn-small" href={company.website} target="_blank" rel="noreferrer">
              Open website
            </a>
          )}
          {company.careersUrl && (
            <a className="btn btn-small" href={company.careersUrl} target="_blank" rel="noreferrer">
              Open careers page
            </a>
          )}
        </div>

        <h3>Applications · {apps.length}</h3>
        <div className="list">
          {apps.map((a) => (
            <Link key={a.id} to={`/app/${a.id}`} className="card">
              <div className="spread">
                <span className="card-title">{a.title}</span>
                <StatusBadge status={a.status} />
              </div>
              <div className="card-meta">
                Created {fmtDate(a.createdAt)}
                {a.stageReached ? ` · reached ${statusLabel(a.stageReached)}` : ''}
              </div>
            </Link>
          ))}
        </div>

        <h3>People · {contacts.length}</h3>
        {contacts.map((c) => (
          <div key={c.id} className="card">
            <div className="card-title">{c.name}</div>
            <div className="card-meta">
              {c.role}
              {c.email && (
                <>
                  {' · '}
                  <a href={`mailto:${c.email}`}>{c.email}</a>
                </>
              )}
            </div>
          </div>
        ))}
        {contacts.length === 0 && <p className="muted small">Add contacts from an application’s People tab.</p>}

        {apps.length === 0 && (
          <button
            className="btn btn-danger btn-block"
            style={{ marginTop: 16 }}
            onClick={async () => {
              if (!confirm(`Delete ${company.name}?`)) return;
              await db.contacts.where('companyId').equals(id).delete();
              await db.companies.delete(id);
              navigate('/', { replace: true });
            }}
          >
            Delete company
          </button>
        )}
      </main>
    </>
  );
}

interface Hit {
  key: string;
  group: string;
  title: string;
  detail: string;
  to: string;
}

const snippet = (text: string, needle: string) => {
  const at = text.toLowerCase().indexOf(needle);
  if (at < 0) return text.slice(0, 110);
  const start = Math.max(0, at - 40);
  return `${start ? '…' : ''}${text.slice(start, at + needle.length + 70).replace(/\s+/g, ' ')}`;
};

export function SearchPage() {
  const [q, setQ] = useState('');
  const companies = useCompanies();
  const data = useLiveQuery(
    async () => ({
      apps: await db.applications.toArray(),
      notes: await db.notes.toArray(),
      items: await db.submitItems.toArray(),
      interviews: await db.interviews.toArray(),
      entries: await db.entries.toArray(),
      answers: await db.answers.toArray(),
    }),
    [],
  );
  const needle = q.trim().toLowerCase();
  const hits: Hit[] = [];
  if (data && needle.length >= 2) {
    const appTitle = new Map(data.apps.map((a) => [a.id, `${a.title} · ${companies.get(a.companyId)?.name ?? ''}`]));
    const match = (s: string) => s.toLowerCase().includes(needle);
    for (const a of data.apps as Application[]) {
      const company = companies.get(a.companyId)?.name ?? '';
      if (match(`${a.title} ${company} ${a.location}`)) hits.push({ key: a.id, group: 'Applications', title: a.title, detail: company, to: `/app/${a.id}` });
      else if (a.posting && match(a.posting.text))
        hits.push({ key: `p${a.id}`, group: 'Job postings', title: a.title, detail: snippet(a.posting.text, needle), to: `/app/${a.id}?tab=posting` });
    }
    for (const n of data.notes as Note[])
      if (match(n.text)) hits.push({ key: n.id, group: 'Notes', title: appTitle.get(n.applicationId) ?? '', detail: snippet(n.text, needle), to: `/app/${n.applicationId}?tab=notes` });
    for (const i of data.items as SubmitItem[])
      if (match(`${i.label} ${i.content}`))
        hits.push({ key: i.id, group: 'Drafts and answers', title: i.label, detail: `${appTitle.get(i.applicationId) ?? ''} — ${snippet(i.content, needle)}`, to: `/app/${i.applicationId}?tab=submit` });
    for (const iv of data.interviews as Interview[]) {
      for (const [n, line] of iv.questionsAsked.split('\n').entries())
        if (line.trim() && match(line))
          hits.push({ key: `${iv.id}q${n}`, group: 'Interview questions', title: line.trim(), detail: `${iv.type} · ${appTitle.get(iv.applicationId) ?? ''}`, to: `/app/${iv.applicationId}?tab=interviews` });
      if (match(iv.debrief))
        hits.push({ key: `${iv.id}d`, group: 'Interview debriefs', title: `${iv.type} · ${appTitle.get(iv.applicationId) ?? ''}`, detail: snippet(iv.debrief, needle), to: `/app/${iv.applicationId}?tab=interviews` });
    }
    for (const e of data.entries as VaultEntry[])
      if (match(`${e.title} ${e.body} ${e.tags.join(' ')} ${Object.values(e.fields).join(' ')}`))
        hits.push({ key: e.id, group: 'Vault', title: e.title, detail: ENTRY_TYPES[e.type].label, to: '/vault?tab=entries' });
    for (const a of data.answers as Answer[])
      if (match(`${a.question} ${a.content}`)) hits.push({ key: a.id, group: 'Answer bank', title: a.question, detail: snippet(a.content, needle), to: '/vault?tab=answers' });
  }
  const groups = [...new Set(hits.map((h) => h.group))];
  const allQuestions = (data?.interviews ?? []).flatMap((iv: Interview) =>
    iv.questionsAsked
      .split('\n')
      .filter((l) => l.trim())
      .map((line, n) => ({ key: `${iv.id}${n}`, line: line.trim(), type: iv.type, appId: iv.applicationId })),
  );

  return (
    <>
      <TopBar title="Search" back />
      <main className="page no-tabs">
        <input type="search" autoFocus placeholder="Search everything" aria-label="Search everything" value={q} onChange={(e) => setQ(e.target.value)} />
        {needle.length >= 2 && hits.length === 0 && <Empty title="No results" />}
        {groups.map((g) => (
          <section key={g}>
            <h3>{g}</h3>
            <div className="list">
              {hits
                .filter((h) => h.group === g)
                .slice(0, 30)
                .map((h) => (
                  <Link key={h.key} to={h.to} className="card">
                    <div className="card-title">{h.title}</div>
                    <div className="card-meta">{h.detail}</div>
                  </Link>
                ))}
            </div>
          </section>
        ))}
        {needle.length < 2 && (
          <>
            <h3>Interview question log · {allQuestions.length}</h3>
            {allQuestions.length === 0 && <p className="muted small">Questions you record in interviews are collected here.</p>}
            <div className="list">
              {allQuestions.map((x) => (
                <Link key={x.key} to={`/app/${x.appId}?tab=interviews`} className="card">
                  <div>{x.line}</div>
                  <div className="card-meta">{x.type}</div>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}

export function InsightsPage() {
  const apps = useLiveQuery(() => db.applications.toArray(), [], [] as Application[]);
  const interviews = useLiveQuery(() => db.interviews.toArray(), [], [] as Interview[]);
  const applied = apps.filter((a) => a.appliedAt);
  const reached = (stages: Status[]) => applied.filter((a) => stages.includes(a.status) || (a.stageReached && stages.includes(a.stageReached))).length;
  const responded = reached(['screening', 'interviewing', 'offer', 'accepted']) + applied.filter((a) => a.status === 'rejected' && a.stageReached === 'applied').length;
  const interviewed = reached(['interviewing', 'offer', 'accepted']);
  const offers = reached(['offer', 'accepted']);
  const pct = (n: number) => (applied.length ? Math.round((n / applied.length) * 100) : 0);
  const thisWeek = applied.filter((a) => daysBetween(a.appliedAt!, new Date()) <= 7).length;
  const bySource = new Map<string, number>();
  for (const a of apps) bySource.set(a.source || 'Not set', (bySource.get(a.source || 'Not set') ?? 0) + 1);

  return (
    <>
      <TopBar title="Insights" back />
      <main className="page no-tabs">
        {apps.length === 0 ? (
          <Empty title="Nothing to show yet">Numbers appear once you have applications.</Empty>
        ) : (
          <>
            <div className="stat-grid">
              <div className="stat">
                <b>{apps.filter((a) => !isClosed(a.status)).length}</b>Active
              </div>
              <div className="stat">
                <b>{applied.length}</b>Applied in total
              </div>
              <div className="stat">
                <b>{thisWeek}</b>Applied in the last 7 days
              </div>
              <div className="stat">
                <b>{interviews.length}</b>Interviews logged
              </div>
            </div>
            <h3>Of the applications you sent</h3>
            {[
              { label: 'Got a response', n: responded },
              { label: 'Reached interviews', n: interviewed },
              { label: 'Got an offer', n: offers },
            ].map((row) => (
              <div key={row.label} style={{ marginBottom: 10 }}>
                <div className="spread small">
                  <span>{row.label}</span>
                  <span>
                    {row.n} of {applied.length} ({pct(row.n)}%)
                  </span>
                </div>
                <div className="bar">
                  <span style={{ width: `${pct(row.n)}%` }} />
                </div>
              </div>
            ))}
            <h3>By status</h3>
            {STATUSES.map((s) => {
              const n = apps.filter((a) => a.status === s.id).length;
              return n ? (
                <div key={s.id} className="spread small" style={{ padding: '4px 0' }}>
                  <span>{s.label}</span>
                  <span>{n}</span>
                </div>
              ) : null;
            })}
            <h3>Where you found them</h3>
            {[...bySource.entries()].map(([source, n]) => (
              <div key={source} className="spread small" style={{ padding: '4px 0' }}>
                <span>{source}</span>
                <span>{n}</span>
              </div>
            ))}
          </>
        )}
      </main>
    </>
  );
}

export function SettingsPage() {
  const settings = useSettings();
  const [open, setOpen] = useState<string>();
  const save = (patch: Partial<Settings>) => saveSettings({ ...settings, ...patch });
  const profile = (patch: Partial<Settings['profile']>) => save({ profile: { ...settings.profile, ...patch } });
  const template = (id: string, patch: { subject?: string; body?: string }) =>
    save({ templates: settings.templates.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

  return (
    <>
      <TopBar title="Settings" back />
      <main className="page no-tabs">
        <div className="notice notice-info">Everything is stored only on this device. There is no backup yet: uninstalling the app or clearing its data deletes it.</div>
        <h3>About you (used in emails and exported letters)</h3>
        <SavedInput label="Full name" value={settings.profile.name} onSave={(name) => profile({ name })} />
        <SavedInput label="Email" type="email" value={settings.profile.email} onSave={(email) => profile({ email })} />
        <SavedInput label="Phone" type="tel" value={settings.profile.phone} onSave={(phone) => profile({ phone })} />
        <SavedInput label="City / address" value={settings.profile.address} onSave={(address) => profile({ address })} />
        <SavedInput label="Links (LinkedIn, GitHub, website)" value={settings.profile.links} onSave={(links) => profile({ links })} />

        <h3>Reminders</h3>
        <SavedInput
          label="Follow up after (days since applying, comma-separated)"
          value={settings.followUpDays.join(', ')}
          onSave={(v) => {
            const days = v
              .split(',')
              .map((x) => parseInt(x, 10))
              .filter((n) => n > 0)
              .sort((a, b) => a - b);
            if (days.length) void save({ followUpDays: days });
            else toast('Enter at least one number of days');
          }}
        />
        <SavedInput
          label="Suggest “Ghosted” after (days without news)"
          type="number"
          value={String(settings.ghostDays)}
          onSave={(v) => parseInt(v, 10) > 0 && save({ ghostDays: parseInt(v, 10) })}
        />

        <AiSettingsSection settings={settings} save={save} />

        <h3>Email templates</h3>
        <p className="muted small">
          Placeholders: {'{{role}} {{company}} {{applied_date}} {{my_name}} {{contact_name}} {{contact_first_name}}'}
        </p>
        <div className="list">
          {settings.templates.map((t) => (
            <div key={t.id} className="card">
              <button className="btn btn-small" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? undefined : t.id)}>
                {open === t.id ? '▾' : '▸'} {t.name}
              </button>
              {open === t.id && (
                <div style={{ marginTop: 10 }}>
                  <SavedInput label="Subject" value={t.subject} onSave={(subject) => template(t.id, { subject })} />
                  <SavedInput label="Message" value={t.body} onSave={(body) => template(t.id, { body })} multiline rows={8} />
                </div>
              )}
            </div>
          ))}
        </div>
        <button
          className="btn btn-small"
          style={{ marginTop: 8 }}
          onClick={() => confirm('Reset all email templates to the originals?') && save({ templates: DEFAULT_TEMPLATES })}
        >
          Reset templates
        </button>

        <h3>Data</h3>
        <button
          className="btn btn-danger btn-block"
          onClick={() => {
            if (confirm('Delete ALL your data (vault, applications, drafts)? This cannot be undone.') && confirm('Really delete everything?')) void deleteEverything();
          }}
        >
          Delete all data
        </button>
      </main>
    </>
  );
}
