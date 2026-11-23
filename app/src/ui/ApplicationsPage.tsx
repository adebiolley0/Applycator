import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Briefcase, Building2, CalendarClock, ChartNoAxesColumn, ChevronRight, Columns3, CornerDownRight, Flag, LayoutList, Search } from 'lucide-react';
import { db } from '../db';
import type { Application, Interview, Status, Task } from '../core/types';
import { ACTIVE_STATUSES, STATUSES, fmtDate, isClosed, statusLabel } from '../core/domain';
import { computeAttention, type AttentionItem } from '../core/reminders';
import { t, type MessageKey } from '../i18n';
import { Empty, ICON, ICON_SMALL, Monogram, SearchInput, StatusBadge, Tabs, TopBar, useCompanies, useSettings } from './common';

type Filter = 'active' | 'closed' | 'all';
type View = 'list' | 'board' | 'companies';

function whenLabel(item: AttentionItem): { text: string; cls: string } {
  if (item.inDays < 0) return { text: t('apps.overdue', { count: -item.inDays }), cls: 'overdue' };
  if (item.inDays === 0) return { text: t('apps.today'), cls: 'today' };
  if (item.inDays === 1) return { text: t('apps.tomorrow'), cls: '' };
  return { text: t('apps.inDays', { count: item.inDays }), cls: '' };
}

const SHORT_STAGE: Partial<Record<Status, MessageKey>> = { interviewing: 'apps.stageInterviews' };
/** How many agenda items show before "Show all". */
const COLLAPSED = 3;

