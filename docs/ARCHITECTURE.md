# Applycator: Architecture

## 1. Decision: one TypeScript/React codebase, three wrappers

**Context.** The app must run on Android (Galaxy S23) and desktop (preferred), and later on the web. It works mostly with documents: rendering PDFs, viewing diffs, editing rich text. Data must sync between devices.

**Options considered.**

| Option | Android | Desktop | Document UI | Code sharing | Verdict |
|---|---|---|---|---|---|
| Kotlin native | ★★★ | ✗ | ★★ | none | Rejected: no desktop |
| React Native (+ RN Windows/macOS) | ★★★ | ★ (no Linux, separate projects) | ★★ | ~70–90% | Rejected: weak desktop support |
| Flutter | ★★★ | ★★ | ★ (weak PDF/rich text) | ~95% | Good alternative if a native phone feel becomes a priority |
| Kotlin/Compose Multiplatform | ★★★ | ★★ | ★ | ~90% | Smaller ecosystem for docs |
| **React + TS core, Tauri (desktop) + Capacitor (Android)** | ★★ | ★★★ | ★★★ | ~100% | **Chosen** |

**Decision.** A single React + TypeScript app (Vite).

- **Desktop:** Tauri 2 (small native binary for Windows/macOS/Linux)
- **Android:** Capacitor (registers as an Android share target, sends notifications, uses the file picker)
- **Web:** the same build, deployed as a website

**Consequences.** + The UI is written once, and TypeScript is shared with the backend. + Strongest tools for documents and PDFs. − The phone UI is a web view, so it feels slightly less native (acceptable for this app). − Two wrapper projects to maintain (both small).

## 2. System overview

```
┌──────────────── Clients (same React app) ────────────────┐
│  Desktop (Tauri)     Android (Capacitor)      Web         │
│  - local cache (IndexedDB / SQLite) for offline reading   │
└───────────────┬───────────────────────────────────────────┘
                │ HTTPS (Supabase client + REST)
┌───────────────▼─────────────── Backend ───────────────────┐
│ Supabase                                                   │
│  - Postgres (+ Row Level Security, pgvector)               │
│  - Auth (email magic link / Google)                        │
│  - Storage (documents, posting snapshots, attachments)     │
│  - Edge Functions (TypeScript):                            │
│      fetch-company   detect domains, ATS, company info     │
│      fetch-posting   ATS adapter → snapshot                │
│      ai-*            extraction, analysis, matching, draft │
│      email-ingest    receives routed mail (see EMAIL.md)   │
│      reminders       scheduled follow-up checks (cron)     │
└───────────────┬───────────────────────────────────────────┘
                │
       ┌────────▼────────┐   ┌─────────────────────┐
       │  LLM API        │   │ Job boards / ATS     │
       │ (key only on    │   │ public APIs + HTML   │
       │  backend)       │   └─────────────────────┘
       └─────────────────┘
```

Why a backend from day one: sync between phone and desktop, **the API key never sits on a device**, scraping avoids browser CORS restrictions, email ingestion needs a server, and scheduled reminders need one too.

## 3. Repository layout (planned)

```
apps/
  client/            React + Vite app (all UI)
  desktop/           Tauri shell
  android/           Capacitor shell
packages/
  core/              shared types, zod schemas, domain logic (status machine, matching)
  ats-adapters/      Greenhouse, Lever, Ashby, Workday, … → normalised Posting
  ai/                prompts, output schemas, evaluation fixtures
supabase/
  migrations/        SQL schema
  functions/         edge functions
docs/
```

Tooling: pnpm workspaces, TypeScript strict, zod for all API/AI boundaries, Vitest, Playwright for the web build.

## 4. Data model (v1)

```
users ─┬─< documents            (file, kind: cv|cover_letter|diploma|other, version, extracted_text)
       ├─< vault_entries        (type, title, body, data jsonb, tags[], dates,
       │                         confidence: ai|confirmed, visibility, embedding vector)
       │      └─< entry_sources (entry_id, document_id | answer_id, span)
       ├─< companies            (name, website, careers_url, domains[], ats, ats_board_token,
       │                         info jsonb, email_tag)
       │      └─< applications  (company_id, title, job_url, status, deadline,
       │                         applied_at, email_tag, priority)
       │             ├─ posting_snapshots   (raw_html, text, normalised jsonb, fetched_at)
       │             ├─< requirements       (kind: must|nice|responsibility|logistics, text)
       │             ├─< input_items        (kind: cv|cover_letter|question|file|test, label,
       │             │                       required, char_limit, status)
       │             ├─< matches            (requirement_id, entry_id, strength, rationale)
       │             ├─< gap_questions      (requirement_id, question, answer, answered_at,
       │             │                       created_entry_id)
       │             ├─< drafts             (kind, input_item_id?, version, content,
       │             │                       claims jsonb [{text, entry_ids[]}])
       │             ├─< resources          (file | url | note)
       │             ├─< contacts           (name, role, email, linkedin, notes)
       │             ├─< emails             (from, to, subject, body, thread_key, received_at)
       │             └─< events             (type, at, payload) ← timeline + reminders
       └─< settings             (email routing, AI prefs, follow-up rules)
```

- Every table has `user_id` and RLS (`user_id = auth.uid()`), so it's multi-user ready.
- `pgvector` embeddings on vault entries: retrieval narrows the vault to the relevant entries before AI calls.
- Status changes are validated by a small state machine in `packages/core`.

## 5. AI pipeline

All AI calls go through backend functions, and every input and output is checked against **zod schemas** (structured JSON output).

```
Posting snapshot ──► analyse ──► requirements + input_items + deadline
                                       │
Vault (top-k retrieval per requirement)┤
                                       ▼
                                    match ──► matches (strong/weak/gap)
                                       │
                         gaps ─────────┴──► gap_questions ──► user answers ──► new vault entries
                                       ▼
                          draft (cover letter / answers / CV report / email)
                                       │
                          checker pass: every claim → ≥1 entry_id, else flagged
```

- **Linked sources:** draft output is a list of `{text, entry_ids[]}` claims. A second, cheap "checker" pass flags claims with no source or claims that stretch the source.
- **Model tiers:** a fast/cheap model for extraction, classification and checking; a strong model for matching and writing.
- **Caching:** reuse prompt prefixes (vault summary, posting) across calls for the same application.
- **Evaluation:** `packages/ai/fixtures/`: real anonymised postings + a sample vault, with snapshot tests on the extracted requirements.
- **Privacy:** only the entries retrieved for a call are sent, never the whole vault; "logistics" entries are only sent when a question asks for them.

## 6. Job posting retrieval

See [JOB_SOURCES.md](JOB_SOURCES.md). Summary: detect the ATS from the URL → call its public JSON API when one exists → otherwise use generic HTML extraction (JSON-LD `JobPosting`, then readability) → otherwise the user pastes the text or shares a screenshot (OCR). The raw source is always archived.

## 7. Security & privacy

- All data stays in your own Supabase project; RLS on every table.
- LLM API key and email credentials only on the backend.
- Email: the app never gets read access to the whole inbox (see EMAIL.md).
- Export everything (JSON + files) and delete-everything are available from day one.

## 8. Build order

1. Monorepo skeleton, Supabase schema + auth, client shell (desktop + Android builds working)
2. Vault: upload, extraction, entry editing, quick capture
3. Company + application creation, ATS adapters, posting archive
4. Analysis, match matrix, gap questions
5. Drafts (cover letter, answers, CV report) with linked sources
6. Pipeline, timeline, reminders, follow-up drafts
7. Email routing (v1.5)
