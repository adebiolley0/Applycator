import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, PenLine, Plus, Send, Trash2 } from 'lucide-react';
import { db, submitItem } from '../db';
import type { Application, SubmitItem, SubmitKind, SubmitStatus, VaultDocument } from '../core/types';
import { SUBMIT_KINDS, SUBMIT_STATUSES, countWords, fmtDate, isTextItem, uid } from '../core/domain';
import { Empty, ICON_SMALL, Select, Sheet, TextInput, confirmDialog } from './common';
import { t } from '../i18n';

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
  const done = items.filter((i) => i.status === 'ready' || i.status === 'submitted').length;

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
                {text && (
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
      {adding && <AddItemSheet applicationId={app.id} order={items.length} onClose={() => setAdding(false)} />}
    </div>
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
