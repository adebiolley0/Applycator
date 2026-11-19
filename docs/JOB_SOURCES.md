# Applycator: Job sources (ATS adapters)

Most companies host their careers pages on a handful of **applicant tracking systems (ATS)**. Many of them expose **public, unauthenticated JSON APIs** for job boards. Applycator detects the ATS from the URL and uses its API when it can. This is more reliable than scraping, and some APIs also return the **application form questions**.

## Pipeline

```
input (company careers URL and/or job URL, shared link, pasted text, screenshot)
  │
  ├─ 1. ATS detection (URL patterns, then page HTML fingerprints: script/iframe/embed hosts)
  ├─ 2. ATS adapter → public JSON API → normalised Posting
  ├─ 3. Generic HTML: schema.org JSON-LD `JobPosting` → readability-style main-content extraction
  ├─ 4. Fallback: user pastes text, or shares a screenshot → OCR
  │
  └─ archive raw source (HTML/JSON) + normalised Posting → AI analysis
```

Normalised `Posting` (in `packages/core`):

```ts
type Posting = {
  source: { ats: AtsKind; url: string; boardToken?: string; jobId?: string; fetchedAt: string };
  title: string;
  company: string;
  locations: string[];
  workplace?: 'onsite' | 'hybrid' | 'remote';
  employmentType?: string;
  department?: string;
  compensation?: string;
  descriptionHtml: string;
  descriptionText: string;
  sections?: { heading: string; items: string[] }[];   // e.g. Lever "lists"
  questions?: FormQuestion[];                           // when the ATS exposes them
  postedAt?: string;
  deadline?: string;
};

type FormQuestion = {
  label: string;
  required: boolean;
  type: 'text' | 'textarea' | 'select' | 'multiselect' | 'file' | 'boolean' | 'other';
  options?: string[];
  charLimit?: number;
};
```

## Non-AI posting parser (Phase 1)

Turns a posting into reviewable bullets without AI:

1. Take structured sections when the ATS provides them (e.g. Lever `lists`), otherwise split the HTML by headings (`h1–h4`, `strong` lines) and list items (`li`, lines starting with `•`, `-`, `*`).
2. Pre-classify each section from its heading, using an editable keyword table:
   - **must**: requirements, qualifications, what you'll bring, you have, minimum, required
   - **nice**: nice to have, preferred, bonus, plus, ideally
   - **responsibility**: responsibilities, what you'll do, the role, your impact
   - **ignore by default**: benefits, perks, about us, equal opportunity
3. Detect the deadline: dates near "apply by", "deadline", "closing date", "applications close".
4. Detect logistics: location, remote/hybrid, visa sponsorship, salary range (patterns + ATS fields).
5. ATS form questions (e.g. Greenhouse `questions=true`) → "To submit" items with type, whether required, and character limit.

The user reviews and corrects everything in step 4 of Flow B (PRODUCT.md). Phase 2 replaces step 2 with AI classification.

## Adapters

Status: ✅ docs checked · 🔎 from prior knowledge, verify at implementation.

| ATS | Recognised URLs | Public API | Form questions? | Status |
|---|---|---|---|---|
| **Greenhouse** | `boards.greenhouse.io/{board}/jobs/{id}`, `job-boards.greenhouse.io/{board}/jobs/{id}`, embeds with `gh_jid={id}` | `GET boards-api.greenhouse.io/v1/boards/{board}/jobs` · `GET …/jobs/{id}?questions=true` | **Yes** (`questions`, plus compliance/demographic questions) | 🔎 |
| **Lever** | `jobs.lever.co/{site}/{postingId}` (EU: `jobs.eu.lever.co`) | `GET api.lever.co/v0/postings/{site}?mode=json` · `GET api.lever.co/v0/postings/{site}/{postingId}` (EU: `api.eu.lever.co`). Fields: `description`/`descriptionPlain`, `lists[{text, content}]`, `additional`/`additionalPlain`, `categories` | No (scrape the `/apply` page for custom questions) | ✅ |
| **Ashby** | `jobs.ashbyhq.com/{org}/{jobId}` | `GET api.ashbyhq.com/posting-api/job-board/{org}?includeCompensation=true` | No (scrape the apply page) | 🔎 |
| **Workday** | `{tenant}.wd{N}.myworkdayjobs.com/{site}/job/…` | Unofficial JSON used by the site itself: `POST {host}/wday/cxs/{tenant}/{site}/jobs` · `GET {host}/wday/cxs/{tenant}/{site}/job/{path}` | No (forms need sign-in) | 🔎 |
| **SmartRecruiters** | `jobs.smartrecruiters.com/{company}/{id}` | `GET api.smartrecruiters.com/v1/companies/{company}/postings[/{id}]` | Partial | 🔎 |
| **Workable** | `apply.workable.com/{account}/j/{shortcode}` | Public widget/jobs JSON per account | Partial | 🔎 |
| **Teamtailor** | `{company}.teamtailor.com/jobs/{id}` | JSON-LD on the page | No | 🔎 |
| **Recruitee / Personio / BambooHR / iCIMS / SuccessFactors / Taleo** | various | HTML + JSON-LD | No | later |
| **LinkedIn / Indeed** | `linkedin.com/jobs/view/{id}` … | No (blocks scraping, login walls) | No | **Share sheet / paste text** |

**Notes**

- **Board token detection:** companies often host the posting on their own site (`careers.example.com/...?gh_jid=123`) and embed the ATS. Look for `boards.greenhouse.io/embed/job_board?for={board}`, `jobs.lever.co/{site}` links, `jobs.ashbyhq.com/{org}` iframes, and similar.
- **Aggregator links** (LinkedIn, Indeed): extract company + title, then **search that company's own ATS board** for the same posting. The original usually has more detail and the real form.
- **Rate limits & politeness:** cache per URL, identify with a generic user agent, and back off on 429 responses. One user doesn't send much traffic.
- **Archiving:** always store the raw response. Postings disappear, and the analysis must be reproducible.

## Example test cases (fixture set)

Real postings to use as fixtures, one per ATS family. These are examples of the pattern, not hard-coded companies:

| Fixture | Pattern | Why it's useful |
|---|---|---|
| AI research lab on Greenhouse (e.g. `job-boards.greenhouse.io/deepmind/jobs/{id}`) | Greenhouse + `questions=true` | Long research posting, custom form questions |
| Tech company on Lever (`jobs.lever.co/{site}/{id}`) | Lever `lists` sections | Requirements already split into sections |
| Startup on Ashby (`jobs.ashbyhq.com/{org}/{id}`) | Ashby, with compensation | Salary range + remote/hybrid fields |
| Large corporate on Workday (`{tenant}.wd5.myworkdayjobs.com/...`) | Workday cxs JSON | Hardest common case; no form questions |
| Company careers page with embedded Greenhouse (`?gh_jid=`) | Embed detection | Board token must be found in the page HTML |
| LinkedIn job link | Aggregator → find original posting | Main mobile share-sheet case |
| Plain text pasted from a PDF job description | No URL | Fallback path |

Each fixture stores the raw source + expected normalised `Posting` + expected extracted requirements (snapshot tests in `packages/ats-adapters` and `packages/ai`).
