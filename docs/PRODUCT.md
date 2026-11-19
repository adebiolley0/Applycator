# Applycator: Product Spec

## 1. Vision

Applying for a job means going through the same steps over and over: read the posting, work out what they want, find the matching proof in your past, rewrite the CV, write a cover letter, fill in a form, follow up, and keep track of all of it across dozens of companies.

Applycator turns this into one flow:

> **Paste company → paste job → see what's needed → AI drafts from *your* real data → you review → apply → track & follow up.**

Principles:

1. **Everything you've done is stored once.** Facts live in the vault. Documents (CVs, letters, answers) are built from those facts for each application.
2. **No made-up claims.** Every sentence the AI writes about you links back to a vault entry. If there's no source, the AI asks you a question instead of inventing an answer.
3. **Every application improves the vault.** Your answers to gap questions become new vault entries, so the 10th application takes far less effort than the 1st.
4. **You review, the AI drafts.** Writing long text on a phone is painful, so the app is built around accepting or rejecting AI suggestions.
5. **Minimum data access.** The app only sees email you chose to route to it (see [EMAIL.md](EMAIL.md)).

## 2. Core concepts

### 2.1 Vault

All your career data in one place. It holds two kinds of content.

**a) Original documents (kept as uploaded)**

- CV PDFs (LaTeX, Word, Canva... we only need the **PDF**), with version history
- Past cover letters, diplomas, certificates, reference letters, portfolios
- Each document is stored unchanged. Your CV's visual design is kept as-is, so you can always download the original.

**b) Entries (atomic facts extracted from documents or added by hand)**

| Type | Examples |
|---|---|
| Experience | Role, company, dates, location |
| Accomplishment | "Cut inference latency 40% by …" (STAR-style, with metrics) |
| Project | Name, description, your role, link |
| Skill | Name, level, evidence (links to accomplishments) |
| Education / Diploma | Degree, school, dates, grade, thesis |
| Award / Honour | Name, issuer, date |
| Publication / Talk | Title, venue, date, link |
| Certification | Name, issuer, expiry |
| About me | Motivations, values, career goals, working style, "why I…" stories |
| Logistics | Work authorisation, notice period, salary expectations, relocation, links (LinkedIn, GitHub, website) |

