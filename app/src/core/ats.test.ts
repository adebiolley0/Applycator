import { describe, expect, it } from 'vitest';
import { detectAts, domainOf, fetchPosting, findGreenhouseBoard, normaliseGreenhouse, normaliseHtmlPage, normaliseLever, normaliseAshbyForm } from './ats';

describe('detectAts', () => {
  it.each([
    ['https://job-boards.greenhouse.io/deepmind/jobs/7654321', { ats: 'greenhouse', board: 'deepmind', jobId: '7654321' }],
    ['https://boards.greenhouse.io/acme/jobs/123?gh_src=x', { ats: 'greenhouse', board: 'acme', jobId: '123' }],
    ['https://boards.greenhouse.io/embed/job_app?for=acme&token=55', { ats: 'greenhouse', board: 'acme', jobId: '55' }],
    ['https://careers.example.com/job/ml-engineer?gh_jid=999', { ats: 'greenhouse', jobId: '999' }],
    ['https://jobs.lever.co/acme/abc-123-def', { ats: 'lever', board: 'acme', jobId: 'abc-123-def', apiHost: 'api.lever.co' }],
    ['https://jobs.eu.lever.co/acme/abc', { ats: 'lever', board: 'acme', jobId: 'abc', apiHost: 'api.eu.lever.co' }],
    ['https://jobs.ashbyhq.com/acme/1b2c', { ats: 'ashby', board: 'acme', jobId: '1b2c' }],
    ['https://acme.wd5.myworkdayjobs.com/External/job/London/Engineer_R1', { ats: 'workday', board: 'acme' }],
    ['https://www.linkedin.com/jobs/view/123', { ats: 'linkedin' }],
    ['https://example.com/careers/1', { ats: 'unknown' }],
    ['not a url', { ats: 'unknown' }],
  ])('%s', (url, expected) => {
    expect(detectAts(url)).toMatchObject(expected);
  });
});

describe('normalisers', () => {
  it('reads a Greenhouse job with its form questions', () => {
    const p = normaliseGreenhouse(
      {
        title: 'Research Engineer',
        company_name: 'DeepMind',
        location: { name: 'London, UK' },
        content: '&lt;h3&gt;Requirements&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;Python &amp;amp; JAX&lt;/li&gt;&lt;/ul&gt;',
        questions: [
          { label: 'First Name', required: true, fields: [{ name: 'first_name', type: 'input_text' }] },
          { label: 'Resume/CV', required: true, fields: [{ name: 'resume', type: 'input_file' }, { name: 'resume_text', type: 'textarea' }] },
          { label: 'Cover Letter', required: false, fields: [{ name: 'cover_letter', type: 'input_file' }] },
          { label: 'Why do you want to join?', required: true, fields: [{ name: 'question_1', type: 'textarea' }] },
          { label: 'Need sponsorship?', required: true, fields: [{ name: 'question_2', type: 'multi_value_single_select', values: [{ label: 'Yes' }, { label: 'No' }] }] },
          { label: 'Transcript', required: false, fields: [{ name: 'question_3', type: 'input_file' }] },
        ],
      },
      'https://job-boards.greenhouse.io/deepmind/jobs/1',
      'deepmind',
    );
    expect(p.title).toBe('Research Engineer');
    expect(p.company).toBe('DeepMind');
    expect(p.location).toBe('London, UK');
    expect(p.text).toContain('• Python & JAX');
    expect(p.questions).toEqual([
      { kind: 'cv', label: 'CV', required: true, fieldKey: 'resume', input: 'file' },
      { kind: 'cover_letter', label: 'Cover letter', required: false, fieldKey: 'cover_letter', input: 'file' },
      { kind: 'question', label: 'Why do you want to join?', required: true, prompt: undefined, fieldKey: 'question_1', input: 'longtext' },
      { kind: 'other', label: 'Need sponsorship?', required: true, prompt: undefined, fieldKey: 'question_2', input: 'single', options: ['Yes', 'No'] },
      { kind: 'file', label: 'Transcript', required: false, prompt: undefined, fieldKey: 'question_3', input: 'file' },
    ]);
  });

  it('reads a Lever posting, keeping its list sections as headings', () => {
    const p = normaliseLever(
      {
        text: 'Backend Engineer',
        description: '<div>We build things.</div>',
        lists: [{ text: 'Requirements', content: '<li>Go</li><li>SQL</li>' }],
        additional: '<div>Equal opportunity employer</div>',
        categories: { location: 'Berlin' },
        workplaceType: 'hybrid',
      },
      'https://jobs.lever.co/acme-co/1',
      'acme-co',
    );
    expect(p).toMatchObject({ title: 'Backend Engineer', company: 'Acme Co', location: 'Berlin', workModel: 'Hybrid' });
    expect(p.text).toContain('Requirements\n• Go\n• SQL');
  });

  it('reads schema.org JobPosting data from a generic page', () => {
    const page = `<html><head><script type="application/ld+json">${JSON.stringify({
      '@type': 'JobPosting',
      title: 'Data Scientist',
      hiringOrganization: { name: 'Example Ltd' },
      jobLocation: { address: { addressLocality: 'Paris', addressCountry: 'FR' } },
      validThrough: '2027-06-30T00:00',
      description: '<h2>Requirements</h2><ul><li>Statistics</li></ul>',
    })}</script></head><body><nav>menu</nav></body></html>`;
    const p = normaliseHtmlPage(page, 'https://example.com/jobs/1');
    expect(p).toMatchObject({ title: 'Data Scientist', company: 'Example Ltd', location: 'Paris, FR', deadline: '2027-06-30' });
    expect(p.text).toContain('• Statistics');
  });

  it('falls back to the main content of a page', () => {
    const p = normaliseHtmlPage('<html><body><nav>Home</nav><main><h1>Chef</h1><h2>Requirements</h2><ul><li>Knife skills</li></ul></main><footer>©</footer></body></html>', 'https://x.com/j');
    expect(p.title).toBe('Chef');
    expect(p.text).toContain('Knife skills');
    expect(p.text).not.toContain('Home');
  });

  it('finds an embedded Greenhouse board token', () => {
    expect(findGreenhouseBoard('<script src="https://boards.greenhouse.io/embed/job_board/js?for=acme"></script>')).toBe('acme');
    expect(findGreenhouseBoard('<p>nothing</p>')).toBeUndefined();
  });
});

