import { describe, expect, it } from 'vitest';
import { fillData, formUrl, isComplete, stillToDo } from './apply';
import type { Profile, SubmitItem } from './core/types';

const item = (over: Partial<SubmitItem>): SubmitItem => ({ id: 'i', applicationId: 'a', kind: 'question', label: 'Q', required: true, status: 'todo', content: '', order: 0, ...over });
const profile: Profile = { name: 'Ada Lovelace King', email: 'ada@example.com', phone: '', address: '', links: '' };

describe('applying on the company site', () => {
  it('opens the Ashby application page, and Greenhouse as linked', () => {
    expect(formUrl('https://jobs.ashbyhq.com/ami/123')).toBe('https://jobs.ashbyhq.com/ami/123/application');
    expect(formUrl('https://jobs.ashbyhq.com/ami/123/application')).toBe('https://jobs.ashbyhq.com/ami/123/application');
    expect(formUrl('https://jobs.ashbyhq.com/ami/123?src=x')).toBe('https://jobs.ashbyhq.com/ami/123/application?src=x');
    expect(formUrl('https://job-boards.greenhouse.io/acme/jobs/9')).toBe('https://job-boards.greenhouse.io/acme/jobs/9');
  });

  it('lists required items that are not done yet', () => {
    const items = [
      item({ id: '1', content: 'Because…' }),
      item({ id: '2' }),
      item({ id: '3', kind: 'other', options: ['Yes', 'No'], answer: ['No'] }),
      item({ id: '4', kind: 'other', options: ['Yes', 'No'] }),
      item({ id: '5', kind: 'cv' }),
      item({ id: '6', required: false }),
      item({ id: '7', status: 'ready' }),
    ];
    expect(items.map(isComplete)).toEqual([true, false, true, false, false, false, true]);
    expect(stillToDo(items).map((i) => i.id)).toEqual(['2', '4', '5']);
  });

  it('maps answers to the form’s own field names, contact details optional', async () => {
    const data = await fillData('greenhouse', [
      item({ fieldKey: 'question_1', input: 'longtext', content: ' Because. ' }),
      item({ fieldKey: 'question_2', input: 'single', options: ['Yes', 'No'], answer: ['No'] }),
      item({ fieldKey: 'question_3', input: 'single', options: ['Yes', 'No'] }),
      item({ label: 'Added by hand', content: 'x' }),
    ], profile);
    expect(data.fields.map((f) => [f.key, f.value ?? f.values, Boolean(f.optional)])).toEqual([
      ['first_name', 'Ada', true],
      ['last_name', 'Lovelace King', true],
      ['email', 'ada@example.com', true],
      ['question_1', 'Because.', false],
      ['question_2', ['No'], false],
    ]);
  });
});
