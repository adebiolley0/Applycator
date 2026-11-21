import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, logEvent } from '../db';
import type { Application, Company, Interview, InterviewOutcome } from '../core/types';
import { INTERVIEW_TYPES, fmtDate, nowIso, uid } from '../core/domain';
import { MessagesSquare, Plus, X } from 'lucide-react';
import { Empty, Field, ICON_SMALL, Select, Sheet, TextArea, TextInput, confirmDialog, fromDateTimeInput, toDateTimeInput, useDraft } from './common';
import { EmailSheet } from './ApplicationPage';

const OUTCOMES: { id: InterviewOutcome; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'passed', label: 'Passed' },
  { id: 'rejected', label: 'Rejected' },
];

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
        <Empty icon={MessagesSquare} title="No interviews yet">
          Add each round here: schedule, preparation, the questions you were asked, and your debrief.
        </Empty>
      )}
      <div className="list">
        {sorted.map((iv, i) => {
          const prepDone = iv.prep.filter((p) => p.done).length;
          return (
            <button key={iv.id} className="card" onClick={() => setEditing({ interview: iv, isNew: false })}>
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <span className="card-title">
                  Round {i + 1}: {iv.type}
                </span>
                <span className={`badge ${iv.outcome === 'passed' ? 'badge-good' : iv.outcome === 'rejected' ? 'badge-bad' : ''}`}>
                  {OUTCOMES.find((o) => o.id === iv.outcome)?.label}
                </span>
              </div>
              <div className="card-meta">
                {[
                  iv.at ? fmtDate(iv.at, true) : 'Not scheduled',
                  iv.interviewers,
                  iv.prep.length ? `prep ${prepDone}/${iv.prep.length}` : '',
                  iv.debrief ? 'debrief written' : '',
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
        Add interview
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
      await logEvent(iv.applicationId, 'interview', `Interview added: ${iv.type}${iv.at ? ` on ${fmtDate(iv.at, true)}` : ''}`);
    } else if (iv.outcome !== props.initial.outcome) {
      await logEvent(iv.applicationId, 'interview', `Interview ${iv.type}: ${iv.outcome}`);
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
    <Sheet title={props.isNew ? 'Add interview' : 'Interview'} onClose={props.onClose} wide>
      <Select label="Type" value={iv.type} onChange={(type) => patch({ type })} options={INTERVIEW_TYPES.map((t) => ({ id: t, label: t }))} />
      <div className="grid-2 stack-narrow">
        <Field label="Date and time">
          <input type="datetime-local" value={toDateTimeInput(iv.at)} onChange={(e) => patch({ at: fromDateTimeInput(e.target.value) })} />
        </Field>
        <TextInput
          label="Duration (minutes)"
          type="number"
          value={iv.durationMin ? String(iv.durationMin) : ''}
          onChange={(v) => patch({ durationMin: Number(v) || undefined })}
        />
      </div>
      <TextInput label="Where (address or video link)" value={iv.location} onChange={(location) => patch({ location })} />
      <TextInput label="Interviewers" value={iv.interviewers} onChange={(interviewers) => patch({ interviewers })} placeholder="Names and roles" />

      <h3>Preparation</h3>
      {iv.prep.map((p, i) => (
        <div key={i} className="check-row">
          <input
            type="checkbox"
            checked={p.done}
            aria-label={p.text}
            onChange={() => patch({ prep: iv.prep.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })}
          />
          <span className={`grow ${p.done ? 'done' : ''}`}>{p.text}</span>
          <button className="icon-btn small" aria-label="Remove" onClick={() => patch({ prep: iv.prep.filter((_, j) => j !== i) })}>
            <X {...ICON_SMALL} />
          </button>
        </div>
      ))}
      <div className="row">
        <input
          className="grow"
          value={prepText}
          aria-label="New preparation item"
          placeholder="Topic to review, story to prepare, question to ask…"
          onChange={(e) => setPrepText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addPrep()}
        />
        <button className="btn" onClick={addPrep}>
          Add
        </button>
      </div>

      <h3>After the interview</h3>
      <TextArea
        label="Questions you were asked (one per line)"
        value={iv.questionsAsked}
        onChange={(questionsAsked) => patch({ questionsAsked })}
        hint="These are collected in Search, across all your interviews."
      />
      <TextArea label="Debrief: what went well, what didn't, what you promised" value={iv.debrief} onChange={(debrief) => patch({ debrief })} rows={4} />
      <div className="grid-2">
        <Select
          label="How did it go?"
          value={String(iv.rating ?? '')}
          onChange={(v) => patch({ rating: Number(v) || undefined })}
          options={[{ id: '', label: 'Not rated' }, ...[1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: '★'.repeat(n) }))]}
        />
        <Select label="Outcome" value={iv.outcome} onChange={(outcome) => patch({ outcome })} options={OUTCOMES} />
      </div>
      <label className="check-row">
        <input type="checkbox" checked={iv.thankYouSent} onChange={(e) => patch({ thankYouSent: e.target.checked })} />
        <span>Thank-you note sent</span>
      </label>
      {!props.isNew && !iv.thankYouSent && (
        <button className="btn btn-block" style={{ marginBottom: 8 }} onClick={() => setEmail(true)}>
          Write thank-you email
        </button>
      )}

      <div className="sheet-foot">
        <button className="btn btn-primary grow" onClick={save}>
          Save
        </button>
        {!props.isNew && (
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: 'Delete this interview?', message: 'Its preparation notes, questions and debrief are deleted too.', confirmLabel: 'Delete', danger: true }))) return;
              await db.interviews.delete(iv.id);
              props.onClose();
            }}
          >
            Delete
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
