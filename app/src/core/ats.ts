import type { AtsKind, FormInput, SubmitKind } from './types';
import { htmlToText, parseDateLoose } from './parser';
import { t } from '../i18n';

export interface AtsRef {
  ats: AtsKind;
  board?: string;
  jobId?: string;
  /** API host, for ATSs with regional instances. */
  apiHost?: string;
}

export interface FormQuestion {
  kind: SubmitKind;
  label: string;
  required: boolean;
  /** Instructions under the question on the form. */
  prompt?: string;
  /** The form's key for the field, how it is answered, and the choices offered. */
  fieldKey?: string;
  input?: FormInput;
  options?: string[];
}

export interface NormalisedPosting {
  ats: AtsKind;
  url: string;
  title: string;
  company: string;
  location: string;
  workModel: string;
  salary: string;
  html: string;
  text: string;
  questions: FormQuestion[];
  deadline?: string;
}

export const ATS_LABELS: Record<AtsKind, string> = {
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  ashby: 'Ashby',
  workday: 'Workday',
  smartrecruiters: 'SmartRecruiters',
  workable: 'Workable',
  teamtailor: 'Teamtailor',
  linkedin: 'LinkedIn',
  unknown: 'Other',
};

/** Recognises the applicant tracking system from a job or careers URL. */
export function detectAts(rawUrl: string): AtsRef {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return { ats: 'unknown' };
  }
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);

  if (/(^|\.)greenhouse\.io$/.test(host)) {
    // boards.greenhouse.io/{board}/jobs/{id} · job-boards.greenhouse.io/{board}/jobs/{id}
    // boards.greenhouse.io/embed/job_app?for={board}&token={id}
    if (parts[0] === 'embed') {
      return {
        ats: 'greenhouse',
        board: url.searchParams.get('for') ?? undefined,
        jobId: url.searchParams.get('token') ?? undefined,
      };
    }
    const jobsAt = parts.indexOf('jobs');
    return { ats: 'greenhouse', board: parts[0], jobId: jobsAt >= 0 ? parts[jobsAt + 1] : undefined };
  }
  if (/^jobs\.(eu\.)?lever\.co$/.test(host)) {
    return {
      ats: 'lever',
      board: parts[0],
      jobId: parts[1],
      apiHost: host.includes('.eu.') ? 'api.eu.lever.co' : 'api.lever.co',
    };
  }
  if (host === 'jobs.ashbyhq.com') return { ats: 'ashby', board: parts[0], jobId: parts[1] };
  if (/\.myworkdayjobs\.com$/.test(host)) return { ats: 'workday', board: host.split('.')[0] };
  if (/(^|\.)smartrecruiters\.com$/.test(host)) return { ats: 'smartrecruiters', board: parts[0], jobId: parts[1] };
  if (host === 'apply.workable.com') return { ats: 'workable', board: parts[0], jobId: parts[2] };
  if (/\.teamtailor\.com$/.test(host)) return { ats: 'teamtailor', board: host.split('.')[0] };
  if (/(^|\.)linkedin\.com$/.test(host)) return { ats: 'linkedin' };

  // Company site embedding Greenhouse: careers.example.com/job?gh_jid=123
  const ghJid = url.searchParams.get('gh_jid');
  if (ghJid) return { ats: 'greenhouse', jobId: ghJid };
  return { ats: 'unknown' };
}

