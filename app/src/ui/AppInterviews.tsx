import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, logEvent } from '../db';
import type { Application, Company, Interview, InterviewOutcome } from '../core/types';
import { INTERVIEW_TYPES, fmtDate, interviewTypeLabel, nowIso, uid } from '../core/domain';
import { t, type MessageKey } from '../i18n';
import { MessagesSquare, Plus, X } from 'lucide-react';
import { Empty, Field, ICON_SMALL, Select, Sheet, TextArea, TextInput, confirmDialog, fromDateTimeInput, toDateTimeInput, useDraft } from './common';
import { EmailSheet } from './ApplicationPage';

const OUTCOME_LABEL: Record<InterviewOutcome, MessageKey> = {
  pending: 'interviews.outcomePending',
  passed: 'interviews.outcomePassed',
  rejected: 'interviews.outcomeRejected',
};
const OUTCOME_LOG: Record<InterviewOutcome, MessageKey> = {
  pending: 'interviews.loggedPending',
  passed: 'interviews.loggedPassed',
  rejected: 'interviews.loggedRejected',
};
const outcomeOptions = () => (Object.keys(OUTCOME_LABEL) as InterviewOutcome[]).map((id) => ({ id, label: t(OUTCOME_LABEL[id]) }));

const blank = (applicationId: string): Interview => ({
  id: uid(),
  applicationId,
  type: INTERVIEW_TYPES[0],
  location: '',
  interviewers: '',
  prep: [],
  questionsAsked: '',
  debrief: '',
  outcome: 'pending',
  thankYouSent: false,
  createdAt: nowIso(),
});

