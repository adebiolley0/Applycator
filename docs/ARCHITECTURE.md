# Applycator: Architecture

## 0. Decisions so far

| # | Decision | Status |
|---|---|---|
| D1 | One React + TypeScript codebase; Capacitor (Android), Tauri (desktop, later) | Accepted |
| D2 | **v1 is local-only: all data stays on the device, no backend, no account** | Accepted |
| D3 | AI provider: **Mistral** (La Plateforme API), **from Phase 2**. Phase 1 has no AI | Accepted |
| D4 | v1 runs on one device: Android (Galaxy S23); desktop is a later build of the same code | Accepted |
| D5 | Sync between devices: later, as encrypted export/import first, then optional sync | Proposed |

## 1. Stack decision (D1)

**Context.** The app must run on Android (Galaxy S23) first, with desktop (preferred) and web later. It works mostly with documents: rendering PDFs, viewing diffs, editing rich text.

| Option | Android | Desktop | Document UI | Code sharing | Verdict |
|---|---|---|---|---|---|
| Kotlin native | ★★★ | ✗ | ★★ | none | Rejected: no desktop |
| React Native (+ RN Windows/macOS) | ★★★ | ★ (no Linux, separate projects) | ★★ | ~70–90% | Rejected: weak desktop support |
| Flutter | ★★★ | ★★ | ★ (weak PDF/rich text) | ~95% | Good alternative if a native phone feel becomes a priority |
| Kotlin/Compose Multiplatform | ★★★ | ★★ | ★ | ~90% | Smaller ecosystem for documents |
| **React + TS core, Capacitor (Android) + Tauri (desktop)** | ★★ | ★★★ | ★★★ | ~100% | **Chosen** |

**Consequences.** + The UI is written once. + Strongest tools for documents and PDFs. + Adding desktop later is a new wrapper, not a rewrite. − The phone UI is a web view, so it feels slightly less native (acceptable).

## 2. Local-only architecture (D2)

```
┌──────────────────────── Android app (Capacitor) ────────────────────────┐
│  React UI                                                               │
│    │                                                                    │
│  packages/core  (domain logic, status machine, zod schemas)             │
│    │                                                                    │
│  Platform services (interfaces, so desktop can plug in its own later)   │
│    ├─ Storage     SQLite (@capacitor-community/sqlite), encrypted       │
│    ├─ Files       app-private storage (documents, snapshots, exports)   │
│    ├─ Secrets     Android Keystore (Mistral API key, OAuth tokens)      │
│    ├─ HTTP        native HTTP (CapacitorHttp) → no CORS limits on fetch │
│    ├─ Notify      local notifications (reminders, follow-ups)           │
│    └─ Share       Android share target (links, text, images, PDFs)      │
└──────────┬──────────────────────────────┬───────────────────────────────┘
           │ HTTPS                         │ HTTPS
   ┌───────▼────────┐             ┌───────▼─────────────────┐
   │ Mistral API    │             │ Job boards / ATS APIs   │
   │ (only the data │             │ company websites        │
   │  for one task) │             │ (Gmail API, v1.5)       │
   └────────────────┘             └─────────────────────────┘
```

What "local-only" means precisely:

- **Stored only on the device:** vault, documents, applications, emails, drafts, settings.
- **Sent out, per task:** the posting/document being processed and the vault entries **retrieved for that task**, sent to Mistral. Never the whole vault in one call, and "logistics" entries (salary etc.) only when a question asks for them.
- **Nothing else:** no Applycator server, no analytics, no account.
- To check: Mistral's API data-retention and training settings (opt out of training if offered).

**Platform services are interfaces** (`StorageService`, `SecretStore`, `HttpClient`, `Notifier`…), so the Tauri desktop build later swaps in its own versions (SQLite through Tauri, OS keychain) without touching the app logic.

### Backup & moving data (important when there's no cloud)

If the phone is lost and there's no backup, everything is lost. So:

- **Export** (v1): one encrypted `.applycator` archive (SQLite dump + files), saved wherever you choose (Files, Google Drive app, USB). Optional automatic weekly export with a reminder.
- **Import** (v1): restore from an archive. This is also how you move to the desktop app later.
- Android's built-in auto-backup is **disabled** for the database (it's not encrypted end-to-end under our control); the export replaces it.
- **Sync** (later, D5): options to evaluate then: file-based sync of encrypted archives (Drive/Syncthing), or a small self-hosted sync server.

## 3. Repository layout (planned)

```
apps/
  client/            React + Vite app (all UI)
  android/           Capacitor shell
  desktop/           Tauri shell (later)
packages/
  core/              types, zod schemas, domain logic, service interfaces
  storage/           SQLite schema, migrations, repositories
  ats-adapters/      Greenhouse, Lever, Ashby, Workday, … → normalised Posting
  ai/                Mistral client, prompts, output schemas, eval fixtures
  email/             routing rules, matching (v1.5)
docs/
```

