import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { diffWords } from 'diff';
import { db, submitItem } from '../db';
import type { Answer, Application, Company, DraftVersion, Requirement, SubmitItem, SubmitStatus, VaultEntry } from '../core/types';
import { ENTRY_TYPES, SUBMIT_STATUSES, countWords, fmtDate, nowIso, uid } from '../core/domain';
import { fillTemplate } from '../core/templates';
import { copyText, letterAsDocx, letterAsPdf, letterAsText, letterFileName, saveOrShare, shareText, type LetterData } from '../core/export';
import { Check, Copy, CornerDownRight, Ellipsis, History, LoaderCircle, PanelRight, Save, Search } from 'lucide-react';
import { Empty, Field, ICON_SMALL, Notice, SearchInput, Sheet, Tabs, TextArea, TextInput, TopBar, confirmDialog, toast, useSettings } from './common';
import { t, type MessageKey } from '../i18n';

type ContextTab = 'requirements' | 'vault' | 'answers' | 'past' | 'posting';

const CONTEXT_TABS: { id: ContextTab; label: MessageKey }[] = [
  { id: 'requirements', label: 'workspace.tabRequirements' },
  { id: 'vault', label: 'workspace.tabVault' },
  { id: 'answers', label: 'workspace.tabAnswers' },
  { id: 'past', label: 'workspace.tabPast' },
  { id: 'posting', label: 'workspace.tabPosting' },
];

const STRENGTH: Record<string, MessageKey> = { strong: 'workspace.strengthStrong', weak: 'workspace.strengthWeak', gap: 'workspace.strengthGap' };

function counterText(value: number, limit: number | undefined, unit: 'char' | 'word') {
  if (limit) return t(unit === 'char' ? 'workspace.charCountLimit' : 'workspace.wordCountLimit', { value, count: limit });
  return t(unit === 'char' ? 'workspace.charCount' : 'workspace.wordCount', { count: value });
}

function counterClass(value: number, limit?: number) {
  if (!limit) return '';
  if (value > limit) return ' over';
  return value >= limit * 0.9 ? ' near' : '';
}

export function WorkspacePage() {
  const { id = '', itemId = '' } = useParams();
  const item = useLiveQuery(() => db.submitItems.get(itemId), [itemId]);
  const app = useLiveQuery(() => db.applications.get(id), [id]);
  const company = useLiveQuery(() => (app ? db.companies.get(app.companyId) : undefined), [app?.companyId]);
  if (!item || !app) return <TopBar title={t('workspace.title')} back />;
  return <Workspace key={item.id} item={item} app={app} company={company} />;
}

