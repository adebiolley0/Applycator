import type { DocKind, EntryType, RequirementKind, Status, SubmitKind, SubmitStatus } from './types';
import { formatTag, t, type MessageKey } from '../i18n';

// Labels are getters, so they are looked up in the current language each time they are read
// (never at import time), and existing `x.label` reads follow the language.

/** `{ id, label }` with the label read in the current language, plus any other (fixed) properties. */
function labelled<I extends string, X extends object = object>(id: I, key: MessageKey, extra?: X): { id: I; readonly label: string } & X {
  const item = { id, ...extra } as { id: I } & X;
  return Object.defineProperty(item, 'label', { get: () => t(key), enumerable: true }) as { id: I; readonly label: string } & X;
}

export const STATUSES: { id: Status; readonly label: string; closed: boolean }[] = [
  labelled('saved', 'domain.statusSaved', { closed: false }),
  labelled('preparing', 'domain.statusPreparing', { closed: false }),
  labelled('applied', 'domain.statusApplied', { closed: false }),
  labelled('screening', 'domain.statusScreening', { closed: false }),
  labelled('interviewing', 'domain.statusInterviewing', { closed: false }),
  labelled('offer', 'domain.statusOffer', { closed: false }),
  labelled('accepted', 'domain.statusAccepted', { closed: true }),
  labelled('rejected', 'domain.statusRejected', { closed: true }),
  labelled('withdrawn', 'domain.statusWithdrawn', { closed: true }),
  labelled('ghosted', 'domain.statusGhosted', { closed: true }),
  labelled('closed', 'domain.statusClosed', { closed: true }),
];

export const statusLabel = (s: Status) => STATUSES.find((x) => x.id === s)?.label ?? s;
export const isClosed = (s: Status) => STATUSES.find((x) => x.id === s)?.closed ?? false;
export const ACTIVE_STATUSES = STATUSES.filter((s) => !s.closed).map((s) => s.id);
/** Statuses where we are waiting for the company to answer. */
export const WAITING_STATUSES: Status[] = ['applied', 'screening', 'interviewing'];

export const REQ_KINDS: { id: RequirementKind; readonly label: string }[] = [
  labelled('must', 'domain.reqMust'),
  labelled('nice', 'domain.reqNice'),
  labelled('responsibility', 'domain.reqResponsibility'),
  labelled('logistics', 'domain.reqLogistics'),
  labelled('ignore', 'domain.reqIgnored'),
];

export const SUBMIT_KINDS: { id: SubmitKind; readonly label: string; text: boolean }[] = [
  labelled('cv', 'domain.kindCv', { text: false }),
  labelled('cover_letter', 'domain.kindCoverLetter', { text: true }),
  labelled('question', 'domain.kindFormQuestion', { text: true }),
  labelled('file', 'domain.kindFile', { text: false }),
  labelled('other', 'domain.kindOther', { text: false }),
];
export const isTextItem = (k: SubmitKind) => SUBMIT_KINDS.find((x) => x.id === k)?.text ?? false;

export const SUBMIT_STATUSES: { id: SubmitStatus; readonly label: string }[] = [
  labelled('todo', 'domain.submitTodo'),
  labelled('draft', 'domain.submitDraft'),
  labelled('ready', 'domain.submitReady'),
  labelled('submitted', 'domain.submitSubmitted'),
];

export const DOC_KINDS: { id: DocKind; readonly label: string }[] = [
  labelled('cv', 'domain.kindCv'),
  labelled('cover_letter', 'domain.kindCoverLetter'),
  labelled('diploma', 'domain.kindDiploma'),
  labelled('certificate', 'domain.kindCertificate'),
  labelled('reference', 'domain.kindReference'),
  labelled('other', 'domain.kindOther'),
];

/** Interview types by their stored (English) name, with the message that translates each. */
const INTERVIEW_TYPE_KEYS: [string, MessageKey][] = [
  ['Recruiter screen', 'domain.interviewRecruiterScreen'], // i18n-ignore: stored value
  ['Hiring manager', 'domain.interviewHiringManager'], // i18n-ignore: stored value
  ['Technical (coding)', 'domain.interviewTechnicalCoding'], // i18n-ignore: stored value
  ['Technical (domain)', 'domain.interviewTechnicalDomain'], // i18n-ignore: stored value
  ['System design', 'domain.interviewSystemDesign'], // i18n-ignore: stored value
  ['Take-home', 'domain.interviewTakeHome'], // i18n-ignore: stored value
  ['Presentation', 'domain.interviewPresentation'], // i18n-ignore: stored value
  ['Behavioural', 'domain.interviewBehavioural'], // i18n-ignore: stored value
  ['Team fit', 'domain.interviewTeamFit'], // i18n-ignore: stored value
  ['Onsite / loop', 'domain.interviewOnsite'], // i18n-ignore: stored value
  ['Reference check', 'domain.interviewReferenceCheck'], // i18n-ignore: stored value
  ['Other', 'domain.interviewOther'], // i18n-ignore: stored value
];
const INTERVIEW_TYPE_KEY = new Map(INTERVIEW_TYPE_KEYS);

/** The interview types, by their English names: these are stored in the data. Show them with interviewTypeLabel(). */
export const INTERVIEW_TYPES: string[] = INTERVIEW_TYPE_KEYS.map(([name]) => name);