Tooling: pnpm workspaces, TypeScript strict, zod for all boundaries, Vitest. Logic packages run in Node, so they can be tested without a phone.

## 4. Data model (v1, SQLite)

```
documents            (id, file_path, kind: cv|cover_letter|diploma|other, version, extracted_md, created_at)
vault_entries        (id, type, title, body, data json, tags json, start/end dates,
                      confidence: ai|confirmed, visibility, embedding blob)
entry_sources        (entry_id, document_id | gap_question_id | capture_id, span)
companies            (id, name, website, careers_url, domains json, ats, ats_board_token,
                      info json, slug)
applications         (id, company_id, title, job_url, status, deadline, applied_at,
                      email_tag, priority)
posting_snapshots    (application_id, raw_path, text, normalised json, fetched_at)
requirements         (application_id, kind: must|nice|responsibility|logistics, text)
input_items          (application_id, kind: cv|cover_letter|question|file|test, label,
                      required, char_limit, status)
matches              (requirement_id, entry_id, strength, rationale)
gap_questions        (application_id, requirement_id, question, answer, answered_at, created_entry_id)
drafts               (application_id, kind, input_item_id?, version, content, claims json)
resources            (application_id, kind: file|url|note, value)
contacts             (company_id, application_id?, name, role, email, linkedin, notes)
emails               (application_id?, from, to, subject, body, thread_key, received_at)   -- v1.5
events               (application_id, type, at, payload json, notify_at?)                 -- timeline + reminders
settings             (key, value)
```

- No `user_id`: one user, one device. Adding users later is a migration problem we accept.
- Embeddings: `mistral-embed` vectors stored as blobs; with a few hundred entries a simple in-memory cosine search is fast enough (no vector database).
- Status changes are validated by a state machine in `packages/core`.

## 5. AI pipeline (Mistral, D3)

| Task | Model (alias; check current names at implementation) | Why |
|---|---|---|
| CV / document / screenshot → text + structure | `mistral-ocr-latest` (OCR, with structured "document annotation" output) | Handles PDF layouts (LaTeX/Word) and screenshots of postings |
| Entry extraction, posting analysis, email classification, claim checking | `mistral-small-latest` | Cheap, fast, structured JSON |
| Matching, gap questions, cover letters, answers, emails | `mistral-large-latest` (or `mistral-medium-latest`, decided in evaluation) | Quality of reasoning and writing |
| Retrieval | `mistral-embed` | Vault search per requirement |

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

- All outputs use JSON mode / JSON schema and are checked with zod; on invalid output, retry once with the validation error.
- **AI provider interface** (`AiProvider`) in `packages/ai`, so switching or adding a provider later stays contained.
- **Cost control:** a token counter per call, a monthly budget setting, and a warning when 80% is reached. Cost per application is shown.
- **Evaluation:** fixtures of real postings + a sample vault in `packages/ai/fixtures/`, with snapshot tests on extraction.

## 6. Job posting retrieval

See [JOB_SOURCES.md](JOB_SOURCES.md). The phone fetches directly using native HTTP, so there are no browser CORS limits. Fallbacks: share sheet text, screenshot → Mistral OCR.

## 7. Security & privacy

- SQLite database encrypted at rest; key in Android Keystore.
- Mistral API key entered once in settings, stored in Keystore, never logged.
- Optional app lock (biometric) on open.
- Export is encrypted with a passphrase you choose.
- Email: never reads your main inbox (see EMAIL.md).

## 8. Build order

**Phase 1: standalone (no AI)**

1. Monorepo skeleton, storage + migrations, service interfaces, Android shell running on the S23
2. Backup export/import, settings, app lock
3. Vault: documents, entry forms, CV import helper (local PDF text extraction with pdf.js), quick capture Inbox, answer bank
4. Companies + applications, ATS adapters, posting archive, non-AI posting parser, share target
5. Requirements review + evidence linking, "To submit" checklist, writing workspace (editor, length counter, versions + compare, submitted snapshots, context panel, export)
6. Status pipeline, timeline, tasks, notes, contacts, resources
7. Interviews + question log, calendar integration
8. Reminders, Today view, email templates, board/list/calendar views, stats, full-text search (SQLite FTS5)

**Phase 2–3: AI**: `packages/ai` (Mistral), then email routing (EMAIL.md). **Later:** desktop build, sync.

Additional tables needed for Phase 1 (on top of §4): `answers` (answer bank), `draft_versions` (named versions, notes, locked submitted snapshots), `interviews`, `interview_questions`, `tasks`, `notes`, `inbox_items`, `templates`. AI-only tables (`matches` by AI, `gap_questions`, `claims`) stay in the schema plan but are filled from Phase 2.
