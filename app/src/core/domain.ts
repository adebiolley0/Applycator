import type { DocKind, EntryType, RequirementKind, Status, SubmitKind, SubmitStatus } from './types';
import { formatTag } from '../i18n';

export const STATUSES: { id: Status; label: string; closed: boolean }[] = [
  { id: 'saved', label: 'Saved', closed: false },
  { id: 'preparing', label: 'Preparing', closed: false },
  { id: 'applied', label: 'Applied', closed: false },
  { id: 'screening', label: 'Screening', closed: false },
  { id: 'interviewing', label: 'Interviewing', closed: false },
  { id: 'offer', label: 'Offer', closed: false },
  { id: 'accepted', label: 'Accepted', closed: true },
  { id: 'rejected', label: 'Rejected', closed: true },
  { id: 'withdrawn', label: 'Withdrawn', closed: true },
  { id: 'ghosted', label: 'Ghosted', closed: true },
  { id: 'closed', label: 'Closed (posting removed)', closed: true },
];

export const statusLabel = (s: Status) => STATUSES.find((x) => x.id === s)?.label ?? s;
export const isClosed = (s: Status) => STATUSES.find((x) => x.id === s)?.closed ?? false;
export const ACTIVE_STATUSES = STATUSES.filter((s) => !s.closed).map((s) => s.id);
/** Statuses where we are waiting for the company to answer. */
export const WAITING_STATUSES: Status[] = ['applied', 'screening', 'interviewing'];

export const REQ_KINDS: { id: RequirementKind; label: string }[] = [
  { id: 'must', label: 'Must-have' },
  { id: 'nice', label: 'Nice-to-have' },
  { id: 'responsibility', label: 'Responsibility' },
  { id: 'logistics', label: 'Logistics' },
  { id: 'ignore', label: 'Ignored' },
];

export const SUBMIT_KINDS: { id: SubmitKind; label: string; text: boolean }[] = [
  { id: 'cv', label: 'CV', text: false },
  { id: 'cover_letter', label: 'Cover letter', text: true },
  { id: 'question', label: 'Form question', text: true },
  { id: 'file', label: 'File', text: false },
  { id: 'other', label: 'Other', text: false },
];
export const isTextItem = (k: SubmitKind) => SUBMIT_KINDS.find((x) => x.id === k)?.text ?? false;

export const SUBMIT_STATUSES: { id: SubmitStatus; label: string }[] = [
  { id: 'todo', label: 'To do' },
  { id: 'draft', label: 'Draft' },
  { id: 'ready', label: 'Ready' },
  { id: 'submitted', label: 'Submitted' },
];

export const DOC_KINDS: { id: DocKind; label: string }[] = [
  { id: 'cv', label: 'CV' },
  { id: 'cover_letter', label: 'Cover letter' },
  { id: 'diploma', label: 'Diploma' },
  { id: 'certificate', label: 'Certificate' },
  { id: 'reference', label: 'Reference' },
  { id: 'other', label: 'Other' },
];

export const INTERVIEW_TYPES = [
  'Recruiter screen',
  'Hiring manager',
  'Technical (coding)',
  'Technical (domain)',
  'System design',
  'Take-home',
  'Presentation',
  'Behavioural',
  'Team fit',
  'Onsite / loop',
  'Reference check',
  'Other',
];

/**
 * The interview type as shown to the person. Interviews store the English name of their type
 * (it is data, shared between devices that may use different languages); this translates it.
 * A type the person typed in themselves is shown as typed.
 */
export const interviewTypeLabel = (type: string): string => type;

export interface FieldDef {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'month' | 'url' | 'textarea';
}

export const ENTRY_TYPES: Record<
  EntryType,
  { label: string; plural: string; titleLabel: string; bodyLabel: string; fields: FieldDef[] }
> = {
  experience: {
    label: 'Experience',
    plural: 'Experience',
    titleLabel: 'Role',
    bodyLabel: 'Description',
    fields: [
      { key: 'company', label: 'Company' },
      { key: 'location', label: 'Location' },
      { key: 'start', label: 'Start', type: 'month' },
      { key: 'end', label: 'End (empty = current)', type: 'month' },
    ],
  },
  accomplishment: {
    label: 'Accomplishment',
    plural: 'Accomplishments',
    titleLabel: 'Title',
    bodyLabel: 'What you did (situation, action)',
    fields: [
      { key: 'result', label: 'Result', type: 'textarea' },
      { key: 'metric', label: 'Metric (e.g. −40% latency)' },
      { key: 'context', label: 'Where (job / project)' },
      { key: 'date', label: 'When', type: 'month' },
    ],
  },
  project: {
    label: 'Project',
    plural: 'Projects',
    titleLabel: 'Name',
    bodyLabel: 'Description',
    fields: [
      { key: 'role', label: 'Your role' },
      { key: 'tech', label: 'Tech / methods' },
      { key: 'link', label: 'Link', type: 'url' },
      { key: 'start', label: 'Start', type: 'month' },
      { key: 'end', label: 'End', type: 'month' },
    ],
  },
  skill: {
    label: 'Skill',
    plural: 'Skills',
    titleLabel: 'Skill',
    bodyLabel: 'Evidence / notes',
    fields: [
      { key: 'category', label: 'Category (technical, language, soft…)' },
      { key: 'level', label: 'Level' },
    ],
  },
  education: {
    label: 'Education',
    plural: 'Education',
    titleLabel: 'Degree',
    bodyLabel: 'Notes (thesis, courses…)',
    fields: [
      { key: 'field', label: 'Field' },
      { key: 'school', label: 'School' },
      { key: 'start', label: 'Start', type: 'month' },
      { key: 'end', label: 'End', type: 'month' },
      { key: 'grade', label: 'Grade' },
    ],
  },
  award: {
    label: 'Award',
    plural: 'Awards',
    titleLabel: 'Name',
    bodyLabel: 'Description',
    fields: [
      { key: 'issuer', label: 'Issuer' },
      { key: 'date', label: 'Date', type: 'month' },
    ],
  },
  publication: {
    label: 'Publication / talk',
    plural: 'Publications & talks',
    titleLabel: 'Title',
    bodyLabel: 'Summary',
    fields: [
      { key: 'venue', label: 'Venue' },
      { key: 'date', label: 'Date', type: 'month' },
      { key: 'coauthors', label: 'Co-authors' },
      { key: 'link', label: 'Link', type: 'url' },
    ],
  },
  certification: {
    label: 'Certification',
    plural: 'Certifications',
    titleLabel: 'Name',
    bodyLabel: 'Notes',
    fields: [
      { key: 'issuer', label: 'Issuer' },
      { key: 'date', label: 'Date', type: 'month' },
      { key: 'expiry', label: 'Expiry', type: 'month' },
      { key: 'link', label: 'Credential link', type: 'url' },
    ],
  },
  story: {
    label: 'Story',
    plural: 'Stories (about me)',
    titleLabel: 'Title',
    bodyLabel: 'Story',
    fields: [],
  },
  logistics: {
    label: 'Logistics',
    plural: 'Logistics',
    titleLabel: 'Item (e.g. Work authorisation)',
    bodyLabel: 'Details',
    fields: [{ key: 'value', label: 'Value' }],
  },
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