/**
 * The interview type as shown to the person. Interviews store the English name of their type
 * (it is data, shared between devices that may use different languages); this translates it.
 * A type the person typed in themselves is shown as typed.
 */
export const interviewTypeLabel = (type: string): string => {
  const key = INTERVIEW_TYPE_KEY.get(type);
  return key ? t(key) : type;
};

export interface FieldDef {
  key: string;
  readonly label: string;
  type?: 'text' | 'date' | 'month' | 'url' | 'textarea';
}

const field = (key: string, label: MessageKey, type?: FieldDef['type']): FieldDef => ({
  key,
  get label() {
    return t(label);
  },
  ...(type ? { type } : {}),
});

interface EntryTypeDef {
  readonly label: string;
  readonly plural: string;
  readonly titleLabel: string;
  readonly bodyLabel: string;
  fields: FieldDef[];
}

const entryType = (label: MessageKey, plural: MessageKey, titleLabel: MessageKey, bodyLabel: MessageKey, fields: FieldDef[]): EntryTypeDef => ({
  get label() {
    return t(label);
  },
  get plural() {
    return t(plural);
  },
  get titleLabel() {
    return t(titleLabel);
  },
  get bodyLabel() {
    return t(bodyLabel);
  },
  fields,
});

export const ENTRY_TYPES: Record<EntryType, EntryTypeDef> = {
  experience: entryType('domain.experience', 'domain.experiencePlural', 'domain.experienceTitle', 'domain.fieldDescription', [
    field('company', 'domain.experienceCompany'),
    field('location', 'domain.experienceLocation'),
    field('start', 'domain.fieldStart', 'month'),
    field('end', 'domain.experienceEnd', 'month'),
  ]),
  accomplishment: entryType('domain.accomplishment', 'domain.accomplishmentPlural', 'domain.fieldTitle', 'domain.accomplishmentBody', [
    field('result', 'domain.accomplishmentResult', 'textarea'),
    field('metric', 'domain.accomplishmentMetric'),
    field('context', 'domain.accomplishmentContext'),
    field('date', 'domain.accomplishmentDate', 'month'),
  ]),
  project: entryType('domain.project', 'domain.projectPlural', 'domain.fieldName', 'domain.fieldDescription', [
    field('role', 'domain.projectRole'),
    field('tech', 'domain.projectTech'),
    field('link', 'domain.fieldLink', 'url'),
    field('start', 'domain.fieldStart', 'month'),
    field('end', 'domain.fieldEnd', 'month'),
  ]),
  skill: entryType('domain.skill', 'domain.skillPlural', 'domain.skill', 'domain.skillBody', [
    field('category', 'domain.skillCategory'),
    field('level', 'domain.skillLevel'),
  ]),
  education: entryType('domain.education', 'domain.educationPlural', 'domain.educationTitle', 'domain.educationBody', [
    field('field', 'domain.educationField'),
    field('school', 'domain.educationSchool'),
    field('start', 'domain.fieldStart', 'month'),
    field('end', 'domain.fieldEnd', 'month'),
    field('grade', 'domain.educationGrade'),
  ]),
  award: entryType('domain.award', 'domain.awardPlural', 'domain.fieldName', 'domain.fieldDescription', [
    field('issuer', 'domain.fieldIssuer'),
    field('date', 'domain.fieldDate', 'month'),
  ]),
  publication: entryType('domain.publication', 'domain.publicationPlural', 'domain.fieldTitle', 'domain.publicationBody', [
    field('venue', 'domain.publicationVenue'),
    field('date', 'domain.fieldDate', 'month'),
    field('coauthors', 'domain.publicationCoauthors'),
    field('link', 'domain.fieldLink', 'url'),
  ]),
  certification: entryType('domain.certification', 'domain.certificationPlural', 'domain.fieldName', 'domain.fieldNotes', [
    field('issuer', 'domain.fieldIssuer'),
    field('date', 'domain.fieldDate', 'month'),
    field('expiry', 'domain.certificationExpiry', 'month'),
    field('link', 'domain.certificationLink', 'url'),
  ]),
  story: entryType('domain.story', 'domain.storyPlural', 'domain.fieldTitle', 'domain.story', []),
  logistics: entryType('domain.logistics', 'domain.logisticsPlural', 'domain.logisticsTitle', 'domain.logisticsBody', [
    field('value', 'domain.logisticsValue'),
  ]),
};

export const ENTRY_TYPE_ORDER = Object.keys(ENTRY_TYPES) as EntryType[];

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const nowIso = () => new Date().toISOString();

export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export function fmtDate(iso?: string, withTime = false): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toLocaleDateString(formatTag(), { day: 'numeric', month: 'short', year: 'numeric' });
  if (!withTime) return date;
  return `${date}, ${d.toLocaleTimeString(formatTag(), { hour: '2-digit', minute: '2-digit' })}`;
}

/** Whole days from a to b (b − a), comparing calendar days in local time. */
export function daysBetween(a: Date | string, b: Date | string): number {
  const da = new Date(a);
  const dbb = new Date(b);
  const ua = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate());
  const ub = Date.UTC(dbb.getFullYear(), dbb.getMonth(), dbb.getDate());
  return Math.round((ub - ua) / 86400000);
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-');
