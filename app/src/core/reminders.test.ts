import { describe, expect, it } from 'vitest';
import type { Application, Interview, Task } from './types';
import { computeAttention, nextFollowUp, planNotifications } from './reminders';
import { fillTemplate, mailtoUrl } from './templates';
import { daysBetween } from './domain';

const now = new Date('2026-11-20T10:00:00');
const day = (offset: number, hour = 10) => {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const settings = { followUpDays: [7, 14], ghostDays: 30 };
const app = (patch: Partial<Application>): Application => ({
  id: 'a1', companyId: 'c1', title: 'Engineer', jobUrl: '', location: '', workModel: '', salary: '', source: '',
  priority: 2, excitement: 3, status: 'saved', appliedEmail: '', nextAction: '', followUpsSent: 0,
  createdAt: day(-40), updatedAt: day(-40), ...patch,
});
const interview = (patch: Partial<Interview>): Interview => ({
  id: 'i1', applicationId: 'a1', type: 'Technical (coding)', location: '', interviewers: '', prep: [],
  questionsAsked: '', debrief: '', outcome: 'pending', thankYouSent: false, createdAt: day(-5), ...patch,
});
const run = (applications: Application[], interviews: Interview[] = [], tasks: Task[] = []) =>
  computeAttention({ applications, interviews, tasks, settings, now });
const kinds = (items: ReturnType<typeof run>) => items.map((i) => i.kind);

describe('computeAttention', () => {
  it('warns about deadlines only before applying and only when close', () => {
    expect(kinds(run([app({ deadline: day(2) })]))).toEqual(['deadline']);
    expect(run([app({ deadline: day(10) })])).toEqual([]);
    expect(run([app({ deadline: day(2), status: 'applied', appliedAt: day(-1) })])).toEqual([]);
    expect(run([app({ deadline: day(-1) })])[0]).toMatchObject({ inDays: -1, text: 'Application deadline passed' });
  });

  it('schedules follow-ups at 7 days, then 14 days after applying', () => {
    const applied = app({ status: 'applied', appliedAt: day(-6) });
    expect(run([applied])).toEqual([]);
    expect(kinds(run([{ ...applied, appliedAt: day(-7) }]))).toEqual(['follow_up']);
    // First follow-up sent on day 7: the next one is due 7 days later.
    const once = { ...applied, appliedAt: day(-10), followUpsSent: 1, lastContactAt: day(-3) };
    expect(run([once])).toEqual([]);
    expect(daysBetween(now, nextFollowUp(once, [7, 14])!)).toBe(4);
    expect(nextFollowUp({ ...once, followUpsSent: 2 }, [7, 14])).toBeUndefined();
  });

  it('suggests ghosted after 30 quiet days, unless an interview is planned', () => {
    const quiet = app({ status: 'screening', appliedAt: day(-45), lastContactAt: day(-31), followUpsSent: 2 });
    expect(kinds(run([quiet]))).toEqual(['ghost']);
    expect(kinds(run([quiet], [interview({ at: day(5) })]))).toEqual([]);
  });

  it('never reminds about closed applications', () => {
    const closed = app({ status: 'accepted', appliedAt: day(-60), deadline: day(1) });
    const task: Task = { id: 't', applicationId: 'a1', text: 'x', due: day(0), done: false, createdAt: day(-1) };
    expect(run([closed], [interview({ at: day(1) })], [task])).toEqual([]);
  });

  it('covers interviews before and after, and sorts most urgent first', () => {
    const a = app({ status: 'interviewing', appliedAt: day(-9), followUpsSent: 2, lastContactAt: day(-2) });
    const items = run(
      [a],
      [interview({ id: 'past', at: day(-1) }), interview({ id: 'soon', at: day(1, 15) }), interview({ id: 'far', at: day(9) })],
      [{ id: 't', applicationId: 'a1', text: 'Send portfolio', due: day(0), done: false, createdAt: day(-1) }],
    );
    expect(kinds(items)).toEqual(['debrief', 'thank_you', 'task', 'interview']);
    expect(items[3].inDays).toBe(1);
    const done = run([a], [interview({ at: day(-1), debrief: 'ok', thankYouSent: true })]);
    expect(done).toEqual([]);
  });
});

describe('planNotifications', () => {
  it('plans only future notifications', () => {
    const planned = planNotifications(
      {
        applications: [app({ deadline: day(2) }), app({ id: 'a2', status: 'applied', appliedAt: day(-1) })],
        interviews: [interview({ applicationId: 'a2', at: day(3, 14), durationMin: 60 })],
        tasks: [],
        settings,
        now,
      },
      (id) => `App ${id}`,
    );
    expect(planned.every((p) => p.at > now)).toBe(true);
    expect(planned.map((p) => p.title)).toEqual([
      'Deadline tomorrow',
      'Interview tomorrow: Technical (coding)',
      'Interview in 1 hour: Technical (coding)',
      'Write your debrief and send a thank-you',
      'Time to follow up',
    ]);
  });
});

describe('templates', () => {
  it('fills known placeholders and leaves empty ones visible', () => {
    expect(fillTemplate('Hi {{contact_first_name}}, re {{ role }} at {{company}}', { role: 'Engineer', company: 'Acme', contact_first_name: '' })).toBe(
      'Hi {{contact_first_name}}, re Engineer at Acme',
    );
  });
  it('builds a mailto link', () => {
    expect(mailtoUrl('a@b.co', 'Hi there', 'Line 1\nLine 2')).toBe('mailto:a%40b.co?subject=Hi%20there&body=Line%201%0ALine%202');
  });
});
