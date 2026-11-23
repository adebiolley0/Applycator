// A realistic data set for design reviews and the accessibility audit: six applications at
// different stages, with requirements, drafts, interviews, tasks and a small vault.
const day = 86400000;
const iso = (offsetDays) => new Date(Date.now() + offsetDays * day).toISOString();
export const sampleData = {
  companies: [
    { id: 'c1', name: 'Northwind Labs', website: 'https://northwind.example', careersUrl: '', ats: 'greenhouse', boardToken: '', domains: [], notes: 'Climate modelling start-up. Small research team.', createdAt: iso(-30) },
    { id: 'c2', name: 'Halcyon Health', website: '', careersUrl: '', ats: 'lever', boardToken: '', domains: [], notes: '', createdAt: iso(-25) },
    { id: 'c3', name: 'Quill & Co', website: '', careersUrl: '', ats: 'unknown', boardToken: '', domains: [], notes: '', createdAt: iso(-20) },
    { id: 'c4', name: 'Arden Robotics', website: '', careersUrl: '', ats: 'ashby', boardToken: '', domains: [], notes: '', createdAt: iso(-18) },
    { id: 'c5', name: 'Brightwater', website: '', careersUrl: '', ats: 'unknown', boardToken: '', domains: [], notes: '', createdAt: iso(-40) },
  ],
  applications: [
    { id: 'a1', companyId: 'c1', title: 'Research Engineer, Climate Models', jobUrl: 'https://northwind.example/jobs/1', location: 'Berlin', workModel: 'Hybrid', salary: '€85–100k', source: 'Company careers page', priority: 1, excitement: 5, status: 'interviewing', appliedAt: iso(-12), appliedEmail: '', nextAction: 'Prepare system design round', followUpsSent: 0, lastContactAt: iso(-2), posting: { ats: 'greenhouse', url: '', html: '', text: 'Research Engineer\n\nWhat you will do\n- Design and run large-scale experiments\n\nRequirements\n- Strong Python skills\n- Experience with data pipelines', fetchedAt: iso(-13) }, createdAt: iso(-14), updatedAt: iso(-1) },
    { id: 'a2', companyId: 'c2', title: 'Senior Data Engineer', jobUrl: '', location: 'Remote (EU)', workModel: 'Remote', salary: '', source: 'LinkedIn', priority: 2, excitement: 4, status: 'applied', appliedAt: iso(-9), appliedEmail: '', nextAction: '', followUpsSent: 0, lastContactAt: iso(-9), createdAt: iso(-10), updatedAt: iso(-9) },
    { id: 'a3', companyId: 'c3', title: 'Machine Learning Engineer', jobUrl: '', location: 'London', workModel: 'On-site', salary: '£90k', source: 'Referral', priority: 2, excitement: 3, status: 'preparing', deadline: iso(2).slice(0, 10), appliedEmail: '', nextAction: '', followUpsSent: 0, createdAt: iso(-4), updatedAt: iso(-1) },
    { id: 'a4', companyId: 'c4', title: 'Perception Engineer', jobUrl: '', location: 'Munich', workModel: 'Hybrid', salary: '', source: '', priority: 2, excitement: 4, status: 'offer', appliedAt: iso(-30), appliedEmail: '', nextAction: 'Answer by Friday', followUpsSent: 1, lastContactAt: iso(-1), createdAt: iso(-32), updatedAt: iso(-1) },
    { id: 'a5', companyId: 'c1', title: 'Data Scientist', jobUrl: '', location: 'Berlin', workModel: '', salary: '', source: '', priority: 3, excitement: 2, status: 'saved', appliedEmail: '', nextAction: '', followUpsSent: 0, createdAt: iso(-2), updatedAt: iso(-2) },
    { id: 'a6', companyId: 'c5', title: 'Analytics Engineer', jobUrl: '', location: 'Amsterdam', workModel: '', salary: '', source: '', priority: 2, excitement: 3, status: 'rejected', stageReached: 'screening', appliedAt: iso(-35), appliedEmail: '', nextAction: '', followUpsSent: 0, createdAt: iso(-38), updatedAt: iso(-20) },
  ],
  requirements: [
    { id: 'r1', applicationId: 'a1', kind: 'must', text: 'Strong Python skills and experience with scientific computing', section: 'Requirements', strength: 'strong', entryIds: ['e3'], note: '', order: 0 },
    { id: 'r2', applicationId: 'a1', kind: 'must', text: 'Experience building and running data pipelines at scale', section: 'Requirements', strength: 'strong', entryIds: ['e1', 'e2'], note: '', aiReason: 'Led the pipeline migration at Initech.', order: 1 },
    { id: 'r3', applicationId: 'a1', kind: 'must', text: 'Publications at ML venues', section: 'Requirements', strength: 'gap', entryIds: [], note: '', order: 2 },
    { id: 'r4', applicationId: 'a1', kind: 'nice', text: 'Experience with JAX or other array frameworks', section: 'Nice to have', strength: 'weak', entryIds: [], note: '', order: 3 },
    { id: 'r5', applicationId: 'a1', kind: 'responsibility', text: 'Design and run large-scale experiments with research scientists', section: 'What you will do', entryIds: [], note: '', order: 4 },
    { id: 'r6', applicationId: 'a1', kind: 'logistics', text: 'Based in Berlin, three days a week in the office', section: '', entryIds: [], note: '', order: 5 },
  ],
  submitItems: [
    { id: 's1', applicationId: 'a1', kind: 'cv', label: 'CV', required: true, status: 'submitted', content: '', documentId: 'd1', submittedAt: iso(-12), order: 0 },
    { id: 's2', applicationId: 'a1', kind: 'cover_letter', label: 'Cover letter', required: false, status: 'submitted', content: 'Dear hiring team,\n\nI build fast and reliable data pipelines, and for the last three years I have done so for research teams.\n\nAt Initech I led the migration of our batch platform, cutting pipeline latency by 40 percent while the team doubled in size. What draws me to Northwind is the chance to put that experience to work on climate models, where a faster experiment loop directly means better science.\n\nI would be glad to talk about how I could help.\n\nBest regards,\nJane Doe', submittedAt: iso(-12), order: 1 },
    { id: 's3', applicationId: 'a1', kind: 'question', label: 'Why do you want to work at Northwind?', required: true, charLimit: 600, status: 'draft', content: 'Because the work compounds: every hour saved in the experiment loop is an hour of better climate science.', order: 2 },
  ],
  versions: [
    { id: 'v1', itemId: 's2', applicationId: 'a1', name: 'v1 first draft', content: 'Dear hiring team,\n\nI build reliable data pipelines.', note: '', locked: false, createdAt: iso(-13) },
    { id: 'v2', itemId: 's2', applicationId: 'a1', name: 'Submitted', content: 'Dear hiring team,\n\nI build fast and reliable data pipelines.', note: '', locked: true, createdAt: iso(-12) },
  ],
  interviews: [
    { id: 'i1', applicationId: 'a1', type: 'Recruiter screen', at: iso(-6), durationMin: 30, location: 'Video call', interviewers: 'Sam Lee (Talent)', prep: [], questionsAsked: 'Why Northwind?\nWhat are you looking for in a team?', debrief: 'Went well. Next: technical round.', rating: 4, outcome: 'passed', thankYouSent: true, createdAt: iso(-8) },
    { id: 'i2', applicationId: 'a1', type: 'System design', at: iso(1), durationMin: 60, location: 'Video call', interviewers: 'Dr. Ines Wolf', prep: [{ text: 'Review streaming vs batch trade-offs', done: true }, { text: 'Prepare the migration story', done: false }], questionsAsked: '', debrief: '', outcome: 'pending', thankYouSent: false, createdAt: iso(-3) },
  ],
  tasks: [
    { id: 't1', applicationId: 'a1', text: 'Ask Alex for a referral note', due: iso(0).slice(0, 10), done: false, createdAt: iso(-2) },
    { id: 't2', applicationId: 'a3', text: 'Finish the take-home', due: iso(1).slice(0, 10), done: false, createdAt: iso(-2) },
    { id: 't3', applicationId: 'a1', text: 'Send portfolio link', done: true, createdAt: iso(-5) },
  ],
  notes: [{ id: 'n1', applicationId: 'a1', text: 'Team of eight. They ship a model release every quarter.', createdAt: iso(-6) }],
  contacts: [{ id: 'p1', companyId: 'c1', applicationId: 'a1', name: 'Sam Lee', role: 'Talent partner', email: 'sam@northwind.example', linkedin: '', notes: '' }],
  events: [
    { id: 'ev1', applicationId: 'a1', type: 'created', text: 'Application created (read from Greenhouse)', at: iso(-14) },
    { id: 'ev2', applicationId: 'a1', type: 'status', text: 'Status: Preparing → Applied', at: iso(-12) },
    { id: 'ev3', applicationId: 'a1', type: 'interview', text: 'Interview added: Recruiter screen', at: iso(-8) },
    { id: 'ev4', applicationId: 'a1', type: 'status', text: 'Status: Screening → Interviewing', at: iso(-5) },
  ],
  entries: [
    { id: 'e1', type: 'experience', title: 'Senior Data Engineer', body: 'Owned the batch and streaming platform for a 40-person data organisation.', fields: { company: 'Initech', location: 'Berlin', start: '2021-03', end: '' }, tags: ['data', 'leadership'], createdAt: iso(-60), updatedAt: iso(-60) },
    { id: 'e2', type: 'accomplishment', title: 'Cut pipeline latency by 40 percent', body: 'Led the migration from nightly batches to incremental processing.', fields: { metric: '−40% latency', context: 'Initech', date: '2023-06' }, tags: ['pipelines'], createdAt: iso(-60), updatedAt: iso(-60) },
    { id: 'e3', type: 'skill', title: 'Python', body: '', fields: { category: 'Technical', level: 'Expert' }, tags: [], createdAt: iso(-60), updatedAt: iso(-60) },
    { id: 'e4', type: 'skill', title: 'German', body: '', fields: { category: 'Language', level: 'C1' }, tags: [], createdAt: iso(-60), updatedAt: iso(-60) },
    { id: 'e5', type: 'education', title: 'MSc Computer Science', body: '', fields: { school: 'TU Berlin', start: '2016-10', end: '2019-03' }, tags: [], createdAt: iso(-60), updatedAt: iso(-60) },
    { id: 'e6', type: 'logistics', title: 'Notice period', body: '', fields: { value: '3 months' }, tags: [], createdAt: iso(-60), updatedAt: iso(-60) },
  ],
  answers: [{ id: 'q1', question: 'Why do you want to work here?', content: 'I want my work to compound. At {{company}} the {{role}} role sits right where engineering speed turns into better results.', tags: [], createdAt: iso(-50), updatedAt: iso(-50) }],
  inbox: [{ id: 'x1', text: 'Praise from the VP for the migration — write it up as an accomplishment', createdAt: iso(-1) }],
  settings: [{ key: 'profile', value: { name: 'Jane Doe', email: 'jane@example.com', phone: '', address: 'Berlin', links: '' } }],
  local: [{ key: 'localOnly', value: true }],
};

/** Writes the sample data straight into the page's database and reloads the app. */
export async function seedInto(page) {
  await page.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('applycator');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const names = Object.keys(data);
          const tx = db.transaction(names, 'readwrite');
          for (const name of names) for (const row of data[name]) tx.objectStore(name).put(row);
          tx.oncomplete = () => (db.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    sampleData,
  );
  await page.reload();
}
