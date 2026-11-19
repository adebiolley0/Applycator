import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Application, Interview, Task } from '../core/types';
import { ACTIVE_STATUSES, STATUSES, fmtDate, isClosed, statusLabel } from '../core/domain';
import { computeAttention, type AttentionItem } from '../core/reminders';
import { Chips, Empty, StatusBadge, TopBar, useCompanies, useSettings } from './common';

type Filter = 'active' | 'closed' | 'all';
type View = 'list' | 'board' | 'companies';

function whenLabel(item: AttentionItem): { text: string; cls: string } {
  if (item.inDays < 0) return { text: `${-item.inDays}d overdue`, cls: 'overdue' };
  if (item.inDays === 0) return { text: 'Today', cls: 'today' };
  if (item.inDays === 1) return { text: 'Tomorrow', cls: '' };
  return { text: `In ${item.inDays} days`, cls: '' };
}

export function ApplicationsPage() {
  const apps = useLiveQuery(() => db.applications.toArray(), [], undefined as Application[] | undefined);
  const interviews = useLiveQuery(() => db.interviews.toArray(), [], [] as Interview[]);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], [] as Task[]);
  const companies = useCompanies();
  const settings = useSettings();
  const [filter, setFilter] = useState<Filter>('active');
  const [view, setView] = useState<View>('list');
  const [query, setQuery] = useState('');

  const attention = useMemo(
    () => computeAttention({ applications: apps ?? [], interviews, tasks, settings, now: new Date() }),
    [apps, interviews, tasks, settings],
  );

  if (!apps) return null;
  const name = (a: Application) => companies.get(a.companyId)?.name ?? '';
  const q = query.trim().toLowerCase();
  const shown = apps
    .filter((a) => (filter === 'all' ? true : filter === 'active' ? !isClosed(a.status) : isClosed(a.status)))
    .filter((a) => !q || `${a.title} ${name(a)} ${a.location}`.toLowerCase().includes(q))
    .sort((a, b) => a.priority - b.priority || b.updatedAt.localeCompare(a.updatedAt));
  const activeCount = apps.filter((a) => !isClosed(a.status)).length;

  const card = (a: Application) => {
    const next = attention.find((x) => x.applicationId === a.id);
    return (
      <Link key={a.id} to={`/app/${a.id}`} className="card">
        <div className="spread">
          <span className="card-title">{a.title}</span>
          <StatusBadge status={a.status} />
        </div>
        <div className="card-meta">
          {[name(a), a.location, a.deadline && !a.appliedAt ? `Deadline ${fmtDate(a.deadline)}` : ''].filter(Boolean).join(' · ')}
        </div>
        {next && <div className="card-meta">▸ {next.text}</div>}
        {a.priority === 1 && <span className="badge badge-warn">High priority</span>}
      </Link>
    );
  };

  return (
    <>
      <TopBar
        title="Applications"
        actions={
          <>
            <Link className="icon-btn" to="/search" aria-label="Search">
              ⌕
            </Link>
            <Link className="icon-btn" to="/insights" aria-label="Insights">
              ◔
            </Link>
            <Link className="icon-btn" to="/settings" aria-label="Settings">
              ⚙
            </Link>
          </>
        }
      />
      <main className="page">
        {attention.length > 0 && (
          <details className="attention" open>
            <summary>
              <span>Needs attention</span>
              <span className="badge badge-warn">{attention.length}</span>
            </summary>
            {attention.slice(0, 12).map((item) => {
              const app = apps.find((a) => a.id === item.applicationId);
              const when = whenLabel(item);
              return (
                <Link key={item.key} className="attention-item" to={`/app/${item.applicationId}?tab=${item.tab}`}>
                  <span className={`attention-when ${when.cls}`}>{when.text}</span>
                  <span className="grow">
                    {item.text}
                    <span className="card-meta" style={{ display: 'block' }}>
                      {app ? `${app.title} · ${name(app)}` : ''}
                    </span>
                  </span>
                </Link>
              );
            })}
          </details>
        )}

        {apps.length === 0 ? (
          <Empty title="No applications yet">
            Tap “New application”, paste a job link, and Applycator reads the posting and lists what you need to submit.
          </Empty>
        ) : (
          <>
            <input
              type="search"
              placeholder="Filter by role, company, location"
              aria-label="Filter applications"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ marginBottom: 8 }}
            />
            <div className="filters">
              <Chips
                ariaLabel="Filter"
                value={filter}
                onChange={setFilter}
                options={[
                  { id: 'active', label: 'Active', count: activeCount },
                  { id: 'closed', label: 'Closed', count: apps.length - activeCount },
                  { id: 'all', label: 'All' },
                ]}
              />
              <Chips
                ariaLabel="View"
                value={view}
                onChange={setView}
                options={[
                  { id: 'list', label: 'List' },
                  { id: 'board', label: 'Board' },
                  { id: 'companies', label: 'Companies' },
                ]}
              />
            </div>

            {view === 'list' && (
              <div className="list">
                {shown.map(card)}
                {shown.length === 0 && <Empty title="Nothing matches this filter" />}
              </div>
            )}

            {view === 'board' && (
              <div className="board">
                {STATUSES.filter((s) => (filter === 'active' ? ACTIVE_STATUSES.includes(s.id) : filter === 'closed' ? s.closed : true)).map(
                  (s) => {
                    const col = shown.filter((a) => a.status === s.id);
                    return (
                      <section key={s.id} className="board-col" aria-label={statusLabel(s.id)}>
                        <h3>
                          {s.label} · {col.length}
                        </h3>
                        <div className="list">{col.map(card)}</div>
                      </section>
                    );
                  },
                )}
              </div>
            )}

            {view === 'companies' && (
              <div className="list">
                {[...companies.values()]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((c) => {
                    const mine = apps.filter((a) => a.companyId === c.id);
                    return (
                      <Link key={c.id} to={`/company/${c.id}`} className="card">
                        <div className="card-title">{c.name}</div>
                        <div className="card-meta">
                          {mine.length} application{mine.length === 1 ? '' : 's'}
                          {mine.length ? ` · ${mine.map((a) => statusLabel(a.status)).join(', ')}` : ''}
                        </div>
                      </Link>
                    );
                  })}
              </div>
            )}
          </>
        )}
        <Link to="/new" className="fab">
          ＋ New application
        </Link>
      </main>
    </>
  );
}