export function ApplicationsPage() {
  const apps = useLiveQuery(() => db.applications.toArray(), [], undefined as Application[] | undefined);
  const interviews = useLiveQuery(() => db.interviews.toArray(), [], [] as Interview[]);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], [] as Task[]);
  const companies = useCompanies();
  const settings = useSettings();
  const [filter, setFilter] = useState<Filter>('active');
  const [stage, setStage] = useState<Status>();
  const [view, setView] = useState<View>('list');
  const [query, setQuery] = useState('');
  const [allAttention, setAllAttention] = useState(false);

  const attention = useMemo(
    () => computeAttention({ applications: apps ?? [], interviews, tasks, settings, now: new Date() }),
    [apps, interviews, tasks, settings],
  );

  const bar = (
    <TopBar
      title={t('apps.title')}
      home
      width="wide"
      primary={{ label: t('apps.newApplication'), short: t('apps.newShort'), to: '/new' }}
      actions={
        <>
          <Link className="icon-btn only-narrow" to="/search" aria-label={t('common.search')}>
            <Search {...ICON} />
          </Link>
          <Link className="icon-btn only-narrow" to="/insights" aria-label={t('common.insights')}>
            <ChartNoAxesColumn {...ICON} />
          </Link>
        </>
      }
    />
  );
  if (!apps) return bar;

  const name = (a: Application) => companies.get(a.companyId)?.name ?? '';
  const q = query.trim().toLowerCase();
  const shown = apps
    .filter((a) => (filter === 'all' ? true : filter === 'active' ? !isClosed(a.status) : isClosed(a.status)))
    .filter((a) => !stage || a.status === stage)
    .filter((a) => !q || `${a.title} ${name(a)} ${a.location}`.toLowerCase().includes(q))
    .sort((a, b) => a.priority - b.priority || b.updatedAt.localeCompare(a.updatedAt));
  const activeCount = apps.filter((a) => !isClosed(a.status)).length;

  const card = (a: Application, compact = false) => {
    const next = attention.find((x) => x.applicationId === a.id);
    const meta = [name(a), a.location, a.deadline && !a.appliedAt ? t('apps.deadlineOn', { date: fmtDate(a.deadline) }) : ''].filter(Boolean).join(' · ');
    return (
      <Link key={a.id} to={`/app/${a.id}`} className="card app-row">
        <Monogram name={name(a)} small={compact} />
        <div className="app-row-main">
          <div className="app-row-top">
            <span className="card-title">
              {a.title}
              {a.priority === 1 && (
                <Flag size={14} strokeWidth={2.2} aria-label={t('apps.highPriority')} style={{ marginLeft: 6, verticalAlign: '-1px', color: 'var(--bad)' }} />
              )}
            </span>
            {!compact && <StatusBadge status={a.status} />}
          </div>
          {meta && <div className="card-meta">{meta}</div>}
          {next && (
            <div className="next-step">
              <CornerDownRight {...ICON_SMALL} aria-hidden />
              {next.text}
            </div>
          )}
        </div>
      </Link>
    );
  };

  return (
    <>
      {bar}
      <main className="page wide has-dock">
        {apps.length === 0 ? (
          <Empty
            icon={Briefcase}
            title={t('apps.emptyTitle')}
            action={
              <Link className="btn btn-primary" to="/new">
                {t('apps.emptyAction')}
              </Link>
            }
          >
            {t('apps.emptyBody')}
          </Empty>
        ) : (
          <>
            <div className="pipeline" role="group" aria-label={t('apps.pipeline')}>
              {ACTIVE_STATUSES.map((s) => {
                const n = apps.filter((a) => a.status === s).length;
                return (
                  <button
                    key={s}
                    className={`pipeline-cell${n === 0 ? ' is-empty' : ''}`}
                    aria-pressed={stage === s}
                    onClick={() => {
                      setStage(stage === s ? undefined : s);
                      setFilter('active');
                    }}
                  >
                    <b>{n}</b>
                    <span>{SHORT_STAGE[s] ? t(SHORT_STAGE[s]) : statusLabel(s)}</span>
                  </button>
                );
              })}
            </div>

            <div className={`home-grid${view === 'board' ? ' is-board' : ''}`}>
              <div className="home-main">
                <div className="toolbar">
                  <SearchInput value={query} onChange={setQuery} placeholder={t('apps.filterPlaceholder')} ariaLabel={t('apps.filterLabel')} icon={<Search {...ICON_SMALL} aria-hidden />} />
                  <Tabs
                    variant="segmented"
                    ariaLabel={t('apps.view')}
                    value={view}
                    onChange={setView}
                    options={[
                      { id: 'list', label: t('apps.viewList'), icon: LayoutList },
                      { id: 'board', label: t('apps.viewBoard'), icon: Columns3 },
                      { id: 'companies', label: t('apps.viewCompanies'), icon: Building2 },
                    ]}
                  />
                </div>
                <div style={{ marginBottom: 14 }}>
                  <Tabs
                    ariaLabel={t('apps.filter')}
                    value={filter}
                    onChange={(f) => {
                      setFilter(f);
                      setStage(undefined);
                    }}
                    options={[
                      { id: 'active', label: t('apps.filterActive'), count: activeCount },
                      { id: 'closed', label: t('apps.filterClosed'), count: apps.length - activeCount },
                      { id: 'all', label: t('apps.filterAll') },
                    ]}
                  />
                </div>

                {view === 'list' && (
                  <div className="list">
                    {shown.map((a) => card(a))}
                    {shown.length === 0 && <Empty title={t('apps.noMatch')} />}
                  </div>
                )}

                {view === 'board' && (
                  <div className="board">
                    {STATUSES.filter((s) => (stage ? s.id === stage : filter === 'active' ? ACTIVE_STATUSES.includes(s.id) : filter === 'closed' ? s.closed : true)).map((s) => {
                      const col = shown.filter((a) => a.status === s.id);
                      return (
                        <section key={s.id} className="board-col" aria-label={statusLabel(s.id)}>
                          <div className="board-col-head">
                            <span className="grow">{s.label}</span>
                            <span className="nums">{col.length}</span>
                          </div>
                          <div className="list">
                            {col.map((a) => card(a, true))}
                            {col.length === 0 && <div className="board-empty">{t('apps.boardEmpty')}</div>}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}

                {view === 'companies' && (
                  <div className="group">
                    {[...companies.values()]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((c) => {
                        const mine = apps.filter((a) => a.companyId === c.id);
                        return (
                          <Link key={c.id} to={`/company/${c.id}`} className="group-row">
                            <Monogram name={c.name} />
                            <span className="grow">
                              <span className="card-title" style={{ display: 'block' }}>
                                {c.name}
                              </span>
                              <span className="card-meta" style={{ display: 'block' }}>
                                {t('apps.applicationCount', { count: mine.length })}
                                {mine.length ? ` · ${mine.map((a) => statusLabel(a.status)).join(', ')}` : ''}
                              </span>
                            </span>
                            <ChevronRight {...ICON} className="chev" aria-hidden />
                          </Link>
                        );
                      })}
                  </div>
                )}
              </div>
              {attention.length > 0 && (
                <aside className="home-rail" aria-label={t('apps.needsAttention')}>
                  <details className="attention" open>
                    <summary>
                      <span className="row">
                        <CalendarClock {...ICON} aria-hidden />
                        {t('apps.needsAttention')}
                      </span>
                      <span className="attention-count">{attention.length}</span>
                    </summary>
                    {attention.slice(0, allAttention ? 30 : COLLAPSED).map((item) => {
                      const app = apps.find((a) => a.id === item.applicationId);
                      const when = whenLabel(item);
                      return (
                        <Link key={item.key} className="attention-item" to={`/app/${item.applicationId}?tab=${item.tab}`}>
                          <span className="grow">
                            <span className={`attention-when ${when.cls}`}>{when.text}</span>
                            {item.text}
                            <span className="card-meta" style={{ display: 'block' }}>
                              {app ? `${app.title} · ${name(app)}` : ''}
                            </span>
                          </span>
                          <ChevronRight {...ICON_SMALL} aria-hidden style={{ color: 'var(--rule-strong)' }} />
                        </Link>
                      );
                    })}
                    {attention.length > COLLAPSED && (
                      <button className="attention-more" onClick={() => setAllAttention((v) => !v)}>
                        {allAttention ? t('apps.showFewer') : t('apps.showAll', { count: attention.length })}
                      </button>
                    )}
                  </details>
                </aside>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}
