export type Id = string;

export type AtsKind =
  | 'greenhouse'
  | 'lever'
  | 'ashby'
  | 'workday'
  | 'smartrecruiters'
  | 'workable'
  | 'teamtailor'
  | 'linkedin'
  | 'unknown';

export type Status =
  | 'saved'
  | 'preparing'
  | 'applied'
  | 'screening'
  | 'interviewing'
  | 'offer'
  | 'accepted'
  | 'rejected'
  | 'withdrawn'
  | 'ghosted'
  | 'closed';

export interface Company {
  id: Id;
  name: string;
  website: string;
  careersUrl: string;
  ats: AtsKind;
  boardToken: string;
  domains: string[];
  notes: string;
  createdAt: string;
}

export interface PostingSnapshot {
  ats: AtsKind;
  url: string;
  html: string;
  text: string;
  fetchedAt: string;
}

export interface Application {
  id: Id;
  companyId: Id;
  title: string;
  jobUrl: string;
  location: string;
  workModel: string;
  salary: string;
  source: string;
  priority: 1 | 2 | 3;
  excitement: number;
  status: Status;
  /** For rejected / ghosted / withdrawn: the stage the application had reached. */
  stageReached?: Status;
  deadline?: string;
  appliedAt?: string;
  appliedEmail: string;
  nextAction: string;
  followUpsSent: number;
  lastContactAt?: string;
  posting?: PostingSnapshot;
  createdAt: string;
  updatedAt: string;
}

export type RequirementKind = 'must' | 'nice' | 'responsibility' | 'logistics' | 'ignore';
export type Strength = 'strong' | 'weak' | 'gap';

export interface Requirement {
  id: Id;
  applicationId: Id;
  kind: RequirementKind;
  text: string;
  section: string;
  strength?: Strength;
  entryIds: Id[];
  note: string;
  /** Why the AI suggested this rating (shown under the requirement). */
  aiReason?: string;
  order: number;
}

export type SubmitKind = 'cv' | 'cover_letter' | 'question' | 'file' | 'other';
export type SubmitStatus = 'todo' | 'draft' | 'ready' | 'submitted';

/** How a question is answered on the company's form. */
export type FormInput = 'text' | 'longtext' | 'single' | 'multi' | 'boolean' | 'file';

export interface SubmitItem {
  id: Id;
  applicationId: Id;
  kind: SubmitKind;
  label: string;
  required: boolean;
  /** The form's own instructions for this question. */
  prompt?: string;
  /** Where this item goes on the company's form, so it can be filled in for the person. */
  fieldKey?: string;
  input?: FormInput;
  /** The choices a pick-from-a-list question offers, as written on the form. */
  options?: string[];
  /** The chosen option(s) for such a question. */
  answer?: string[];
  charLimit?: number;
  wordLimit?: number;
  status: SubmitStatus;
  /** Current working text (cover letter / answer). */
  content: string;
  /** For CV / file items: the vault document that was sent. */
  documentId?: Id;
  submittedAt?: string;
  order: number;
}

export interface DraftVersion {
  id: Id;
  itemId: Id;
  applicationId: Id;
  name: string;
  content: string;
  note: string;
  /** Locked versions are snapshots of what was actually submitted. */
  locked: boolean;
  createdAt: string;
}

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export type InterviewOutcome = 'pending' | 'passed' | 'rejected';

export interface Interview {
  id: Id;
  applicationId: Id;
  type: string;
  at?: string;
  durationMin?: number;
  location: string;
  interviewers: string;
  prep: ChecklistItem[];
  /** One question per line. */
  questionsAsked: string;
  debrief: string;
  rating?: number;
  outcome: InterviewOutcome;
  thankYouSent: boolean;
  createdAt: string;
}

export interface Contact {
  id: Id;
  companyId: Id;
  applicationId?: Id;
  name: string;
  role: string;
  email: string;
  linkedin: string;
  notes: string;
}

export interface Task {
  id: Id;
  applicationId: Id;
  text: string;
  due?: string;
  done: boolean;
  createdAt: string;
}

export interface Note {
  id: Id;
  applicationId: Id;
  text: string;
  createdAt: string;
}

/** Size and type of a record's file. Synced with the record; the file itself travels separately. */
export interface FileInfo {
  size: number;
  type: string;
}

export interface Resource {
  id: Id;
  applicationId: Id;
  kind: 'url' | 'file';
  label: string;
  value: string;
  /** Missing while the file is still being downloaded from another device. */
  blob?: Blob;
  _file?: FileInfo;
  createdAt: string;
}

export interface TimelineEvent {
  id: Id;
  applicationId: Id;
  type: string;
  text: string;
  at: string;
}

export type EntryType =
  | 'experience'
  | 'accomplishment'
  | 'project'
  | 'skill'
  | 'education'
  | 'award'
  | 'publication'
  | 'certification'
  | 'story'
  | 'logistics';

export interface VaultEntry {
  id: Id;
  type: EntryType;
  title: string;
  body: string;
  fields: Record<string, string>;
  tags: string[];
  sourceDocId?: Id;
  createdAt: string;
  updatedAt: string;
}

export type DocKind = 'cv' | 'cover_letter' | 'diploma' | 'certificate' | 'reference' | 'other';

export interface VaultDocument {
  id: Id;
  name: string;
  kind: DocKind;
  mime: string;
  /** Missing while the file is still being downloaded from another device. */
  blob?: Blob;
  _file?: FileInfo;
  text: string;
  createdAt: string;
}

export interface Answer {
  id: Id;
  question: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface InboxItem {
  id: Id;
  text: string;
  createdAt: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
}

export interface Profile {
  name: string;
  email: string;
  phone: string;
  address: string;
  links: string;
}

import type { AiSettings } from '../ai/types';

export interface Settings {
  profile: Profile;
  ai: AiSettings;
  followUpDays: number[];
  ghostDays: number;
  templates: EmailTemplate[];
}

export interface AiUsageRecord {
  id: Id;
  task: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd?: number;
  at: string;
}