export function domainOf(rawUrl: string): string {
  try {
    const u = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

const titleCase = (s: string) =>
  s
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

function decodeEntities(s: string): string {
  const el = document.createElement('textarea');
  el.innerHTML = s;
  return el.value;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

async function getJson(fetcher: Fetcher, url: string): Promise<any> {
  const res = await fetcher(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`The job site answered with an error (${res.status}).`);
  return res.json();
}

const STANDARD_FIELDS = /^(first_name|last_name|email|phone|preferred_name|location|candidate_location)$/;

export function normaliseGreenhouse(data: any, url: string, board: string): NormalisedPosting {
  const html = decodeEntities(String(data.content ?? ''));
  const questions: FormQuestion[] = [];
  for (const q of data.questions ?? []) {
    const fields: any[] = q.fields ?? [];
    const names = fields.map((f) => String(f.name ?? ''));
    if (names.length && names.every((n) => STANDARD_FIELDS.test(n))) continue;
    const label = String(q.label ?? '').trim();
    if (!label) continue;
    const required = Boolean(q.required);
    const description = q.description ? htmlToText(decodeEntities(String(q.description))).trim() : '';
    const prompt = description || undefined;
    if (names.some((n) => n === 'resume' || n === 'resume_text')) {
      questions.push({ kind: 'cv', label: t('domain.kindCv'), required, fieldKey: 'resume', input: 'file' });
    } else if (names.some((n) => n === 'cover_letter' || n === 'cover_letter_text')) {
      questions.push({ kind: 'cover_letter', label: t('domain.kindCoverLetter'), required, fieldKey: 'cover_letter', input: 'file' });
    } else {
      const type = String(fields[0]?.type ?? '');
      const fieldKey = names[0] || undefined;
      if (type === 'input_file') {
        questions.push({ kind: 'file', label, required, prompt, fieldKey, input: 'file' });
      } else if (type.startsWith('multi_value')) {
        const options: string[] = (fields[0]?.values ?? []).map((v: any) => String(v.label ?? '')).filter(Boolean);
        questions.push({ kind: 'other', label, required, prompt, fieldKey, input: type === 'multi_value_multi_select' ? 'multi' : 'single', options });
      } else {
        questions.push({ kind: 'question', label, required, prompt, fieldKey, input: type === 'textarea' ? 'longtext' : 'text' });
      }
    }
  }
  return {
    ats: 'greenhouse',
    url,
    title: String(data.title ?? ''),
    company: String(data.company_name ?? '') || titleCase(board),
    location: String(data.location?.name ?? ''),
    workModel: '',
    salary: '',
    html,
    text: htmlToText(html),
    questions,
  };
}

export function normaliseLever(data: any, url: string, board: string): NormalisedPosting {
  const lists: any[] = data.lists ?? [];
  const html = [
    String(data.description ?? ''),
    ...lists.map((l) => `<h3>${l.text ?? ''}</h3><ul>${l.content ?? ''}</ul>`),
    String(data.additional ?? ''),
  ].join('\n');
  const workplace = String(data.workplaceType ?? '');
  return {
    ats: 'lever',
    url,
    title: String(data.text ?? ''),
    company: titleCase(board),
    location: String(data.categories?.location ?? ''),
    workModel: workplace === 'unspecified' ? '' : titleCase(workplace),
    salary: data.salaryRange
      ? `${data.salaryRange.currency ?? ''} ${data.salaryRange.min ?? ''}–${data.salaryRange.max ?? ''}`.trim()
      : '',
    html,
    text: htmlToText(html),
    questions: [],
  };
}

export function normaliseAshby(job: any, url: string, board: string): NormalisedPosting {
  const html = String(job.descriptionHtml ?? '');
  return {
    ats: 'ashby',
    url,
    title: String(job.title ?? ''),
    company: titleCase(board),
    location: String(job.location ?? ''),
    workModel: job.isRemote ? 'Remote' : '',
    salary: String(job.compensation?.compensationTierSummary ?? ''),
    html,
    text: html ? htmlToText(html) : String(job.descriptionPlain ?? ''),
    questions: [],
  };
}

/**
 * The questions of an Ashby application form. Ashby's public job-board API has the job but not
 * its form; the form comes from the data behind Ashby's own job page.
 */
export function normaliseAshbyForm(form: any): FormQuestion[] {
  const questions: FormQuestion[] = [];
  for (const section of form?.sections ?? []) {
    for (const entry of section?.fieldEntries ?? []) {
      const field = entry?.field ?? {};
      const path = String(field.path ?? '');
      const label = String(field.title ?? '').trim();
      const type = String(field.type ?? '');
      const required = Boolean(entry.isRequired);
      // Name, email, phone and the like are typed into the form directly; nothing to prepare.
      if (!label || /^_systemfield_(name|email|phone|location)/.test(path) || type === 'Email' || type === 'Phone') continue;
      const prompt = (entry.descriptionHtml ? htmlToText(String(entry.descriptionHtml)).trim() : '') || undefined;
      const base = { label, required, prompt, fieldKey: path || undefined };
      if (path === '_systemfield_resume') questions.push({ kind: 'cv', label: t('domain.kindCv'), required, fieldKey: path, input: 'file' });
      else if (/cover letter|lettre de motivation|anschreiben|motivatiebrief|carta de presentaci|lettera di presentazione/i.test(label))
        questions.push({ ...base, kind: 'cover_letter', input: type === 'File' ? 'file' : 'longtext' });
      else if (type === 'File') questions.push({ ...base, kind: 'file', input: 'file' });
      else if (type === 'String' || type === 'LongText') questions.push({ ...base, kind: 'question', input: type === 'LongText' ? 'longtext' : 'text' });
      else if (type === 'Boolean') questions.push({ ...base, kind: 'other', input: 'boolean', options: ['Yes', 'No'] }); // i18n-ignore: as written on the form
      else {
        const options: string[] = (field.selectableValues ?? []).map((v: any) => String(v.label ?? '')).filter(Boolean);
        questions.push({ ...base, kind: 'other', input: type === 'MultiValueSelect' ? 'multi' : 'single', options });
      }
    }
  }
  return questions;
}

const ASHBY_FORM_QUERY =
  'query ApiJobPosting($organizationHostedJobsPageName: String!, $jobPostingId: String!) { jobPosting(organizationHostedJobsPageName: $organizationHostedJobsPageName, jobPostingId: $jobPostingId) { applicationForm { sections { title fieldEntries { ... on FormFieldEntry { field isRequired descriptionHtml } } } } } }'; // i18n-ignore: query

/** Best effort: a posting without its form is still useful, so any failure here is ignored. */
async function fetchAshbyForm(fetcher: Fetcher, board: string, jobId: string): Promise<FormQuestion[]> {
  try {
    const res = await fetcher('https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobPosting', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ operationName: 'ApiJobPosting', variables: { organizationHostedJobsPageName: board, jobPostingId: jobId }, query: ASHBY_FORM_QUERY }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return normaliseAshbyForm(data?.data?.jobPosting?.applicationForm);
  } catch {
    return [];
  }
}

/** Reads a generic job page: schema.org JobPosting data first, then the main page content. */
export function normaliseHtmlPage(pageHtml: string, url: string): NormalisedPosting {
  const doc = new DOMParser().parseFromString(pageHtml, 'text/html');
  const base: NormalisedPosting = {
    ats: detectAts(url).ats,
    url,
    title: '',
    company: '',
    location: '',
    workModel: '',
    salary: '',
    html: '',
    text: '',
    questions: [],
  };

  for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    try {
      const parsed = JSON.parse(script.textContent ?? '');
      const candidates: any[] = Array.isArray(parsed) ? parsed : parsed['@graph'] ?? [parsed];
      const job = candidates.find((c) => c && [c['@type']].flat().includes('JobPosting'));
      if (!job) continue;
      const html = decodeEntities(String(job.description ?? ''));
      const loc = [job.jobLocation].flat()[0]?.address;
      return {
        ...base,
        title: String(job.title ?? ''),
        company: String(job.hiringOrganization?.name ?? ''),
        location: loc ? [loc.addressLocality, loc.addressRegion, loc.addressCountry].filter((x) => typeof x === 'string').join(', ') : '',
        workModel: job.jobLocationType === 'TELECOMMUTE' ? 'Remote' : '',
        html,
        text: htmlToText(html),
        deadline: job.validThrough ? parseDateLoose(String(job.validThrough)) : undefined,
      };
    } catch {
      // Not valid JSON: try the next block.
    }
  }

  const main = doc.querySelector('main, article, [role="main"]') ?? doc.body;
  const html = main?.innerHTML ?? '';
  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  return {
    ...base,
    title: (doc.querySelector('h1')?.textContent ?? ogTitle ?? doc.title ?? '').replace(/\s+/g, ' ').trim(),
    company: doc.querySelector('meta[property="og:site_name"]')?.getAttribute('content') ?? '',
    html,
    text: htmlToText(html),
  };
}

/** Finds an embedded Greenhouse board token in a company's own careers page. */
export function findGreenhouseBoard(pageHtml: string): string | undefined {
  const m =
    pageHtml.match(/greenhouse\.io\/embed\/job_board(?:\/js)?\?for=([\w-]+)/i) ??
    pageHtml.match(/boards(?:-api)?\.greenhouse\.io\/(?:v1\/boards\/)?([\w-]+)/i);
  const token = m?.[1];
  return token && !['embed', 'v1'].includes(token) ? token : undefined;
}

/**
 * Fetches a job posting. Uses the ATS's public JSON API when there is one,
 * otherwise reads the page itself. Throws an Error with a readable message on failure.
 */
export async function fetchPosting(rawUrl: string, fetcher: Fetcher = fetch): Promise<NormalisedPosting> {
  const url = rawUrl.trim();
  const ref = detectAts(url);

  if (ref.ats === 'linkedin') {
    throw new Error('LinkedIn blocks automatic reading. Paste the job text instead.');
  }
  if (ref.ats === 'greenhouse' && ref.board && ref.jobId) {
    const data = await getJson(
      fetcher,
      `https://boards-api.greenhouse.io/v1/boards/${ref.board}/jobs/${ref.jobId}?questions=true`,
    );
    return normaliseGreenhouse(data, url, ref.board);
  }
  if (ref.ats === 'lever' && ref.board && ref.jobId) {
    const data = await getJson(fetcher, `https://${ref.apiHost}/v0/postings/${ref.board}/${ref.jobId}`);
    return normaliseLever(data, url, ref.board);
  }
  if (ref.ats === 'ashby' && ref.board && ref.jobId) {
    const data = await getJson(
      fetcher,
      `https://api.ashbyhq.com/posting-api/job-board/${ref.board}?includeCompensation=true`,
    );
    const job = (data.jobs ?? []).find((j: any) => j.id === ref.jobId || String(j.jobUrl ?? '').includes(ref.jobId!));
    if (!job) throw new Error('This job is no longer listed on the company’s Ashby board.');
    const posting = normaliseAshby(job, url, ref.board);
    posting.questions = await fetchAshbyForm(fetcher, ref.board, String(job.id ?? ref.jobId));
    return posting;
  }

  const res = await fetcher(url);
  if (!res.ok) throw new Error(`The page answered with an error (${res.status}).`);
  const pageHtml = await res.text();

  if (ref.ats === 'greenhouse' && ref.jobId) {
    const board = findGreenhouseBoard(pageHtml);
    if (board) {
      const data = await getJson(
        fetcher,
        `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${ref.jobId}?questions=true`,
      );
      return normaliseGreenhouse(data, url, board);
    }
  }
  const posting = normaliseHtmlPage(pageHtml, url);
  if (posting.text.length < 200) {
    throw new Error('The page had no readable job description (it may need JavaScript or a login). Paste the job text instead.');
  }
  return posting;
}