Every entry has: tags, dates, its **source** (which document or which answer it came from), a confidence level (confirmed by you or AI-extracted), and visibility (e.g. *don't use salary expectations unless asked*).

**Ways to add entries at any time:**

- **Import a document** → the AI extracts draft entries → you confirm them
- **Quick capture**: type or speak a few lines → the AI structures them into an entry
- **Share to Applycator** (Android share sheet / desktop drag & drop): a certificate, an award email, a LinkedIn post
- **Answer a gap question** inside an application
- Manual form

### 2.2 Company

Created first, when you paste a **company name / website and its careers page**.
On creation the app:

- Works out the company's **domains** (`example.com`, plus any regional or brand domains it finds)
- Detects the **ATS** (applicant tracking system) behind the careers page: Greenhouse, Lever, Ashby, Workday, SmartRecruiters, Workable, Teamtailor, or custom (see [JOB_SOURCES.md](JOB_SOURCES.md))
- Saves company info: description, mission, products, recent news. The AI uses this for "why this company" content.
- Sets up the **email routing rules** for this company (see [EMAIL.md](EMAIL.md))

One company can have several applications.

### 2.3 Application (works like a folder)

| Section | Contents |
|---|---|
| **Posting snapshot** | Archived copy of the job posting (text + HTML + date). Postings get taken down. |
| **Requirements** | Extracted list: must-have / nice-to-have / responsibilities / logistics (location, visa, start date) |
| **Inputs required** | What *you* must provide: CV, cover letter (required/optional), form questions, portfolio, references, transcripts, test/assignment, deadline |
| **Match matrix** | Each requirement → your supporting vault entries → strength (strong / weak / gap) |
| **Gap questions** | Questions the AI asks you to fill the gaps; answers become vault entries |
| **Documents** | Tailored CV, cover letter, form answers. Versioned; each claim links to its vault source |
| **Resources** | Any files, links and notes you add (like a folder) |
| **Contacts** | Recruiter, hiring manager, referrer: name, email, LinkedIn, notes |
| **Emails** | Messages routed to this application (see EMAIL.md) |
| **Timeline** | Events: created, applied, email received, interview, follow-up due… |
| **Status** | `Researching → Drafting → Applied → Screening → Interviewing → Offer → Accepted` / `Rejected` / `Withdrawn` / `Ghosted` |

## 3. Key flows

### Flow A: Onboarding (one-time, about 10 min)

1. Upload CV PDF (and, if you have them, past cover letters and other documents)
2. The AI extracts entries; you confirm or edit them in a quick review list
3. The AI asks around 5–10 starter questions to fill common gaps (work authorisation, notice period, what you're looking for, proudest achievement…)
4. Optional: connect email routing (see EMAIL.md)

### Flow B: New application

```
1. Company      Paste company name/website + careers page URL
                → domains, ATS, company info, email rules set up
2. Job          Paste job URL (or share it from a browser, or paste text, or a screenshot)
                → posting fetched + archived
3. Analysis     → Requirements, inputs required, deadline, match matrix
4. Gaps         → AI asks targeted questions ("Have you used JAX or similar?")
                → answers saved to vault
5. Drafts       → Tailored CV content, cover letter, form answers
                  (each claim linked to its source; you accept/reject the AI's edits)
6. Export       → CV (see §4), cover letter PDF/DOCX/text, answers copied one at a time
7. Mark applied → timeline starts, follow-up reminders scheduled
```

### Flow C: Tracking & follow-up

- **Today view** (phone): what needs action now. Gap questions to answer, drafts to review, follow-ups due, deadlines.
- **Pipeline board** (desktop): columns by status, filters by company, status and date.
- **Follow-up suggestions**, based on rules:
  - No response 7–10 days after applying → polite check-in draft
  - After an interview → thank-you note within 24h (uses your interview notes)
  - Recruiter email received → suggested reply
  - Offer / rejection → response templates (and, for a rejection: ask for feedback, stay in touch)
- Emails are **drafted** in Applycator and **sent from your own mail client** (v1). See EMAIL.md.

## 4. CV handling

- **Input:** always a PDF (works for LaTeX, Word, Canva and anything else). Optionally also the source file (`.tex`, `.docx`) to store as a resource.
- **Output (v1):** a **tailoring report**, not a replacement PDF. For each section: what to reorder, cut, add or reword, with the exact new text and its vault source. You apply the changes in your own tool (LaTeX, Word), so your design stays exactly as it is.
- **Output (v2):**
  - If the source is `.docx`: generate a modified `.docx` directly
  - If the source is `.tex`: generate a patched `.tex` (diff) the user compiles
  - Optional built-in templates (HTML/CSS → PDF) for people who don't care about their own design
- Every tailored CV version is saved in the application folder.

## 5. AI behaviour

| Task | Input | Output |
|---|---|---|
| Entry extraction | Document (PDF/text) | Draft entries + source spans |
| Posting analysis | Posting snapshot | Requirements, inputs required, deadline, logistics |
| Matching | Requirements + vault | Match matrix with strength + reasoning |
| Gap questions | Weak/gap rows | ≤ 5 focused, answerable questions per round |
| CV tailoring | Posting + match matrix + CV entries | Section-by-section suggestions, each linked to its source |
| Cover letter | Posting + company info + match + "about me" | Draft (tone choice: formal / warm / concise), linked to sources |
| Form answers | Each question (+ character limit) | Draft answer linked to sources |
| Emails | Thread + application context | Draft reply / follow-up |

Rules: no unsupported claims; flag anything stretched; respect character limits; never reveal "logistics" entries such as salary unless the question asks for them.

## 6. MVP scope (v1)

**In:**

- Vault: document upload (PDF), entry extraction, manual & quick capture, editing
- Company creation from name/website + careers page, ATS detection
- Application from URL / shared link / pasted text; posting archive
- Requirements + inputs-required extraction, match matrix, gap questions
- Cover letter + form-answer drafts; CV tailoring report
- Status pipeline, timeline, notes, resources, contacts
- Follow-up reminders + email drafts (open in your own mail client)
- Android (Galaxy S23), **local-only**: all data on the device, encrypted export/import for backup

**Out (later):**

- Email routing / automatic status updates (v1.5, see EMAIL.md)
- Direct `.docx` / `.tex` output (v2)
- Interview prep (likely questions, company research brief, mock interview)
- Job discovery / alerts from saved companies' boards
- Analytics (response rate per CV version, time-to-response)
- Multi-language
- Desktop app (same codebase, Tauri) and sync between devices
- Multi-user / public release

## 7. Scale assumptions

- About 30 active applications, growing to a few hundred over time
- Vault: a few hundred entries, tens of documents
- Single user, single device in v1

## 8. Decisions & open questions

- [x] v1 is local-only: no backend, data on device
- [x] No custom domain: email uses a dedicated forwarding mailbox (EMAIL.md)
- [x] AI provider: Mistral
- [ ] v1 device: Android only? (proposed)
- [ ] Monthly AI budget cap
