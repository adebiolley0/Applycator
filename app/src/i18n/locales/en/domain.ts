import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  // Application statuses (docs/I18N.md, "Statuses": use exactly these words everywhere).
  statusSaved: 'Saved',
  statusPreparing: 'Preparing',
  statusApplied: 'Applied',
  statusScreening: 'Screening',
  statusInterviewing: 'Interviewing',
  statusOffer: 'Offer',
  statusAccepted: 'Accepted',
  statusRejected: 'Rejected',
  statusWithdrawn: 'Withdrawn',
  statusGhosted: 'Ghosted',
  statusClosed: 'Closed (posting removed)',

  // Kinds of requirement.
  reqMust: 'Must-have',
  reqNice: 'Nice-to-have',
  reqResponsibility: 'Responsibility',
  reqLogistics: 'Logistics',
  reqIgnored: 'Ignored',

  // Things to submit with an application, and documents in the vault.
  kindCv: 'CV',
  kindCoverLetter: 'Cover letter',
  kindFormQuestion: 'Form question',
  kindFile: 'File',
  kindOther: 'Other',
  kindDiploma: 'Diploma',
  kindCertificate: 'Certificate',
  kindReference: 'Reference',

  // Progress of an item to submit.
  submitTodo: 'To do',
  submitDraft: 'Draft',
  submitReady: 'Ready',
  submitSubmitted: 'Submitted',

  // Interview types (stored in English, shown translated).
  interviewRecruiterScreen: 'Recruiter screen',
  interviewHiringManager: 'Hiring manager',
  interviewTechnicalCoding: 'Technical (coding)',
  interviewTechnicalDomain: 'Technical (domain)',
  interviewSystemDesign: 'System design',
  interviewTakeHome: 'Take-home',
  interviewPresentation: 'Presentation',
  interviewBehavioural: 'Behavioural',
  interviewTeamFit: 'Team fit',
  interviewOnsite: 'Onsite / loop',
  interviewReferenceCheck: 'Reference check',
  interviewOther: 'Other',

  // Fields shared by several kinds of vault entry.
  fieldTitle: 'Title',
  fieldName: 'Name',
  fieldDescription: 'Description',
  fieldNotes: 'Notes',
  fieldStart: 'Start',
  fieldEnd: 'End',
  fieldDate: 'Date',
  fieldLink: 'Link',
  fieldIssuer: 'Issuer',

  // Kinds of vault entry, with their fields.
  experience: 'Experience',
  experiencePlural: 'Experience',
  experienceTitle: 'Role',
  experienceCompany: 'Company',
  experienceLocation: 'Location',
  experienceEnd: 'End (empty = current)',

  accomplishment: 'Accomplishment',
  accomplishmentPlural: 'Accomplishments',
  accomplishmentBody: 'What you did (situation, action)',
  accomplishmentResult: 'Result',
  accomplishmentMetric: 'Metric (e.g. −40% latency)',
  accomplishmentContext: 'Where (job / project)',
  accomplishmentDate: 'When',

  project: 'Project',
  projectPlural: 'Projects',
  projectRole: 'Your role',
  projectTech: 'Tech / methods',

  skill: 'Skill',
  skillPlural: 'Skills',
  skillBody: 'Evidence / notes',
  skillCategory: 'Category (technical, language, soft…)',
  skillLevel: 'Level',

  education: 'Education',
  educationPlural: 'Education',
  educationTitle: 'Degree',
  educationBody: 'Notes (thesis, courses…)',
  educationField: 'Field',
  educationSchool: 'School',
  educationGrade: 'Grade',

  award: 'Award',
  awardPlural: 'Awards',

  publication: 'Publication / talk',
  publicationPlural: 'Publications & talks',
  publicationBody: 'Summary',
  publicationVenue: 'Venue',
  publicationCoauthors: 'Co-authors',

  certification: 'Certification',
  certificationPlural: 'Certifications',
  certificationExpiry: 'Expiry',
  certificationLink: 'Credential link',

  story: 'Story',
  storyPlural: 'Stories (about me)',

  logistics: 'Logistics',
  logisticsPlural: 'Logistics',
  logisticsTitle: 'Item (e.g. Work authorisation)',
  logisticsBody: 'Details',
  logisticsValue: 'Value',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  same: {
    // "File" is the everyday Italian word for a computer file.
    kindFile: ['it'],
    // "Diploma" is the Dutch and Italian word too.
    kindDiploma: ['nl', 'it'],
    // The same word in French.
    fieldDescription: ['fr'],
    fieldDate: ['fr'],
    fieldNotes: ['fr'],
    certification: ['fr'],
    certificationPlural: ['fr'],
    // "Name" is the German word.
    fieldName: ['de'],
    // "Link" is the everyday word in German, Dutch and Italian.
    fieldLink: ['de', 'nl', 'it'],
    // "Project" is the Dutch word.
    project: ['nl'],
  },
};