export function InterviewsTab({ app, company }: { app: Application; company?: Company }) {
  const interviews = useLiveQuery(() => db.interviews.where('applicationId').equals(app.id).toArray(), [app.id], [] as Interview[]);
  const [editing, setEditing] = useState<{ interview: Interview; isNew: boolean }>();
  const sorted = [...interviews].sort((a, b) => (a.at ?? a.createdAt).localeCompare(b.at ?? b.createdAt));

  return (
    <div>
      {sorted.length === 0 && (
        <Empty icon={MessagesSquare} title={t('interviews.emptyTitle')}>
          {t('interviews.emptyBody')}
        </Empty>
      )}
      <div className="list">
        {sorted.map((iv, i) => {
          const prepDone = iv.prep.filter((p) => p.done).length;
          return (
            <button key={iv.id} className="card" onClick={() => setEditing({ interview: iv, isNew: false })}>
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <span className="card-title">
                  {t('interviews.roundTitle', { number: i + 1, type: interviewTypeLabel(iv.type) })}
                </span>
                <span className={`badge ${iv.outcome === 'passed' ? 'badge-good' : iv.outcome === 'rejected' ? 'badge-bad' : ''}`}>
                  {t(OUTCOME_LABEL[iv.outcome])}
                </span>
              </div>
              <div className="card-meta">
                {[
                  iv.at ? fmtDate(iv.at, true) : t('interviews.notScheduled'),
                  iv.interviewers,
                  iv.prep.length ? t('interviews.prepProgress', { done: prepDone, total: iv.prep.length }) : '',
                  iv.debrief ? t('interviews.debriefWritten') : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </button>
          );
        })}
      </div>
      <button className="btn btn-block" style={{ marginTop: 12 }} onClick={() => setEditing({ interview: blank(app.id), isNew: true })}>
        <Plus {...ICON_SMALL} aria-hidden />
        {t('interviews.addInterview')}
      </button>
      {editing && (
        <InterviewSheet key={editing.interview.id} app={app} company={company} initial={editing.interview} isNew={editing.isNew} onClose={() => setEditing(undefined)} />
      )}
    </div>
  );
}

function InterviewSheet(props: { app: Application; company?: Company; initial: Interview; isNew: boolean; onClose: () => void }) {
  const [iv, patch] = useDraft(props.initial);
  const [prepText, setPrepText] = useState('');
  const [email, setEmail] = useState(false);

  async function save() {
    await db.interviews.put(iv);
    if (props.isNew) {
      const type = interviewTypeLabel(iv.type);
      await logEvent(iv.applicationId, 'interview', iv.at ? t('interviews.loggedAddedOn', { type, date: fmtDate(iv.at, true) }) : t('interviews.loggedAdded', { type }));
    } else if (iv.outcome !== props.initial.outcome) {
      await logEvent(iv.applicationId, 'interview', t(OUTCOME_LOG[iv.outcome], { type: interviewTypeLabel(iv.type) }));
    }
    await db.applications.update(iv.applicationId, { updatedAt: nowIso(), lastContactAt: nowIso() });
    props.onClose();
  }

  const addPrep = () => {
    if (!prepText.trim()) return;
    patch({ prep: [...iv.prep, { text: prepText.trim(), done: false }] });
    setPrepText('');
  };

  return (
    <Sheet title={props.isNew ? t('interviews.addInterview') : t('interviews.interview')} onClose={props.onClose} wide>
      <Select label={t('interviews.type')} value={iv.type} onChange={(type) => patch({ type })} options={INTERVIEW_TYPES.map((name) => ({ id: name, label: interviewTypeLabel(name) }))} />
      <div className="grid-2 stack-narrow">
        <Field label={t('interviews.dateTime')}>
          <input type="datetime-local" value={toDateTimeInput(iv.at)} onChange={(e) => patch({ at: fromDateTimeInput(e.target.value) })} />
        </Field>
        <TextInput
          label={t('interviews.duration')}
          type="number"
          value={iv.durationMin ? String(iv.durationMin) : ''}
          onChange={(v) => patch({ durationMin: Number(v) || undefined })}
        />
      </div>
      <TextInput label={t('interviews.where')} value={iv.location} onChange={(location) => patch({ location })} />
      <TextInput label={t('interviews.interviewers')} value={iv.interviewers} onChange={(interviewers) => patch({ interviewers })} placeholder={t('interviews.interviewersPlaceholder')} />

      <h3>{t('interviews.preparation')}</h3>
      {iv.prep.map((p, i) => (
        <div key={i} className="check-row">
          <input
            type="checkbox"
            checked={p.done}
            aria-label={p.text}
            onChange={() => patch({ prep: iv.prep.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })}
          />
          <span className={`grow ${p.done ? 'done' : ''}`}>{p.text}</span>
          <button className="icon-btn small" aria-label={t('interviews.remove')} onClick={() => patch({ prep: iv.prep.filter((_, j) => j !== i) })}>
            <X {...ICON_SMALL} />
          </button>
        </div>
      ))}
      <div className="row">
        <input
          className="grow"
          value={prepText}
          aria-label={t('interviews.newPrepLabel')}
          placeholder={t('interviews.prepPlaceholder')}
          onChange={(e) => setPrepText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addPrep()}
        />
        <button className="btn" onClick={addPrep}>
          {t('interviews.add')}
        </button>
      </div>

      <h3>{t('interviews.afterTitle')}</h3>
      <TextArea
        label={t('interviews.questionsLabel')}
        value={iv.questionsAsked}
        onChange={(questionsAsked) => patch({ questionsAsked })}
        hint={t('interviews.questionsHint')}
      />
      <TextArea label={t('interviews.debriefLabel')} value={iv.debrief} onChange={(debrief) => patch({ debrief })} rows={4} />
      <div className="grid-2">
        <Select
          label={t('interviews.howDidItGo')}
          value={String(iv.rating ?? '')}
          onChange={(v) => patch({ rating: Number(v) || undefined })}
          options={[{ id: '', label: t('interviews.notRated') }, ...[1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: '★'.repeat(n) }))]}
        />
        <Select label={t('interviews.outcome')} value={iv.outcome} onChange={(outcome) => patch({ outcome })} options={outcomeOptions()} />
      </div>
      <label className="check-row">
        <input type="checkbox" checked={iv.thankYouSent} onChange={(e) => patch({ thankYouSent: e.target.checked })} />
        <span>{t('interviews.thankYouSent')}</span>
      </label>
      {!props.isNew && !iv.thankYouSent && (
        <button className="btn btn-block" style={{ marginBottom: 8 }} onClick={() => setEmail(true)}>
          {t('interviews.writeThankYou')}
        </button>
      )}

      <div className="sheet-foot">
        <button className="btn btn-primary grow" onClick={save}>
          {t('interviews.save')}
        </button>
        {!props.isNew && (
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: t('interviews.deleteTitle'), message: t('interviews.deleteMessage'), confirmLabel: t('interviews.delete'), danger: true }))) return;
              await db.interviews.delete(iv.id);
              props.onClose();
            }}
          >
            {t('interviews.delete')}
          </button>
        )}
      </div>
      {email && (
        <EmailSheet
          app={props.app}
          company={props.company}
          templateId="thank-you"
          onClose={() => setEmail(false)}
          onSent={() => patch({ thankYouSent: true })}
        />
      )}
    </Sheet>
  );
}