describe('fetchPosting', () => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

  it('calls the Greenhouse API with questions', async () => {
    const calls: string[] = [];
    const p = await fetchPosting('https://job-boards.greenhouse.io/acme/jobs/42', async (url) => {
      calls.push(url);
      return json({ title: 'Engineer', content: '', questions: [] });
    });
    expect(calls).toEqual(['https://boards-api.greenhouse.io/v1/boards/acme/jobs/42?questions=true']);
    expect(p.title).toBe('Engineer');
  });
  it('resolves an embedded Greenhouse job through the company page', async () => {
    const calls: string[] = [];
    await fetchPosting('https://careers.acme.com/jobs?gh_jid=42', async (url) => {
      calls.push(url);
      return url.includes('boards-api') ? json({ title: 'E', content: '' }) : new Response('<iframe src="https://boards.greenhouse.io/embed/job_board?for=acmeinc"></iframe>');
    });
    expect(calls[1]).toBe('https://boards-api.greenhouse.io/v1/boards/acmeinc/jobs/42?questions=true');
  });
  it('finds the job on an Ashby board', async () => {
    const p = await fetchPosting('https://jobs.ashbyhq.com/acme/j-2', async () => json({ jobs: [{ id: 'j-1', title: 'A' }, { id: 'j-2', title: 'B', descriptionHtml: '<p>Hi</p>', isRemote: true }] }));
    expect(p).toMatchObject({ title: 'B', workModel: 'Remote' });
  });
  it('gives readable errors', async () => {
    await expect(fetchPosting('https://www.linkedin.com/jobs/view/1')).rejects.toThrow(/LinkedIn/);
    await expect(fetchPosting('https://jobs.lever.co/a/b', async () => new Response('', { status: 404 }))).rejects.toThrow(/404/);
    await expect(fetchPosting('https://x.com/job', async () => new Response('<html><body><div id="root"></div></body></html>'))).rejects.toThrow(/Paste the job text/);
  });
});

it('domainOf strips www and tolerates missing scheme', () => {
  expect(domainOf('https://www.Example.com/careers')).toBe('example.com');
  expect(domainOf('example.org')).toBe('example.org');
  expect(domainOf('')).toBe('');
});

describe('Ashby application forms', () => {
  it('written questions keep their instructions; choices are listed; contact fields are skipped', () => {
    const form = {
      sections: [
        { fieldEntries: [
          { field: { path: '_systemfield_name', title: 'Name', type: 'String' }, isRequired: true },
          { field: { path: '_systemfield_email', title: 'Email', type: 'Email' }, isRequired: true },
          { field: { path: '_systemfield_resume', title: 'Resume', type: 'File' }, isRequired: true },
        ] },
        { title: 'Tell us more about you', fieldEntries: [
          { field: { path: 'a', title: 'Which offices can you work from?', type: 'MultiValueSelect', selectableValues: [{ label: 'Paris' }, { label: 'New York' }] }, isRequired: true, descriptionHtml: '<p>Select all that apply</p>' },
          { field: { path: 'b', title: 'Why do you want to work at AMI?', type: 'LongText' }, isRequired: true, descriptionHtml: '<p>Describe the value you could bring.</p>' },
        ] },
      ],
    };
    expect(normaliseAshbyForm(form)).toEqual([
      { kind: 'cv', label: 'CV', required: true, fieldKey: '_systemfield_resume', input: 'file' },
      { kind: 'other', label: 'Which offices can you work from?', required: true, prompt: 'Select all that apply', fieldKey: 'a', input: 'multi', options: ['Paris', 'New York'] },
      { kind: 'question', label: 'Why do you want to work at AMI?', required: true, prompt: 'Describe the value you could bring.', fieldKey: 'b', input: 'longtext' },
    ]);
  });
});
