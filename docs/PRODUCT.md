# Applycator: Product Spec

## 1. Vision

Applying for a job means going through the same steps over and over: read the posting, work out what they want, find the matching proof in your past, rewrite the CV, write a cover letter, fill in a form, prepare interviews, follow up, and keep track of all of it across dozens of companies.

Applycator turns this into one place and one flow:

> **Company → job → requirements → your evidence → documents → apply → interviews → outcome.**

### Product strategy: standalone first, AI second

1. **Phase 1: a great standalone tool (no AI).** The vault, application kickstart, requirements, tracking, interviews, notes, reminders. It has to be worth using every day on its own.
2. **Phase 2: AI assist.** AI fills in what you currently do by hand: extracting entries, classifying requirements, matching evidence, suggesting edits.
3. **Phase 3: Proactive AI.** AI acts without being asked: email triage, follow-up nudges, interview prep briefs, gap questions.

Every AI feature in Phase 2–3 **automates a manual feature that already exists in Phase 1**. The AI never introduces a workflow you can't also do by hand.

### Principles

1. **Everything you've done is stored once.** Facts live in the vault; documents reuse them.
2. **You stay in control of text.** Documents are edited in a normal editor. AI suggestions (Phase 2) appear as inline suggestions (like "suggesting mode" in a word processor) that you accept, reject, or rewrite. You can always edit freely.
3. **No made-up claims** (Phase 2). AI-written content links to vault entries; if there's no source, the AI asks instead of inventing.
4. **Yours, on every device.** The app works from the device's own copy, also offline. An account keeps your phone, tablet and computer in step through Applycator's own backend; without one, everything stays on the one device (see ARCHITECTURE.md).
5. **Fast capture on the phone.** Share sheet, quick notes, few taps.

---

## 2. Core concepts

### 2.1 Vault

**a) Documents**: original files kept as uploaded: CV PDFs (any tool; version history), past cover letters, diplomas, certificates, references, transcripts, portfolio.

**b) Entries**: structured facts, one form per type:

| Type | Fields (main) |
|---|---|
| Experience | Role, company, location, start/end, description |
| Accomplishment | Title, situation, action, result, metric, linked experience/project |
| Project | Name, description, role, tech, link, dates |
| Skill | Name, category (technical / language / soft), level, linked evidence |
| Education | Degree, field, school, dates, grade, thesis |
| Award / Honour | Name, issuer, date, description |
| Publication / Talk | Title, venue, date, co-authors, link |
| Certification | Name, issuer, date, expiry, credential link |
| Story | Free-form "about me" (motivation, values, career goals, challenges), useful for "why" questions and behavioural interviews |
| Logistics | Work authorisation, notice period, salary expectations, relocation, links (LinkedIn, GitHub, site) |

Every entry has tags, dates, links to other entries, and **sources** (which document it came from).

**c) Answer bank**: reusable answers to common application questions ("Why do you want to work here?", "Describe a conflict…", "Visa status?"). Each answer has variants, a character count, links to the entries it uses, and placeholders like `{{company}}` and `{{role}}`. Each time you write a good answer in an application, you can save it back to the bank in one tap.

**Getting data in (Phase 1, manual but fast):**

- **CV import helper:** upload a PDF → its text is extracted locally and shown next to an empty entry form. Select text → "Create entry from selection" (type picked by you). Turns a CV into entries in about 15 minutes, without AI.
- **Quick capture** (phone): a one-line note goes to an *Inbox*; you turn it into a proper entry later.
- **Share to Applycator:** certificate PDFs, award emails, links → become documents or Inbox items.
- Manual forms.

### 2.2 Company

Created from **company name / website + careers page** (or detected from a job link, then confirmed).

- Name, website, careers URL, detected **ATS**, domains, logo
- Notes: what they do, mission, products, why you're interested, culture, news
- Contacts (recruiters, employees, referrers)
- All applications to this company (with history: "Applied 2025-03, rejected at screening")

### 2.3 Application (works like a folder)

