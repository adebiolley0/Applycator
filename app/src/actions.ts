import { db, logEvent } from './db';
import type { Application, Company, Id, Requirement, SubmitItem } from './core/types';
import { nowIso, uid } from './core/domain';
import { ATS_LABELS, detectAts, domainOf, type FormQuestion, type NormalisedPosting } from './core/ats';
import { parsePosting } from './core/parser';
import { formatTag, t } from './i18n';

/** The parts of a form question an item keeps, so the form can be filled in later. */
export function formFields(q: FormQuestion): Partial<SubmitItem> {
  const out: Partial<SubmitItem> = {};
  if (q.prompt) out.prompt = q.prompt;
  if (q.fieldKey) out.fieldKey = q.fieldKey;
  if (q.input) out.input = q.input;
  if (q.options?.length) out.options = q.options;
  return out;
}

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
      name: input.companyName.trim() || posting?.company || t('actions.unknownCompany'),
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
    title: input.title.trim() || posting?.title || t('actions.untitledRole'),
    jobUrl: input.jobUrl.trim(),
    location: posting?.location ?? '',
    workModel: posting?.workModel || parsed.workModel || '',
    salary: posting?.salary || parsed.salary || '',
    source: ref.ats === 'linkedin' ? 'LinkedIn' : input.jobUrl ? t('actions.sourceCareersPage') : '',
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
        { kind: 'cv' as const, label: t('domain.kindCv'), required: true },
        { kind: 'cover_letter' as const, label: t('domain.kindCoverLetter'), required: false },
      ];
  const items: SubmitItem[] = questions.map((q, order) => ({
    id: uid(),
    applicationId: app.id,
    kind: q.kind,
    label: q.label,
    required: q.required,
    ...formFields(q),
    status: 'todo',
    content: '',
    order,
  }));
  await db.submitItems.bulkAdd(items);

  const created = posting
    ? t('actions.createdFromSite', { site: ATS_LABELS[posting.ats] })
    : text
      ? t('actions.createdFromText')
      : t('actions.created');
  await logEvent(app.id, 'created', created);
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

/**
 * Re-reads the archived posting with AI: replaces requirements the user has not touched,
 * and fills overview fields that are still empty. Throws AiError on failure.
 */
export async function analyseWithAi(app: Application) {
  const { runAi } = await import('./ai/run');
  const { analysePostingTask, mergeRequirements } = await import('./ai/tasks/analysePosting');
  if (!app.posting?.text.trim()) throw new Error(t('actions.noPostingText'));
  const company = await db.companies.get(app.companyId);
  const result = await runAi(analysePostingTask({ title: app.title, company: company?.name ?? '', text: app.posting.text }));
  const a = result.data;

  const existing = await db.requirements.where('applicationId').equals(app.id).sortBy('order');
  const merge = mergeRequirements(existing, a.requirements);
  const start = existing.length;
  await db.transaction('rw', db.requirements, db.applications, async () => {
    await db.requirements.bulkDelete(merge.removeIds);
    await db.requirements.bulkAdd(
      merge.add.map((r, i) => ({ id: uid(), applicationId: app.id, kind: r.kind, text: r.text, section: r.section, entryIds: [], note: '', order: start + i })),
    );
    const patch: Partial<Application> = { updatedAt: nowIso() };
    if (!app.deadline && a.deadline && /^\d{4}-\d{2}-\d{2}$/.test(a.deadline)) patch.deadline = a.deadline;
    if (!app.location && a.location) patch.location = a.location;
    if (!app.workModel && a.workModel) patch.workModel = a.workModel;
    if (!app.salary && a.salary) patch.salary = a.salary;
    await db.applications.update(app.id, patch);
  });
  await logEvent(app.id, 'ai', t('actions.aiAnalysed', { found: merge.add.length, kept: merge.kept }));
  return { added: merge.add.length, kept: merge.kept, costUsd: result.costUsd };
}

/** " Cost: about $0.0123." (with a leading space, to add after a sentence), or nothing when the cost is unknown. */
const costText = (costUsd?: number) =>
  costUsd !== undefined
    ? ` ${t('actions.aiCost', { cost: new Intl.NumberFormat(formatTag(), { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(costUsd) })}`
    : '';

/** Asks the AI for vault entries found in a document. Returns proposals to review; saves nothing. */
export async function extractEntriesWithAi(doc: { id: Id; name: string; text: string }) {
  const { runAi } = await import('./ai/run');
  const { extractEntriesTask, toProposals } = await import('./ai/tasks/extractEntries');
  if (!doc.text.trim()) throw new Error(t('actions.noReadableText'));
  const result = await runAi(extractEntriesTask({ documentName: doc.name, text: doc.text }));
  const proposals = toProposals(result.data, await db.entries.toArray(), doc.id);
  return { proposals, costText: costText(result.costUsd) };
}

/** Asks the AI which vault entries back each requirement. Returns suggestions to review; saves nothing. */
export async function suggestEvidenceWithAi(app: Application) {
  const { runAi } = await import('./ai/run');
  const { matchEvidenceTask, toSuggestions, matchableRequirements, shareableEntries } = await import('./ai/tasks/matchEvidence');
  const requirements = await db.requirements.where('applicationId').equals(app.id).sortBy('order');
  const entries = await db.entries.toArray();
  if (matchableRequirements(requirements).length === 0) throw new Error(t('actions.noMatchableRequirements'));
  if (shareableEntries(entries).length === 0) throw new Error(t('actions.vaultEmpty'));
  const company = await db.companies.get(app.companyId);
  const input = { title: app.title, company: company?.name ?? '', requirements, entries };
  const result = await runAi(matchEvidenceTask(input));
  return { suggestions: toSuggestions(result.data, input), requirements, entries, costText: costText(result.costUsd) };
}
