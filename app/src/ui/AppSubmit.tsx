import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Copy, Download, ExternalLink, FileText, PenLine, Plus, Send, Trash2 } from 'lucide-react';
import { db, setStatus as setAppStatus, submitItem } from '../db';
import type { Application, SubmitItem, SubmitKind, SubmitStatus, VaultDocument } from '../core/types';
import { SUBMIT_KINDS, SUBMIT_STATUSES, countWords, fmtDate, isTextItem, statusLabel, uid } from '../core/domain';
import { Empty, ICON_SMALL, Select, Sheet, TextInput, confirmDialog, toast, useSettings } from './common';
import { detectAts, fetchPosting, type FormQuestion } from '../core/ats';
import { formFields } from '../actions';
import { formatList, t } from '../i18n';
import { canPrefill, openForm, stillToDo } from '../apply';
import { copyText, saveOrShare } from '../core/export';

const STATUS_CLASS: Record<SubmitStatus, string> = {
  todo: '',
  draft: 'badge-warn',
  ready: 'badge-accent',
  submitted: 'badge-good',
};

export function SubmitTab({ app }: { app: Application }) {
  const items = useLiveQuery(() => db.submitItems.where('applicationId').equals(app.id).sortBy('order'), [app.id], [] as SubmitItem[]);
  const docs = useLiveQuery(() => db.documents.toArray(), [], [] as VaultDocument[]);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  // Greenhouse and Ashby publish their application forms: their questions can be fetched again later.
  const ats = app.jobUrl ? detectAts(app.jobUrl) : undefined;
  const canImport = Boolean(ats?.jobId && (ats.ats === 'ashby' || ats.ats === 'greenhouse'));

  async function importQuestions() {
    setImporting(true);
    try {
      const posting = await fetchPosting(app.jobUrl);
      // An item already here gets the form's details (where it goes, its choices); the rest is added.
      const fresh: FormQuestion[] = [];
      for (const q of posting.questions) {
        const same = items.find((i) => i.label.trim().toLowerCase() === q.label.trim().toLowerCase() || ((q.kind === 'cv' || q.kind === 'cover_letter') && i.kind === q.kind));
        if (same) await db.submitItems.update(same.id, formFields(q));
        else fresh.push(q);
      }
      await db.submitItems.bulkAdd(
        fresh.map((q, n) => ({
          id: uid(),
          applicationId: app.id,
          kind: q.kind,
          label: q.label,
          required: q.required,
          ...formFields(q),
          status: 'todo' as const,
          content: '',
          order: items.length + n,
        })),
      );
      toast(fresh.length ? t('submit.questionsAdded', { count: fresh.length }) : t('submit.questionsNone'));
    } catch {
      toast(t('submit.questionsFailed', { addItem: t('submit.addItem') }));
    } finally {
      setImporting(false);
    }
  }
  const done = items.filter((i) => i.status === 'ready' || i.status === 'submitted').length;
  const settings = useSettings();
  const company = useLiveQuery(() => db.companies.get(app.companyId), [app.companyId]);
  const [panel, setPanel] = useState(false);
  const missing = stillToDo(items);
  const prefill = Boolean(app.jobUrl) && canPrefill(app.jobUrl);
  const noProfile = !settings.profile.name.trim() && !settings.profile.email.trim();

  async function setAnswer(item: SubmitItem, answer: string[]) {
    const status = answer.length ? (item.status === 'todo' ? 'ready' : item.status) : item.status === 'ready' ? 'todo' : item.status;
    await db.submitItems.update(item.id, { answer, status });
  }

  async function askIfSent() {
    if (app.status !== 'saved' && app.status !== 'preparing') return;
    const applied = statusLabel('applied');
    const yes = await confirmDialog({
      title: t('submit.didYouSendTitle'),
      message: t('submit.didYouSendMessage', { status: applied }),
      confirmLabel: t('submit.yesSent', { status: applied }),
      cancelLabel: t('submit.notYet'),
    });
    if (yes) await markApplied();
  }

  async function markApplied() {
    await setAppStatus(app, 'applied');
    setPanel(false);
    toast(t('submit.markedApplied', { status: statusLabel('applied') }));
  }

  async function apply() {
    // The phone apps fill the form in; elsewhere the form opens next to a panel to copy from.
    const how = await openForm(app, items, settings.profile, company?.name ?? '');
    if (how === 'filled') await askIfSent();
    else setPanel(true);
  }

  async function setStatus(item: SubmitItem, status: SubmitStatus) {
    if (status === 'submitted') await submitItem(item);
    else await db.submitItems.update(item.id, { status, submittedAt: undefined });
  }

  return (
    <div>
      {items.length > 0 && (
        <>
          <div className="bar" style={{ marginBottom: 8 }} aria-hidden>
            <span style={{ width: `${(done / items.length) * 100}%` }} />
          </div>
          <p className="small muted">
            {t('submit.progress', { done, total: items.length })}
          </p>
        </>
      )}
      {items.length === 0 && (
        <Empty icon={Send} title={t('submit.emptyTitle')}>
          {t('submit.emptyBody')}
        </Empty>
      )}
      <div className="list">
        {items.map((item) => {
          const text = isTextItem(item.kind);
          const kind = SUBMIT_KINDS.find((k) => k.id === item.kind)?.label;
          return (
            <div key={item.id} className="card">
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <span className="card-title">{item.label}</span>
                <span className={`badge ${STATUS_CLASS[item.status]}`}>{SUBMIT_STATUSES.find((s) => s.id === item.status)?.label}</span>
              </div>
              <div className="card-meta">
                {[
                  kind,
                  item.required ? t('submit.required') : t('submit.optional'),
                  text && item.content ? `${t('submit.characters', { count: item.content.length })}, ${t('submit.words', { count: countWords(item.content) })}` : '',
                  item.charLimit ? t('submit.charLimit', { count: item.charLimit }) : '',
                  item.wordLimit ? t('submit.wordLimit', { count: item.wordLimit }) : '',
                  item.submittedAt ? t('submit.sentOn', { date: fmtDate(item.submittedAt) }) : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {item.prompt && <p className="item-prompt">{item.prompt}</p>}
              {item.options?.length ? <Choices item={item} onChange={(answer) => void setAnswer(item, answer)} /> : null}
              {!text && (item.kind === 'cv' || item.kind === 'file') && (
                <select
                  style={{ marginTop: 10 }}
                  aria-label={t('submit.documentFor', { item: item.label })}
                  value={item.documentId ?? ''}
                  onChange={(e) =>
                    db.submitItems.update(item.id, {
                      documentId: e.target.value || undefined,
                      status: e.target.value && item.status === 'todo' ? 'ready' : item.status,
                    })
                  }
                >
                  <option value="">{docs.length ? t('submit.chooseDocument') : t('submit.noDocuments')}</option>
                  {docs
                    .filter((d) => item.kind !== 'cv' || d.kind === 'cv')
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({fmtDate(d.createdAt)})
                      </option>
                    ))}
                </select>
              )}
              <div className="row-wrap" style={{ marginTop: 10 }}>
                {text && !item.options?.length && (
                  <Link className="btn btn-primary btn-small" to={`/app/${app.id}/write/${item.id}`}>
                    {item.content ? <FileText {...ICON_SMALL} aria-hidden /> : <PenLine {...ICON_SMALL} aria-hidden />}
                    {item.content ? t('submit.openDraft') : t('submit.startWriting')}
                  </Link>
                )}
                <select
                  className="select-compact"
                  aria-label={t('submit.statusOf', { item: item.label })}
                  value={item.status}
                  onChange={(e) => setStatus(item, e.target.value as SubmitStatus)}
                >
                  {SUBMIT_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button
                  className="icon-btn small"
                  style={{ marginLeft: 'auto' }}
                  aria-label={t('submit.deleteLabel', { item: item.label })}
                  onClick={async () => {
                    if (!(await confirmDialog({ title: t('submit.deleteTitle', { item: item.label }), message: t('submit.deleteMessage'), confirmLabel: t('submit.delete'), danger: true }))) return;
                    await db.versions.where('itemId').equals(item.id).delete();
                    await db.submitItems.delete(item.id);
                  }}
                >
                  <Trash2 {...ICON_SMALL} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <button className="btn btn-block" style={{ marginTop: 12 }} onClick={() => setAdding(true)}>
        <Plus {...ICON_SMALL} aria-hidden />
        {t('submit.addItem')}
      </button>
      {canImport && (
        <button className="btn btn-quiet btn-block" style={{ marginTop: 6 }} onClick={() => void importQuestions()} disabled={importing}>
          <Download {...ICON_SMALL} aria-hidden />
          {importing ? t('submit.gettingQuestions') : t('submit.getQuestions')}
        </button>
      )}
      {items.length > 0 && (
        <div className="apply-box">
          <button className="btn btn-primary btn-block" disabled={!app.jobUrl || missing.length > 0} onClick={() => void apply()}>
            <ExternalLink {...ICON_SMALL} aria-hidden />
            {t('submit.applyButton')}
          </button>
          <p className="small muted">
            {!app.jobUrl
              ? t('submit.applyNoLink', { tab: t('application.tabOverview') })
              : missing.length
                ? t('submit.applyNotReady', { items: formatList(missing.map((i) => i.label)) })
                : prefill
                  ? t('submit.applyPrefillHint')
                  : t('submit.applyCopyHint')}
          </p>
          {app.jobUrl && noProfile && <p className="small muted">{t('submit.profileMissing', { section: t('settings.aboutYou') })}</p>}
        </div>
      )}
      {panel && (
        <AnswersSheet
          items={items}
          docs={docs}
          profile={settings.profile}
          onReopen={() => void openForm(app, items, settings.profile, company?.name ?? '')}
          onSent={() => void markApplied()}
          onClose={() => setPanel(false)}
        />
      )}
      {adding && <AddItemSheet applicationId={app.id} order={items.length} onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Choices from the form: one answer (looks like radio buttons) or several (toggles). */
function Choices({ item, onChange }: { item: SubmitItem; onChange: (answer: string[]) => void }) {
  const chosen = item.answer ?? [];
  const many = item.input === 'multi';
  return (
    <div className="choice-list" role="group" aria-label={t('submit.choiceFor', { item: item.label })}>
      {item.options!.map((option) => {
        const on = chosen.includes(option);
        return (
          <button
            key={option}
            type="button"
            className="choice"
            aria-pressed={on}
            onClick={() => onChange(many ? (on ? chosen.filter((c) => c !== option) : [...chosen, option]) : on ? [] : [option])}
          >
            {on && <Check {...ICON_SMALL} aria-hidden />}
            {option}
          </button>
        );
      })}
    </div>
  );
}

/** Everything to put into the form, to copy across when the app cannot fill it in. */
function AnswersSheet(props: {
  items: SubmitItem[];
  docs: VaultDocument[];
  profile: { name: string; email: string; phone: string };
  onReopen: () => void;
  onSent: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState('');
  const copy = async (key: string, value: string) => {
    await copyText(value);
    setCopied(key);
  };
  const rows: { key: string; label: string; value: string }[] = [
    { key: 'name', label: t('submit.fieldName'), value: props.profile.name },
    { key: 'email', label: t('submit.fieldEmail'), value: props.profile.email },
    { key: 'phone', label: t('submit.fieldPhone'), value: props.profile.phone },
  ].filter((r) => r.value.trim());
  for (const item of props.items) {
    if (item.options?.length) {
      if (item.answer?.length) rows.push({ key: item.id, label: item.label, value: item.answer.join(', ') });
    } else if (isTextItem(item.kind) && item.content.trim()) rows.push({ key: item.id, label: item.label, value: item.content.trim() });
  }
  const files = props.items
    .map((item) => ({ item, doc: props.docs.find((d) => d.id === item.documentId) }))
    .filter((f): f is { item: SubmitItem; doc: VaultDocument } => Boolean(f.doc?.blob));

  return (
    <Sheet title={t('submit.panelTitle')} onClose={props.onClose}>
      <p className="small muted">{t('submit.panelIntro')}</p>
      <div className="list">
        {rows.map((r) => (
          <div key={r.key} className="answer-row">
            <div className="answer-text">
              <span className="small muted">{r.label}</span>
              <span className="answer-value">{r.value}</span>
            </div>
            <button className="btn btn-small" onClick={() => void copy(r.key, r.value)} aria-label={`${t('submit.copy')}: ${r.label}`}>
              {copied === r.key ? <Check {...ICON_SMALL} aria-hidden /> : <Copy {...ICON_SMALL} aria-hidden />}
              {copied === r.key ? t('submit.copied') : t('submit.copy')}
            </button>
          </div>
        ))}
        {files.map(({ item, doc }) => (
          <div key={item.id} className="answer-row">
            <div className="answer-text">
              <span className="small muted">{item.label}</span>
              <span className="answer-value">{doc.name}</span>
            </div>
            <button className="btn btn-small" onClick={() => void saveOrShare(/\.\w{2,4}$/.test(doc.name) ? doc.name : `${doc.name}.pdf`, doc.blob!)}>
              <Download {...ICON_SMALL} aria-hidden />
              {t('submit.saveFile')}
            </button>
          </div>
        ))}
      </div>
      <div className="row-wrap" style={{ marginTop: 12 }}>
        <button className="btn" onClick={props.onReopen}>
          <ExternalLink {...ICON_SMALL} aria-hidden />
          {t('submit.openFormAgain')}
        </button>
        <button className="btn btn-primary" onClick={props.onSent}>
          <Send {...ICON_SMALL} aria-hidden />
          {t('submit.sentIt')}
        </button>
      </div>
    </Sheet>
  );
}

function AddItemSheet(props: { applicationId: string; order: number; onClose: () => void }) {
  const [kind, setKind] = useState<SubmitKind>('question');
  const [label, setLabel] = useState('');
  const [charLimit, setCharLimit] = useState('');
  const [wordLimit, setWordLimit] = useState('');
  const [required, setRequired] = useState(true);
  const fallback = SUBMIT_KINDS.find((k) => k.id === kind)!.label;

  async function add() {
    await db.submitItems.add({
      id: uid(),
      applicationId: props.applicationId,
      kind,
      label: label.trim() || fallback,
      required,
      charLimit: Number(charLimit) || undefined,
      wordLimit: Number(wordLimit) || undefined,
      status: 'todo',
      content: '',
      order: props.order,
    });
    props.onClose();
  }

  return (
    <Sheet title={t('submit.addTitle')} onClose={props.onClose}>
      <Select label={t('submit.type')} value={kind} onChange={setKind} options={SUBMIT_KINDS} />
      <TextInput
        label={kind === 'question' ? t('submit.questionLabel') : t('submit.label')}
        value={label}
        onChange={setLabel}
        placeholder={kind === 'question' ? t('submit.questionPlaceholder') : fallback}
        autoFocus
      />
      {isTextItem(kind) && (
        <div className="grid-2">
          <TextInput label={t('submit.charLimitLabel')} type="number" value={charLimit} onChange={setCharLimit} placeholder={t('submit.none')} />
          <TextInput label={t('submit.wordLimitLabel')} type="number" value={wordLimit} onChange={setWordLimit} placeholder={t('submit.none')} />
        </div>
      )}
      <label className="check-row">
        <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
        <span>{t('submit.required')}</span>
      </label>
      <button className="btn btn-primary btn-block" onClick={add}>
        {t('submit.add')}
      </button>
    </Sheet>
  );
}