| Tab | Contents |
|---|---|
| **Overview** | Role, company, location, work model, salary range, source (where you found it), priority, excitement (1–5), status, key dates, next action |
| **Posting** | Archived copy (text + original), fetched date, link |
| **Requirements** | Checklist: must-have / nice-to-have / responsibility / logistics. Each can link to vault entries (your evidence) and be marked strong / weak / gap |
| **To submit** | Required inputs: CV, cover letter, form questions (with character limits), files, references, assessments; each with status (todo / drafted / done) and deadline |
| **Documents** | Cover letter and answers (writing workspace, see 2.4), **which CV version you sent**, other files sent |
| **Interviews** | All rounds (see 2.5) |
| **Contacts** | People involved in this application |
| **Tasks** | Your own to-dos with due dates ("ask Alex for referral", "finish take-home") |
| **Notes** | Free notes, dated |
| **Resources** | Any files, links, notes (the "folder") |
| **Timeline** | Automatic history: created, status changes, interviews, emails sent, notes |

**Status pipeline** (editable list):
`Saved → Preparing → Applied → Screening → Interviewing → Offer → Accepted`, plus end states `Rejected` (with stage reached), `Withdrawn`, `Ghosted`, `Closed (posting removed)`.

- **Accepted closes the application**, just like the other end states: it leaves the active pipeline, stops reminders, and becomes read-mostly (still searchable and reusable).
- On Accepted, the app offers to go through your other active applications (withdraw them, with a polite withdrawal email template).

### 2.4 Writing workspace (core feature)

Applycator must be **the** place to draft and refine everything you submit as text: cover letters, form answers, short motivation statements, recruiter messages. Not a plain text box, but a workspace built for this job.

Every text item in "To submit" (cover letter, each form question) opens in the workspace:

**Editor**

- Clean editor with light formatting (paragraphs, bold/italic, bullet lists); plain-text mode for forms that strip formatting
- **Live length counter** against the limit (characters *and* words; turns amber near the limit, red over it). Limit taken from the ATS question or entered by hand
- Autosave; no "save" button
- Phone spell-check works; focus mode (hides everything except the text)

**Context panel** (beside the editor on wide screens, a drawer on the phone)

- The question / prompt itself, pinned on top
- The posting text and your requirements list, with links to the evidence you attached
- Vault search: insert or reference an entry
- **Answer bank**: insert an existing answer (placeholders filled in)
- **Past answers to similar questions** from your other applications (search by question text)

**Iterating**

- **Versions:** save a named version at any point ("v2, shorter", "more technical"); restore any version
- **Compare** two versions side by side, with differences highlighted
- Notes on a version ("Alex said the opening is too generic")
- Status per item: `Draft → Ready → Submitted`. At **Submitted**, a locked snapshot is kept: what you actually sent, as sent, with date. Later edits create a new version and never change the snapshot
- **Save to answer bank** (as a new answer or a new variant of an existing one)

**Getting text out**

- Copy to clipboard in one tap (plain text, matching what the form expects)
- Export a cover letter as PDF / DOCX / TXT (a simple, clean letter layout with your name and contact details)
- Share sheet (to email, to a messaging app, to Drive)

**Phase 2 additions** (AI, later): inline suggestions in the same editor (accept / reject / edit), "shorten to fit the limit", "check against requirements", "which claims have no source?". Manual editing always stays first-class.

### 2.5 Interviews

Each round is a record:

| Field | Examples |
|---|---|
| Type | Recruiter screen, hiring manager, technical (coding), technical (domain/ML/research), system design, take-home, presentation, behavioural, team fit, onsite/loop, reference check |
| Schedule | Date/time, duration, timezone, location / video link, added to phone calendar |
| People | Interviewers (linked to contacts), their roles, LinkedIn |
| Prep | Checklist (topics to review, stories to prepare, questions to ask them), linked vault entries/stories, links |
| Technical details | Platform (e.g. shared coding pad, take-home repo), language, topics, **questions asked**, your solution notes |
| Take-home | Brief, deadline, time spent, submission link/file |
| Debrief | What went well / badly, questions asked, self-rating (1–5), follow-up promised |
| Outcome | Passed / rejected / pending, feedback received |
| Thank-you | Sent? (template, see 2.6) |

**Interview question log:** questions asked across all interviews are collected in one searchable list (by company, type, topic), so you can prepare for the next ones.

### 2.6 Communication (Phase 1, no AI)

