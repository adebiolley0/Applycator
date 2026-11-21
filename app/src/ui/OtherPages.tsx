import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChartNoAxesColumn, ChevronRight, ExternalLink, Search, SearchX, Trash2 } from 'lucide-react';
import { db } from '../db';
import type { Answer, Application, Contact, Interview, Note, Status, SubmitItem, VaultEntry } from '../core/types';
import { ENTRY_TYPES, STATUSES, daysBetween, fmtDate, isClosed, statusLabel } from '../core/domain';
import { ATS_LABELS, domainOf } from '../core/ats';
import { Empty, ICON, ICON_SMALL, Monogram, SavedInput, SearchInput, StatusBadge, TopBar, confirmDialog, useCompanies } from './common';

export function CompanyPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const company = useLiveQuery(() => db.companies.get(id), [id]);
  const apps = useLiveQuery(() => db.applications.where('companyId').equals(id).toArray(), [id], [] as Application[]);
  const contacts = useLiveQuery(() => db.contacts.where('companyId').equals(id).toArray(), [id], [] as Contact[]);
  if (!company) return <TopBar title="Company" back width="narrow" />;
  const save = (patch: Partial<typeof company>) => db.companies.update(id, patch);

  return (
    <>
      <TopBar title={company.name} sub={company.ats !== 'unknown' ? `Careers site runs on ${ATS_LABELS[company.ats]}` : undefined} back width="narrow" />
      <main className="page narrow">
        <div className="app-head">
          <Monogram name={company.name} />
          <div className="grow">
            <h2>{company.name}</h2>
            <div className="facts">
              <span>
                {apps.length} application{apps.length === 1 ? '' : 's'}
              </span>
              {company.ats !== 'unknown' && <span>{ATS_LABELS[company.ats]}</span>}
            </div>
          </div>
        </div>
        <SavedInput label="Name" value={company.name} onSave={(name) => save({ name })} />
        <SavedInput
          label="Website"
          type="url"
          value={company.website}
          onSave={(website) => save({ website, domains: [...new Set([...company.domains, domainOf(website)].filter(Boolean))] })}
        />
        <SavedInput label="Careers page" type="url" value={company.careersUrl} onSave={(careersUrl) => save({ careersUrl })} />
        <SavedInput label="Notes: what they do, why you're interested, culture, news" value={company.notes} onSave={(notes) => save({ notes })} multiline rows={5} />
        <div className="row-wrap">
          {company.website && (
            <a className="btn btn-small" href={company.website} target="_blank" rel="noreferrer">
              <ExternalLink {...ICON_SMALL} aria-hidden />
              Open website
            </a>
          )}
          {company.careersUrl && (
            <a className="btn btn-small" href={company.careersUrl} target="_blank" rel="noreferrer">
              <ExternalLink {...ICON_SMALL} aria-hidden />
              Open careers page
            </a>
          )}
        </div>

        <h3>Applications · {apps.length}</h3>
        <div className="list">
          {apps.map((a) => (
            <Link key={a.id} to={`/app/${a.id}`} className="card">
              <div className="spread" style={{ alignItems: 'flex-start' }}>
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
        {contacts.length > 0 && (
          <div className="group">
            {contacts.map((c) => (
              <div key={c.id} className="group-row">
                <span className="grow">
                  <span className="card-title" style={{ display: 'block' }}>
                    {c.name}
                  </span>
                  <span className="card-meta" style={{ display: 'block' }}>
                    {c.role}
                    {c.email && (
                      <>
                        {c.role ? ' · ' : ''}
                        <a href={`mailto:${c.email}`}>{c.email}</a>
                      </>
                    )}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
        {contacts.length === 0 && <p className="muted small">Add contacts from an application’s People tab.</p>}

        {apps.length === 0 && (
          <button
            className="btn btn-danger btn-block"
            style={{ marginTop: 18 }}
            onClick={async () => {
              if (!(await confirmDialog({ title: `Delete ${company.name}?`, message: 'Its contacts are deleted too.', confirmLabel: 'Delete', danger: true }))) return;
              await db.contacts.where('companyId').equals(id).delete();
              await db.companies.delete(id);
              navigate('/', { replace: true });
            }}
          >
            <Trash2 {...ICON_SMALL} aria-hidden />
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
      <TopBar title="Search" back width="narrow" />
      <main className="page narrow">
        <SearchInput value={q} onChange={setQ} placeholder="Search everything" ariaLabel="Search everything" autoFocus icon={<Search {...ICON_SMALL} aria-hidden />} />
        {needle.length >= 2 && hits.length === 0 && <Empty icon={SearchX} title="No results" />}
        {groups.map((g) => (
          <section key={g}>
            <h2 className="section-label">{g}</h2>
            <div className="group">
              {hits
                .filter((h) => h.group === g)
                .slice(0, 30)
                .map((h) => (
                  <Link key={h.key} to={h.to} className="group-row">
                    <span className="grow">
                      <span className="card-title" style={{ display: 'block' }}>
                        {h.title}
                      </span>
                      <span className="card-meta" style={{ display: 'block' }}>
                        {h.detail}
                      </span>
                    </span>
                    <ChevronRight {...ICON} className="chev" aria-hidden />
                  </Link>
                ))}
            </div>
          </section>
        ))}
        {needle.length < 2 && (
          <>
            <h2 className="section-label">Interview question log · {allQuestions.length}</h2>
            {allQuestions.length === 0 && <p className="muted small">Questions you record in interviews are collected here.</p>}
            {allQuestions.length > 0 && (
              <div className="group">
                {allQuestions.map((x) => (
                  <Link key={x.key} to={`/app/${x.appId}?tab=interviews`} className="group-row">
                    <span className="grow">
                      <span style={{ display: 'block' }}>{x.line}</span>
                      <span className="card-meta" style={{ display: 'block' }}>
                        {x.type}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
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
      <TopBar title="Insights" back width="narrow" />
      <main className="page narrow">
        {apps.length === 0 ? (
          <Empty icon={ChartNoAxesColumn} title="Nothing to show yet">
            Numbers appear once you have applications.
          </Empty>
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
            <h2 className="section-label">Of the applications you sent</h2>
            {[
              { label: 'Got a response', n: responded },
              { label: 'Reached interviews', n: interviewed },
              { label: 'Got an offer', n: offers },
            ].map((row) => (
              <div key={row.label} style={{ marginBottom: 14 }}>
                <div className="spread small" style={{ marginBottom: 6 }}>
                  <span style={{ fontWeight: 600 }}>{row.label}</span>
                  <span className="muted nums">
                    {row.n} of {applied.length} ({pct(row.n)}%)
                  </span>
                </div>
                <div className="bar">
                  <span style={{ width: `${pct(row.n)}%` }} />
                </div>
              </div>
            ))}
            <h2 className="section-label">By status</h2>
            <div>
              {STATUSES.map((s) => {
                const n = apps.filter((a) => a.status === s.id).length;
                return n ? (
                  <div key={s.id} className="kv">
                    <span>{s.label}</span>
                    <span className="nums">{n}</span>
                  </div>
                ) : null;
              })}
            </div>
            <h2 className="section-label">Where you found them</h2>
            <div>
              {[...bySource.entries()].map(([source, n]) => (
                <div key={source} className="kv">
                  <span>{source}</span>
                  <span className="nums">{n}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}