function Workspace({ item, app, company }: { item: SubmitItem; app: Application; company?: Company }) {
  const settings = useSettings();
  const versions = useLiveQuery(() => db.versions.where('itemId').equals(item.id).toArray(), [item.id], [] as DraftVersion[]);
  const [text, setText] = useState(item.content);
  const [saved, setSaved] = useState(true);
  const [sheet, setSheet] = useState<'context' | 'versions' | 'save' | 'more' | undefined>();
  const area = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | undefined>(undefined);
  const latest = useRef(text);
  latest.current = text;
  const stored = useRef(item.content);
  stored.current = item.content;

  // Autosave shortly after typing stops, and when leaving the screen.
  useEffect(() => {
    if (text === item.content) {
      setSaved(true);
      return;
    }
    setSaved(false);
    const timer = setTimeout(() => void persist(text), 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  useEffect(() => {
    // Also save at once when the app goes to the background or the page is closed.
    const flush = () => {
      if (latest.current !== stored.current) void persist(latest.current);
    };
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);

  async function persist(content: string) {
    const patch: Partial<SubmitItem> = { content };
    if (item.status === 'todo' && content.trim()) patch.status = 'draft';
    await db.submitItems.update(item.id, patch);
    await db.applications.update(app.id, { updatedAt: nowIso() });
    setSaved(true);
  }

  function insert(snippet: string) {
    const at = caret.current ?? text.length;
    const before = text.slice(0, at);
    const pad = before && !before.endsWith('\n') ? '\n\n' : '';
    setText(before + pad + snippet + text.slice(at));
    caret.current = at + pad.length + snippet.length;
    setSheet(undefined);
    toast(t('workspace.inserted'));
  }

  const chars = text.length;
  const words = countWords(text);
  const placeholders = { company: company?.name ?? '', role: app.title, my_name: settings.profile.name };
  const letter: LetterData = { profile: settings.profile, company: company?.name ?? '', role: app.title, body: text, date: new Date() };
  const context = <ContextPanel item={item} app={app} placeholders={placeholders} onInsert={insert} />;

  return (
    <div className="ws">
      <TopBar
        title={item.label}
        sub={`${app.title}${company ? ` · ${company.name}` : ''}`}
        back={`/app/${app.id}?tab=submit`}
        width="full"
        actions={
          <span className="save-state" role="status">
            {saved ? <Check {...ICON_SMALL} aria-hidden /> : <LoaderCircle {...ICON_SMALL} className="spin" aria-hidden />}
            {saved ? t('workspace.saved') : t('workspace.saving')}
          </span>
        }
      />
      <div className="ws-main">
        <main className="ws-editor">
          {item.kind === 'question' && (
            <div className="ws-question">
              {item.label}
              {item.prompt && <div className="ws-question-prompt">{item.prompt}</div>}
            </div>
          )}
          {item.status === 'submitted' && (
            <Notice tone="info">{t('workspace.submittedNotice', { date: fmtDate(item.submittedAt) })}</Notice>
          )}
          <textarea
            ref={area}
            className="ws-text"
            aria-label={t('workspace.textLabel')}
            value={text}
            placeholder={item.kind === 'cover_letter' ? t('workspace.coverLetterPlaceholder') : t('workspace.answerPlaceholder')}
            onChange={(e) => setText(e.target.value)}
            onSelect={(e) => (caret.current = e.currentTarget.selectionStart)}
            onBlur={(e) => (caret.current = e.currentTarget.selectionStart)}
          />
        </main>
        <aside className="ws-side" aria-label={t('workspace.context')}>
          {context}
        </aside>
      </div>
      <section className="ws-bar" aria-label={t('workspace.writingTools')}>
        <span className={`counter${counterClass(chars, item.charLimit)}`} aria-label={t('workspace.charactersLabel')}>
          {counterText(chars, item.charLimit, 'char')}
        </span>
        <span className={`counter${counterClass(words, item.wordLimit)}`} aria-label={t('workspace.wordsLabel')}>
          {counterText(words, item.wordLimit, 'word')}
        </span>
        <span className="spacer" />
        <button className="btn btn-small ws-context-btn" onClick={() => setSheet('context')}>
          <PanelRight {...ICON_SMALL} aria-hidden />
          {t('workspace.context')}
        </button>
        <button className="btn btn-small" onClick={() => setSheet('save')} disabled={!text.trim()}>
          <Save {...ICON_SMALL} aria-hidden />
          {t('workspace.saveVersion')}
        </button>
        <button className="btn btn-small" onClick={() => setSheet('versions')}>
          <History {...ICON_SMALL} aria-hidden />
          {versions.length ? t('workspace.versionsCount', { count: versions.length }) : t('workspace.versions')}
        </button>
        <button
          className="btn btn-small"
          disabled={!text}
          onClick={async () => {
            await copyText(text);
            toast(t('workspace.copiedToClipboard'));
          }}
        >
          <Copy {...ICON_SMALL} aria-hidden />
          {t('workspace.copy')}
        </button>
        <button className="btn btn-small" onClick={() => setSheet('more')}>
          <Ellipsis {...ICON_SMALL} aria-hidden />
          {t('workspace.more')}
        </button>
      </section>

      {sheet === 'context' && (
        <Sheet title={t('workspace.context')} onClose={() => setSheet(undefined)}>
          {context}
        </Sheet>
      )}
      {sheet === 'save' && <SaveVersionSheet item={item} text={text} count={versions.length} onClose={() => setSheet(undefined)} />}
      {sheet === 'versions' && (
        <VersionsSheet
          versions={versions}
          current={text}
          onRestore={(content) => {
            setText(content);
            setSheet(undefined);
            toast(t('workspace.versionRestored'));
          }}
          onClose={() => setSheet(undefined)}
        />
      )}
      {sheet === 'more' && (
        <MoreSheet item={item} text={text} letter={letter} persist={() => persist(text)} onClose={() => setSheet(undefined)} />
      )}
    </div>
  );
}

function SaveVersionSheet(props: { item: SubmitItem; text: string; count: number; onClose: () => void }) {
  const [name, setName] = useState(`v${props.count + 1}`);
  const [note, setNote] = useState('');
  return (
    <Sheet title={t('workspace.saveVersionTitle')} onClose={props.onClose}>
      <TextInput label={t('workspace.versionName')} value={name} onChange={setName} placeholder={t('workspace.versionNamePlaceholder')} autoFocus />
      <TextArea label={t('workspace.versionNote')} value={note} onChange={setNote} placeholder={t('workspace.versionNotePlaceholder')} rows={2} />
      <button
        className="btn btn-primary btn-block"
        onClick={async () => {
          await db.versions.add({
            id: uid(),
            itemId: props.item.id,
            applicationId: props.item.applicationId,
            name: name.trim() || `v${props.count + 1}`,
            content: props.text,
            note: note.trim(),
            locked: false,
            createdAt: nowIso(),
          });
          toast(t('workspace.versionSaved'));
          props.onClose();
        }}
      >
        {t('workspace.saveVersion')}
      </button>
    </Sheet>
  );
}

function VersionsSheet(props: { versions: DraftVersion[]; current: string; onRestore: (content: string) => void; onClose: () => void }) {
  const sorted = [...props.versions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [from, setFrom] = useState(sorted[0]?.id ?? '');
  const [to, setTo] = useState('current');
  const [comparing, setComparing] = useState(false);
  const contentOf = (id: string) => (id === 'current' ? props.current : sorted.find((v) => v.id === id)?.content ?? '');
  const parts = useMemo(() => (comparing ? diffWords(contentOf(from), contentOf(to)) : []), [comparing, from, to, props.current, props.versions]);
  const options = [{ id: 'current', label: t('workspace.currentDraft') }, ...sorted.map((v) => ({ id: v.id, label: `${v.name} (${fmtDate(v.createdAt)})` }))];

  return (
    <Sheet title={t('workspace.versions')} onClose={props.onClose} wide>
      {sorted.length === 0 && <Empty title={t('workspace.noVersionsTitle')}>{t('workspace.noVersionsBody')}</Empty>}
      {sorted.length > 0 && (
        <>
          <div className="grid-2">
            <Field label={t('workspace.compare')}>
              <select value={from} onChange={(e) => setFrom(e.target.value)}>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('workspace.compareWith')}>
              <select value={to} onChange={(e) => setTo(e.target.value)}>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <button className="btn btn-block" onClick={() => setComparing((v) => !v)}>
            {comparing ? t('workspace.hideComparison') : t('workspace.showDifferences')}
          </button>
          {comparing && (
            <div className="diff" style={{ marginTop: 10 }} aria-label={t('workspace.differences')}>
              {parts.length === 1 && !parts[0].added && !parts[0].removed && <p className="muted small">{t('workspace.identical')}</p>}
              {parts.map((p, i) => (p.added ? <ins key={i}>{p.value}</ins> : p.removed ? <del key={i}>{p.value}</del> : <span key={i}>{p.value}</span>))}
            </div>
          )}
          <h3>{t('workspace.savedVersions')}</h3>
          <div className="list">
            {sorted.map((v) => (
              <div key={v.id} className="card">
                <div className="spread">
                  <span className="card-title">{v.name}</span>
                  {v.locked && <span className="badge badge-good">{t('workspace.sentCopy')}</span>}
                </div>
                <div className="card-meta">
                  {t('workspace.versionMeta', { date: fmtDate(v.createdAt, true), characters: t('workspace.characters', { count: v.content.length }), words: t('workspace.words', { count: countWords(v.content) }) })}
                </div>
                {v.note && <p className="small pre" style={{ marginTop: 6 }}>{v.note}</p>}
                <div className="row-wrap" style={{ marginTop: 8 }}>
                  <button
                    className="btn btn-small"
                    onClick={async () => {
                      if (await confirmDialog({ title: t('workspace.restoreTitle', { name: v.name }), message: t('workspace.restoreMessage'), confirmLabel: t('workspace.restore') })) props.onRestore(v.content);
                    }}
                  >
                    {t('workspace.restore')}
                  </button>
                  <button
                    className="btn btn-small"
                    onClick={async () => {
                      await copyText(v.content);
                      toast(t('workspace.copied'));
                    }}
                  >
                    {t('workspace.copy')}
                  </button>
                  {!v.locked && (
                    <button
                      className="btn btn-small btn-quiet"
                      onClick={async () => {
                        if (await confirmDialog({ title: t('workspace.deleteVersionTitle', { name: v.name }), confirmLabel: t('workspace.delete'), danger: true })) await db.versions.delete(v.id);
                      }}
                    >
                      {t('workspace.delete')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}

function MoreSheet(props: { item: SubmitItem; text: string; letter: LetterData; persist: () => Promise<void>; onClose: () => void }) {
  const { item, text, letter } = props;
  const [charLimit, setCharLimit] = useState(item.charLimit ? String(item.charLimit) : '');
  const [wordLimit, setWordLimit] = useState(item.wordLimit ? String(item.wordLimit) : '');

  async function setStatus(status: SubmitStatus) {
    await props.persist();
    if (status === 'submitted') {
      await submitItem({ ...item, content: text });
      toast(t('workspace.submittedToast'));
    } else {
      await db.submitItems.update(item.id, { status, submittedAt: undefined });
    }
  }

  async function exportAs(kind: 'pdf' | 'docx' | 'txt') {
    try {
      const blob =
        kind === 'pdf'
          ? await letterAsPdf(letter)
          : kind === 'docx'
            ? await letterAsDocx(letter)
            : new Blob([letterAsText(letter)], { type: 'text/plain' });
      await saveOrShare(letterFileName(letter, kind), blob);
    } catch (e) {
      toast(t('workspace.exportFailed', { error: e instanceof Error ? e.message : String(e) }));
    }
  }

  return (
    <Sheet title={t('workspace.more')} onClose={props.onClose}>
      <Field label={t('workspace.status')}>
        <select value={item.status} onChange={(e) => setStatus(e.target.value as SubmitStatus)}>
          {SUBMIT_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid-2">
        <TextInput label={t('workspace.charLimit')} type="number" value={charLimit} onChange={(v) => { setCharLimit(v); void db.submitItems.update(item.id, { charLimit: Number(v) || undefined }); }} placeholder={t('workspace.noLimit')} />
        <TextInput label={t('workspace.wordLimit')} type="number" value={wordLimit} onChange={(v) => { setWordLimit(v); void db.submitItems.update(item.id, { wordLimit: Number(v) || undefined }); }} placeholder={t('workspace.noLimit')} />
      </div>
      <h3>{t('workspace.reuse')}</h3>
      <button
        className="btn btn-block"
        disabled={!text.trim()}
        onClick={async () => {
          const now = nowIso();
          await db.answers.add({ id: uid(), question: item.label, content: text, tags: [], createdAt: now, updatedAt: now });
          toast(t('workspace.savedToAnswerBank'));
        }}
      >
        {t('workspace.saveToAnswerBank')}
      </button>
      <h3>{t('workspace.getTextOut')}</h3>
      <div className="row-wrap">
        <button
          className="btn"
          disabled={!text.trim()}
          onClick={async () => {
            if (!(await shareText(item.label, text))) {
              await copyText(text);
              toast(t('workspace.shareFallback'));
            }
          }}
        >
          {t('workspace.shareText')}
        </button>
        {item.kind === 'cover_letter' && (
          <>
            <button className="btn" disabled={!text.trim()} onClick={() => exportAs('pdf')}>
              {t('workspace.exportPdf')}
            </button>
            <button className="btn" disabled={!text.trim()} onClick={() => exportAs('docx')}>
              {t('workspace.exportWord')}
            </button>
            <button className="btn" disabled={!text.trim()} onClick={() => exportAs('txt')}>
              {t('workspace.exportText')}
            </button>
          </>
        )}
      </div>
      {item.kind === 'cover_letter' && !letter.profile.name && (
        <p className="muted small" style={{ marginTop: 8 }}>
          {t('workspace.letterProfileHint')}
        </p>
      )}
    </Sheet>
  );
}

function ContextPanel(props: { item: SubmitItem; app: Application; placeholders: Record<string, string>; onInsert: (text: string) => void }) {
  const { item, app } = props;
  const [tab, setTab] = useState<ContextTab>('requirements');
  const [q, setQ] = useState('');
  const reqs = useLiveQuery(() => db.requirements.where('applicationId').equals(app.id).sortBy('order'), [app.id], [] as Requirement[]);
  const entries = useLiveQuery(() => db.entries.toArray(), [], [] as VaultEntry[]);
  const answers = useLiveQuery(() => db.answers.toArray(), [], [] as Answer[]);
  const past = useLiveQuery(
    async () => {
      const all = await db.submitItems.toArray();
      const apps = new Map((await db.applications.toArray()).map((a) => [a.id, a.title]));
      return all
        .filter((i) => i.id !== item.id && i.content.trim() && (i.kind === 'question' || i.kind === 'cover_letter'))
        .map((i) => ({ ...i, appTitle: apps.get(i.applicationId) ?? '' }));
    },
    [item.id],
    [] as (SubmitItem & { appTitle: string })[],
  );
  const entryById = new Map(entries.map((e) => [e.id, e]));
  const needle = q.trim().toLowerCase();
  const has = (s: string) => !needle || s.toLowerCase().includes(needle);
  const similar = (label: string) => {
    const words = new Set(item.label.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
    return label.toLowerCase().split(/\W+/).filter((w) => words.has(w)).length;
  };
  const entryText = (e: VaultEntry) => [e.title, e.body, ...Object.values(e.fields)].filter(Boolean).join('\n');

  return (
    <div>
      <Tabs
        ariaLabel={t('workspace.context')}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setQ('');
        }}
        options={CONTEXT_TABS.map((o) => ({ id: o.id, label: t(o.label) }))}
      />
      <div style={{ height: 14 }} />
      {tab !== 'requirements' && tab !== 'posting' && (
        <div style={{ marginBottom: 10 }}>
          <SearchInput value={q} onChange={setQ} placeholder={t('workspace.search')} ariaLabel={t('workspace.searchContext')} icon={<Search {...ICON_SMALL} aria-hidden />} />
        </div>
      )}

      {tab === 'requirements' && (
        <div className="list">
          {reqs.filter((r) => r.kind === 'must' || r.kind === 'nice').length === 0 && <Empty title={t('workspace.noRequirements')} />}
          {reqs
            .filter((r) => r.kind === 'must' || r.kind === 'nice')
            .map((r) => (
              <div key={r.id} className="card">
                <div className="small">{r.text}</div>
                <div className="row-wrap" style={{ marginTop: 4 }}>
                  <span className="badge">{r.kind === 'must' ? t('workspace.must') : t('workspace.nice')}</span>
                  {r.strength && <span className={`badge badge-${r.strength === 'strong' ? 'good' : r.strength === 'weak' ? 'warn' : 'bad'}`}>{STRENGTH[r.strength] ? t(STRENGTH[r.strength]) : r.strength}</span>}
                </div>
                {r.entryIds.map((id) => {
                  const e = entryById.get(id);
                  return e ? (
                    <div key={id} className="spread small" style={{ marginTop: 8 }}>
                      <span className="row" style={{ gap: 6 }}>
                        <CornerDownRight {...ICON_SMALL} aria-hidden style={{ color: 'var(--ink-3)' }} />
                        {e.title}
                      </span>
                      <button className="btn btn-small" onClick={() => props.onInsert(entryText(e))}>
                        {t('workspace.insert')}
                      </button>
                    </div>
                  ) : null;
                })}
              </div>
            ))}
        </div>
      )}

      {tab === 'vault' && (
        <div className="list">
          {entries.length === 0 && <Empty title={t('workspace.vaultEmpty')} />}
          {entries
            .filter((e) => has(`${e.title} ${e.body} ${e.tags.join(' ')} ${Object.values(e.fields).join(' ')}`))
            .map((e) => (
              <div key={e.id} className="card">
                <div className="card-title">{e.title}</div>
                <div className="card-meta">{ENTRY_TYPES[e.type].label}</div>
                {e.body && <p className="small pre" style={{ marginTop: 4 }}>{e.body.slice(0, 240)}{e.body.length > 240 ? '…' : ''}</p>}
                <button className="btn btn-small" onClick={() => props.onInsert(entryText(e))}>
                  {t('workspace.insert')}
                </button>
              </div>
            ))}
        </div>
      )}

      {tab === 'answers' && (
        <div className="list">
          {answers.length === 0 && <Empty title={t('workspace.answerBankEmptyTitle')}>{t('workspace.answerBankEmptyBody')}</Empty>}
          {answers
            .filter((a) => has(`${a.question} ${a.content}`))
            .sort((a, b) => similar(b.question) - similar(a.question))
            .map((a) => (
              <div key={a.id} className="card">
                <div className="card-title">{a.question}</div>
                <p className="small pre" style={{ marginTop: 4 }}>{a.content.slice(0, 240)}{a.content.length > 240 ? '…' : ''}</p>
                <button className="btn btn-small" onClick={() => props.onInsert(fillTemplate(a.content, props.placeholders))}>
                  {t('workspace.insert')}
                </button>
              </div>
            ))}
        </div>
      )}

      {tab === 'past' && (
        <div className="list">
          {past.length === 0 && <Empty title={t('workspace.noPastTitle')}>{t('workspace.noPastBody')}</Empty>}
          {past
            .filter((p) => has(`${p.label} ${p.content} ${p.appTitle}`))
            .sort((a, b) => similar(b.label) - similar(a.label))
            .map((p) => (
              <div key={p.id} className="card">
                <div className="card-title">{p.label}</div>
                <div className="card-meta">{p.appTitle}</div>
                <p className="small pre" style={{ marginTop: 4 }}>{p.content.slice(0, 240)}{p.content.length > 240 ? '…' : ''}</p>
                <button className="btn btn-small" onClick={() => props.onInsert(p.content)}>
                  {t('workspace.insert')}
                </button>
              </div>
            ))}
        </div>
      )}

      {tab === 'posting' && (app.posting ? <div className="doc-text">{app.posting.text}</div> : <Empty title={t('workspace.noPosting')} />)}
    </div>
  );
}