- **Email templates** with placeholders filled from the application: follow-up after applying, thank-you after an interview, asking for feedback, accepting or declining. **Open in mail app** with recipient, subject and body pre-filled.
- Sent messages are logged on the timeline (manual "mark as sent").
- Email routing/ingestion: Phase 3 (see EMAIL.md).

### 2.7 Reminders & "Needs attention"

Rule-based, configurable reminders (local notifications):

- Deadline approaching (3 days / 1 day)
- Follow up after N days without a reply (default 7, then 14)
- Interview tomorrow → prep checklist; interview today → reminder 1h before
- After an interview → write the debrief + send thank-you
- No activity for 30 days → mark Ghosted?
- Task due dates

**Needs attention** strip at the top of the Applications screen: overdue / today / upcoming items (deadlines, follow-ups, interviews, tasks), each linking to its application. Collapsible.

### 2.8 Navigation

Three places, the same on every device. On phones they sit in a floating dock at the bottom together with the screen's main action; on wide screens in a sidebar, which also shows Search, Insights and the account with its sync state.

| Place | Contains |
|---|---|
| **Applications** (home) | Pipeline counts · "Needs attention" · list / board / companies with filters · **New application** |
| **Vault** | Entries (by type) · Documents · Answer bank · Inbox (quick captures) |
| **Settings** | Account and sync · About you · Reminders · Email templates · AI · This device |

- **Interviews live inside each application** (Interviews tab); there is no separate Interviews screen. The cross-application interview question log is reachable from search.
- Search and Insights: icons in the top bar on phones, sidebar entries on wide screens.
- The look is Applycator's own on all three platforms ([DESIGN.md](DESIGN.md)).
- Later: share sheet → "New application" or "Add to vault".

### 2.9 Overview & insights

- Pipeline board (columns by status) and list view with filters/sort (status, priority, company, date, tag)
- Calendar view (interviews, deadlines, follow-ups)
- Simple stats: applications per week, funnel by stage, response rate, time to first response, outcome by CV version / by source
- Global search across vault, applications, notes, interview questions (full-text)

### 2.10 Account and sync

An account is optional. It exists for one reason: **the same data on all your devices**, and a copy that survives a lost phone.

| | |
|---|---|
| **Getting in** | Email + password (the address is confirmed with a code, entered on the device that asked for the account), or "Continue with Google" for Gmail and Google Workspace addresses. Forgot password → a code by email |
| **First device** | What is already on the device is added to the new account. Nothing is lost by signing up late |
| **Next device** | Sign in; everything arrives, including uploaded documents. From then on a change made on one device shows on the others within a second or two |
| **Offline** | Keep working. Changes wait on the device and are sent when the connection returns. A small indicator says *In sync*, *Syncing…* or *Offline*, and how many changes are waiting |
| **Edited in two places** | Different fields of the same thing: both edits are kept. The same text (a letter, an answer): the later one stays, and the other is saved beside it as a version named "From your other device" |
| **Devices** | A list of where you are signed in, with last use; sign any of them out from any other. Changing the password signs out the rest |
| **Security activity** | Sign-ins, password and email changes, devices signed out: visible to you, and notified by email when it matters (new device, password changed) |
| **Your data** | Download everything as one archive at any time. Delete the account and all its data at once |
| **Signing out** | Removes the account's data from that device (it stays in the account) |
| **Never synced** | AI provider keys stay on the device where you typed them |

What is stored and for how long: [DATA_GOVERNANCE.md](DATA_GOVERNANCE.md). How it is protected: [SECURITY.md](SECURITY.md).

---

## 3. Key flows (Phase 1)

### Flow A: Onboarding

0. Welcome: create an account, sign in, or "Use it on this device only" (an account can be added later from **Settings**)
1. Upload CV PDF → CV import helper → create first entries
2. Fill logistics (work authorisation, notice period, links)
3. Optional: add past cover letters / documents, seed the answer bank

### Flow B: Kickstart an application

