import { db, logEvent } from './db';
import type { Application, Company, Id, Requirement, SubmitItem } from './core/types';
import { nowIso, uid } from './core/domain';
import { ATS_LABELS, detectAts, domainOf, type NormalisedPosting } from './core/ats';
import { parsePosting } from './core/parser';

export interface NewApplicationInput {
  companyId?: Id;
  companyName: string;
  website: string;
  careersUrl: string;
  jobUrl: string;
  title: string;
  /** Posting fetched from the job site, if any. */
  posting?: NormalisedPosting;
  /** Job text pasted by the user, when there is no fetched posting. */
  pastedText: string;
}

export async function findCompanyByName(name: string): Promise<Company | undefined> {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return undefined;
  return (await db.companies.toArray()).find((c) => c.name.trim().toLowerCase() === wanted);
}

/** Creates the company (if new), the application, its requirements and its "to submit" items. */
export async function createApplication(input: NewApplicationInput): Promise<Id> {
  const now = nowIso();
  const posting = input.posting;
  const ref = detectAts(input.jobUrl || input.careersUrl);

  let company = input.companyId ? await db.companies.get(input.companyId) : await findCompanyByName(input.companyName);
  if (!company) {
    const domains = [domainOf(input.website)].filter(Boolean);
    company = {
      id: uid(),
      name: input.companyName.trim() || posting?.company || 'Unknown company',
      website: input.website.trim(),
      careersUrl: input.careersUrl.trim(),
      ats: ref.ats,
      boardToken: ref.board ?? '',
      domains,
      notes: '',
      createdAt: now,
    };
    await db.companies.add(company);
  } else if (company.ats === 'unknown' && ref.ats !== 'unknown') {
    await db.companies.update(company.id, { ats: ref.ats, boardToken: ref.board ?? company.boardToken });
  }

  const html = posting?.html ?? '';
  const text = posting?.text ?? input.pastedText.trim();
  const parsed = parsePosting(html ? { html } : { text });

  const app: Application = {
    id: uid(),
    companyId: company.id,
    title: input.title.trim() || posting?.title || 'Untitled role',
    jobUrl: input.jobUrl.trim(),
    location: posting?.location ?? '',
    workModel: posting?.workModel || parsed.workModel || '',
    salary: posting?.salary || parsed.salary || '',
    source: ref.ats === 'linkedin' ? 'LinkedIn' : input.jobUrl ? 'Company careers page' : '',
    priority: 2,
    excitement: 3,
    status: 'saved',
    deadline: posting?.deadline ?? parsed.deadline,
    appliedEmail: '',
    nextAction: '',
    followUpsSent: 0,
    posting: text ? { ats: posting?.ats ?? ref.ats, url: input.jobUrl.trim(), html, text, fetchedAt: now } : undefined,
    createdAt: now,
    updatedAt: now,
  };
  await db.applications.add(app);

  const requirements: Requirement[] = parsed.bullets.map((b, order) => ({
    id: uid(),
    applicationId: app.id,
    kind: b.kind,
    text: b.text,
    section: b.section,
    entryIds: [],
    note: '',
    order,
  }));
  if (requirements.length) await db.requirements.bulkAdd(requirements);

  const questions = posting?.questions.length
    ? posting.questions
    : [
        { kind: 'cv' as const, label: 'CV', required: true },
        { kind: 'cover_letter' as const, label: 'Cover letter', required: false },
      ];
  const items: SubmitItem[] = questions.map((q, order) => ({
    id: uid(),
    applicationId: app.id,
    kind: q.kind,
    label: q.label,
    required: q.required,
    status: 'todo',
    content: '',
    order,
  }));
  await db.submitItems.bulkAdd(items);

  const via = posting ? ` (read from ${ATS_LABELS[posting.ats]})` : text ? ' (from pasted text)' : '';
  await logEvent(app.id, 'created', `Application created${via}`);
  return app.id;
}

/** Re-parses the archived posting, replacing only requirements the user has not touched. */
export async function reparseRequirements(app: Application): Promise<number> {
  if (!app.posting) return 0;
  const parsed = parsePosting(app.posting.html ? { html: app.posting.html } : { text: app.posting.text });
  const existing = await db.requirements.where('applicationId').equals(app.id).toArray();
  const known = new Set(existing.map((r) => r.text.toLowerCase()));
  const fresh = parsed.bullets.filter((b) => !known.has(b.text.toLowerCase()));
  await db.requirements.bulkAdd(
    fresh.map((b, i) => ({
      id: uid(),
      applicationId: app.id,
      kind: b.kind,
      text: b.text,
      section: b.section,
      entryIds: [],
      note: '',
      order: existing.length + i,
    })),
  );
  return fresh.length;
}