```
1. Company     Paste company name/website + careers page (or start from a job link
               → company detected → confirm / create)
               → ATS detected, company card created (or existing one reused,
                 with "you applied here before" history)
2. Job         Paste job URL / share from browser / paste text
               → posting fetched via ATS API or page data, archived
3. Parse       → posting split into sections and bullet points (non-AI parser,
                 see JOB_SOURCES.md); headings like "Requirements", "Nice to have",
                 "Responsibilities" pre-classify bullets
               → ATS form questions (when the ATS exposes them) → "To submit" items
               → deadline detected if stated
4. Review      You confirm/adjust each bullet: must / nice / responsibility / ignore
5. Evidence    For each requirement, link vault entries (search + pick); mark
               strong / weak / gap. Gaps → add a new entry or a task
6. Prepare     Pick CV version; draft and iterate on cover letter / answers in
               the writing workspace (§2.4); attach files; mark items Ready
7. Apply       Mark applied (date, channel, email used) → text items locked as
               Submitted snapshots → follow-up reminders start
```

### Flow C: Track

- Status changes from the board or the application; each change is logged on the timeline
- Interviews added, prepared, debriefed
- Reminders and the "Needs attention" strip drive what you do next

---

## 4. Phase 2–3: AI on top (later)

| Manual feature (Phase 1) | AI automation (Phase 2) | Proactive (Phase 3) |
|---|---|---|
| CV import helper | Extract all entries from a document automatically | Suggest new entries from your notes/debriefs |
| Classify posting bullets | Classify requirements, infer hidden ones | Warn about deal-breakers (location, visa) |
| Link evidence | Match vault → requirements, rate strength | Gap questions, a few per day |
| Write cover letter / answers | Draft with linked sources, shown as inline suggestions in the editor | Detect weak answers before you submit |
| CV version choice | CV tailoring report (what to change, per section) | |
| Email templates | Personalised drafts | Classify incoming emails, propose status updates (EMAIL.md) |
| Interview prep checklist | Prep brief: likely questions, stories to use | Remind + prepare before each round |
| Debrief notes | Summarise, extract questions to the question log | Spot patterns across interviews |

AI providers: Anthropic or Mistral, with your own key (see ARCHITECTURE.md §9). Built so far: classify a posting, extract vault entries from a document, suggest evidence.

---

## 5. Scope

**Built:** everything in §2–3 on **iOS, Android and the web** from one codebase, with accounts and sync (§2.10) and the first AI features (§4). The backend runs locally for testing; it is not deployed yet.

**Not built yet:** share-sheet target, calendar view, app lock, inline AI suggestions in the editor.

**Later:** public deployment, email routing, password-less sign-in, direct `.docx`/`.tex` CV output, job discovery from saved companies' boards.

## 6. Scale assumptions

- About 30 active applications, growing to a few hundred over time
- Vault: a few hundred entries, tens of documents
- One person per account, a handful of devices each; accounts never share data with each other

## 7. Decisions & open questions

- [x] ~~v1 is local-only: no backend, data on device~~ → superseded: local-first with an optional account and sync through our own backend (§2.10)
- [x] An account is optional; the app stays fully usable on one device without it
- [x] Sign-in: email + password, or Google. No other providers for now
- [x] Not end-to-end encrypted for now (it would rule out password reset and Google sign-in as built); data is encrypted on the server's disk
- [x] The app has its own look on every platform, not Material and not iOS-native (DESIGN.md)
- [x] Languages: English, French, German, Dutch, Spanish, Italian, with one glossary so a concept has one name per language (I18N.md). The app follows the device unless a language is picked; what people type is never translated
- [x] No custom domain: email uses a dedicated forwarding mailbox (EMAIL.md)
- [x] AI providers: Anthropic or Mistral, the person's own key, kept on the device
- [x] Phase 1 shipped without AI
- [x] Editing: normal editor with free manual edits; AI suggestions later appear inline (no swipe review)
- [x] ~~v1 device: Android only~~ → superseded: iOS, Android and web; desktop uses the web app
- [x] Status list accepted; Accepted closes the application
- [x] Writing workspace is a core Phase 1 feature (§2.4)
- [x] Cover letter export: simple clean layout (no custom template)
- [x] Sharing drafts with others for feedback: not in v1
- [x] Navigation: three places (Applications, Vault, Settings); interviews inside applications
- [x] ~~No backup/export~~ → superseded: with an account, the data is in the account and can be downloaded as an archive. Without an account the old risk remains (data lost if the device is lost)
- [ ] Interview types: refine later
