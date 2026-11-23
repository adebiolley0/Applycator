# Applycator: Architecture

## 0. Decisions so far

| # | Decision | Status |
|---|---|---|
| D1 | One React + TypeScript codebase; Capacitor wraps it for Android and iOS; the same build is the web app | Accepted (extended: iOS and web added) |
| D2 | ~~v1 is local-only: no backend, no account~~ | **Superseded by D8** |
| D3 | AI is **provider-agnostic** (`app/src/ai`): features describe a task with a zod schema; adapters per provider. Providers: **Anthropic** (default Claude Haiku 5.5, `claude-haiku-5-5`) and **Mistral** (default `mistral-small-latest`); API keys stored per provider, on the device only | Accepted |
| D4 | ~~v1 runs on one device: Android~~ | **Superseded by D1 + D8**: Android, iOS and web |
| D5 | ~~Sync later, as export/import first~~ | **Superseded by D9** |
| D6 | Storage on the device is **IndexedDB (Dexie)**, not SQLite. The same code runs in the browser, in both native shells and in tests | Accepted |
| D7 | One app package (`app/`) with `src/core` (pure logic), `src/ui`, `src/sync`, `src/db.ts` | Accepted |
| D8 | **Local-first with an optional account.** The device's database stays the source for every screen; an account adds a backend that keeps a person's devices in step. Without an account the app works as before, on one device | Accepted |
| D9 | **Sync = per-account change feed with field-level merge on the server** (§4), not CRDTs and not last-writer-wins on whole records | Accepted |
| D10 | **Backend = one Node 24 process + SQLite + a folder of files** (`server/`), using what ships with Node (database, Argon2id, TypeScript). No native modules, no build step, no external services to run it locally | Accepted |
| D11 | **Own accounts** (email + password, emailed codes) **plus Google sign-in through the server** (OpenID Connect). No third-party auth service | Accepted |
| D12 | Records and files are **encrypted at rest on the server** with a key held outside the database. Not end-to-end: the operator can read data (§7) | Accepted; end-to-end is a possible later step |
| D13 | **Own design language** ("paper and ink", [DESIGN.md](DESIGN.md)); no platform UI kit. One stylesheet, bundled fonts | Accepted |
| D14 | The API contract is one dependency-free TypeScript file ([`shared/protocol.ts`](../shared/protocol.ts)) that both sides compile against | Accepted |
| D15 | **Six languages** (en, fr, de, nl, es, it) through a small in-house runtime rather than a library: typed message keys (a missing translation is a compile error), one shared glossary enforced by tests in app and server, languages loaded on demand. The server localises errors by `Accept-Language` and emails by the account's stored language. See [I18N.md](I18N.md) | Accepted |

## 1. Stack decision (D1)

**Context.** The app must run on phones (Android, iOS) and on the web/desktop. It works mostly with documents: rendering PDFs, viewing diffs, editing text.

| Option | Phones | Desktop / web | Document UI | Code sharing | Verdict |
|---|---|---|---|---|---|
| Native (Kotlin + Swift) | ★★★ | ✗ | ★★ | none | Rejected: three codebases |
| React Native | ★★★ | ★ | ★★ | ~70–90% | Rejected: weak desktop/web |
| Flutter | ★★★ | ★★ | ★ (weak PDF/rich text) | ~95% | Good alternative if a native phone feel becomes a priority |
| **React + TS, Capacitor for Android and iOS, plain web build** | ★★ | ★★★ | ★★★ | ~100% | **Chosen** |

**Consequences.** + Every screen is written once and looks the same everywhere (which D13 wants anyway). + Strongest tools for documents and PDFs. − The phone UI is a web view, so it feels slightly less native (accepted; the design does not imitate either platform).

## 2. The system

```
   iPhone app            Android app             Web app (any browser)
  (Capacitor)            (Capacitor)             served by the backend
 ┌────────────┐         ┌────────────┐          ┌────────────┐
 │ React UI   │         │ React UI   │          │ React UI   │
 │    │       │         │    │       │          │    │       │
 │ IndexedDB  │         │ IndexedDB  │          │ IndexedDB  │   every screen reads and
 │ + outbox   │         │ + outbox   │          │ + outbox   │   writes the local database
 └─────┬──────┘         └─────┬──────┘          └─────┬──────┘
       │  push changes / long-poll for changes / files │
       └──────────────────────┬────────────────────────┘
                              ▼  HTTPS, /v1
        ┌──────────────────────────────────────────────┐
        │ Backend (server/): one Node process          │
        │  accounts · sessions · Google sign-in        │
        │  sync (merge + change feed) · files          │
        │  audit log · retention jobs · operator CLI   │
        │                                              │
        │  SQLite file      encrypted files folder     │
        └───────┬──────────────────────┬───────────────┘
                │                      │
        Google (sign-in only)     SMTP (codes and notices)

 Directly from each device, never through the backend:
   AI provider (your own key)  ·  job boards / ATS APIs
```

What goes where:

- **On each signed-in device:** a full copy of the person's data, so the app is instant and works offline.
- **On the backend:** the same records and files, encrypted, plus the account and its sessions.
- **Never on the backend:** AI provider keys; anything sent to an AI provider; the list of changes a device has not uploaded yet.
- **Without an account:** nothing leaves the device except what you send to an AI provider or fetch from a job board.

## 3. On the device (D6, D8)

All screens use Dexie tables directly (`db.applications.put(...)`, `useLiveQuery(...)`). Sync is invisible to them:

- **Change tracking** ([`app/src/sync/tracking.ts`](../app/src/sync/tracking.ts)) is a Dexie middleware. Every write to a synced table also writes, **in the same transaction**, one line to the `outbox` table: which record, put or delete, and **which fields changed**. Several edits to one record collapse into one line. A crash cannot leave a change unrecorded, and a screen cannot forget to "mark dirty".
- **The engine** ([`app/src/sync/engine.ts`](../app/src/sync/engine.ts)) runs two loops while signed in: one uploads the outbox in batches, one long-polls the server for changes made elsewhere and applies them (marked as remote, so they are not recorded as local changes). Screens update because their live queries see the tables change.
- **One tab does the work.** In browsers the loops run under a Web Lock, so five open tabs do not sync five times; the others just see the database change.
- **Offline** is the normal case, not an error: the outbox grows, and is sent when the network returns (`online` event, tab becoming visible, or a retry with back-off).
- **Files** (uploaded CVs, attachments) are stored as blobs in the record locally. They are uploaded before the record that refers to them and downloaded after a pull announces them, so a record never points at a file the server does not have.
- **Device-only data** lives in a `local` table that is never synced: the session, the sync position, AI keys, the "use without an account" choice.
- **Signing out** first uploads what is still waiting, then erases the local database; if the upload is not possible, it asks before discarding anything. Signing in on a device that already holds data adds that data to the account (nothing in the account is overwritten); signing in to a different account than the device last used asks whether to keep or replace what is there.

Tables synced: companies, applications, requirements, submitItems, versions, interviews, contacts, tasks, notes, resources, events, entries, documents, answers, inbox, settings (as four rows: profile, reminders, templates, AI preferences). Not synced: `aiUsage` (cost log), `outbox`, `seqs`, `local`.

## 4. Sync protocol (D9)

**Why not last-writer-wins on records:** editing the deadline on the phone and the notes on the laptop, both offline, must keep both. **Why not CRDTs:** the data is forms and short texts edited by one person; the extra machinery buys little here. The one long text that can be edited in two places gets a safety net instead (below).

**Model.** Each account has a counter (`seq`) that goes up by one with every accepted change. The server keeps one row per record with its latest state and the `seq` of its last change, and, inside the encrypted record, the `seq` at which **each field** last changed.

**Push** `POST /v1/sync/push`, up to 200 changes:

```
{ op: "put", collection, id, base, fields, data }     base   = the seq this device last saw for the record
{ op: "delete", collection, id, base }                fields = the fields it changed (null = whole record)
```

| Situation on the server | Result |
|---|---|
| Record does not exist | Created |
| `base` equals the stored `seq` | The device was up to date: its record replaces the stored one |
| Record changed since `base` | **Merge:** only the fields the device changed are laid over the stored record. If one of those fields was also changed since `base`, the device's value wins and the reply carries the value it replaced (`conflicts`) |
| Record was deleted elsewhere | The edit is dropped; the device removes its copy |
| `delete` | Always wins |

The reply gives each record's new `seq` and, after a merge, the merged record for the device to store.

**Conflict safety net.** When the replaced value is the text of something you are writing (a cover letter or an answer), the device keeps it as a named version, "From your other device", next to the text. Nothing a person wrote is silently lost. For other fields the later change simply wins.

**Pull** `GET /v1/sync/pull?since=<seq>&wait=25`: every record whose `seq` is greater than `since`, in order, in pages of 500, including deletions. With `wait`, the request stays open until something changes (long-poll), which is how a change appears on the other device within about a second without web sockets.

**Edge cases built in**

| Case | Handling |
|---|---|
| A device was away longer than deletions are remembered (180 days) | The server answers `reset`; the device compares against a full copy instead of the change feed |
| The server was restored from an older backup | The operator starts a new *epoch* (`new-epoch`); devices notice and upload everything the server lost |
| The same change sent twice (lost reply) | Harmless: the second time nothing differs, so nothing is written |
| A record or a batch is too large, or the account is over its limits | That change is `rejected` with a reason and shown in the app; the rest of the batch goes through |

Tested at three levels: the merge rules (`server/test/sync.test.ts`), two simulated devices going through the real server in one process (`app/src/sync/sync.test.ts`), and two real browsers (`app/e2e/sync.mjs`).

## 5. Backend (D10)

One process, started with `node src/main.ts`. Fastify for HTTP, zod for every input, and Node's own SQLite, Argon2id and TypeScript support. See [server/README.md](../server/README.md) for running and operating it.

```
server/src/
  main.ts  app.ts  config.ts     start-up, HTTP hardening, settings
  db.ts  crypto.ts               schema + migrations, encryption at rest
  auth/                          sign-up, sign-in, sessions, passwords, Google
  account/                       devices, activity, export, deletion
  sync/  blobs.ts                merge + change feed, encrypted files
  audit.ts  jobs.ts  cli.ts      security log, retention clean-up, operator commands
```

**Tables:** `users`, `identities` (Google links), `sessions`, `email_codes`, `login_throttle`, `oauth_states`, `link_intents`, `login_tickets`, `records`, `blobs`, `audit_log`. Every row of user data carries its `user_id`, and every query takes the account from the verified session, never from the request.

**Deliberate limits of this design** (fine for local testing and a small deployment; listed so nobody is surprised):

- **One instance.** Waiting devices are woken from memory and rate limits are counted in memory. Running several instances needs a shared channel for both and a server database instead of SQLite.
- **SQLite.** One writer at a time. Comfortable for thousands of accounts of this size, not for a large service.
- **Not deployed.** It is built to be deployable (Dockerfile, production checks at start-up, backups, key rotation) but has only been run locally. The checklist is in [SECURITY.md](SECURITY.md).

## 6. Accounts and sessions (D11)

The reasoning for each rule is in [SECURITY.md](SECURITY.md); this is the shape.

- **Sign-up** with email + password; the address is confirmed with an emailed code before any session exists, and the code only works on the device that signed up (or that has since signed in with the password). **Or Google**, which needs no password, for Gmail and Google Workspace addresses.
- **Two tokens.** A short-lived access token (10 minutes) authorises requests. A long-lived refresh token gets new access tokens, changes on every use, and ends the session if an old one is ever replayed.
- **Where the refresh token lives** depends on the device: in browsers, in a cookie that scripts cannot read; in the phone apps, in the Keychain / Keystore.
- **One session per device**, listed in the app with last use; any can be ended from any other. A password change ends all the others.
- **Sensitive actions** (changing email or password, deleting the account, removing Google) ask for the password again.
- **Google sign-in** runs through the server, which holds the client secret: the app opens the system browser, and gets back a one-time ticket that only it can redeem ([GOOGLE_SIGN_IN.md](GOOGLE_SIGN_IN.md)). The same flow serves web, iOS and Android.
- **Leaving:** export everything as a ZIP, or delete the account, which erases its records, files and sessions at once.

## 7. Security, privacy and governance

- Threats and answers: [SECURITY.md](SECURITY.md).
- What is stored, where, for how long, and who can reach it: [DATA_GOVERNANCE.md](DATA_GOVERNANCE.md).
- AI: only the posting or document being processed and the vault entries picked for that task are sent, from the device, with the person's own key. "Logistics" entries (salary etc.) are never sent for evidence matching.
- Email: the app never reads a main inbox ([EMAIL.md](EMAIL.md)).

## 8. Repository layout

```
app/                 the app: web, Android (android/), iOS (ios/)
  src/core/          types, domain rules, parsers (no UI, no storage)
  src/ui/            screens and components
  src/sync/          change tracking, API client, engine, session, Google
  src/ai/            provider-agnostic AI layer
  src/db.ts          local database
  e2e/               real-browser runs against the real backend
server/              the backend (§5)
shared/protocol.ts   the API contract
docs/
.github/workflows/   tests, Android APK, iOS simulator build
```

Tooling: npm, TypeScript strict, zod at every boundary, Vitest for the app, `node --test` for the server, Playwright for the browser runs.

## 9. AI pipeline (D3)

**Implemented (Phase 2, step 1):**

```
feature ──► AiTask { name, system, prompt, schema (zod), maxOutputTokens, effort }
             │
             ▼  runAi(task)             src/ai/run.ts: reads Settings, logs token usage + cost estimate
         AiProvider.generate(task)     src/ai/types.ts: the provider-agnostic contract
             │
             ├─ AnthropicProvider      src/ai/providers/anthropic.ts: official SDK, structured outputs
             ├─ MistralProvider        src/ai/providers/mistral.ts: chat completions, strict JSON schema
             └─ (more)                 add a file + one case in src/ai/registry.ts
```

- Every provider returns data that passes the task's zod schema, or throws `AiError` with a common kind
  (`auth`, `rate_limit`, `network`, `refused`, `truncated`, `invalid_output`, `bad_request`, `provider`, `not_configured`).
- Provider and model are chosen in Settings and follow you between devices. The **API keys are kept on the device only** (table `local`, never uploaded): each device needs its key entered once.
- Tests: fake-API unit tests per adapter; `src/ai/live.test.ts` makes real calls when `AI_LIVE=mistral` is set (Mistral verified live). Calls go straight from the phone to the provider.
- Adapters are loaded only when an AI feature is used, so the app starts as fast as without AI.
- First feature: **Analyse with AI** on the Requirements tab (`src/ai/tasks/analysePosting.ts`): classifies the posting,
  replaces only requirements the user has not touched, and fills empty overview fields (deadline, location, work model, salary).
- **Extract entries with AI** on a vault document (`src/ai/tasks/extractEntries.ts`): proposes vault entries from the document's
  text; the user checks which to add (likely duplicates start unchecked). Rules forbid invented facts (no guessed end dates or skill levels).
- **Suggest evidence** on the Requirements tab (`src/ai/tasks/matchEvidence.ts`): for each must/nice requirement, proposes vault
  entries, a strong/weak/gap rating and a one-line reason; the user picks which to apply. Logistics entries (salary etc.) are never sent.
  Requirements and entries are numbered R1…/E1… in the prompt, and the answer schema only allows the codes that exist in that
  request, so the model cannot link something that is not in the vault.
- Every AI result is a proposal shown for review; nothing is written to the vault or the requirements without the user confirming.

**Original plan (kept for reference):**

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
- **AI provider interface** (`AiProvider`), so switching or adding a provider later stays contained.
- **Cost control:** a token counter per call, a monthly budget setting, and a warning when 80% is reached. Cost per application is shown.
- **Evaluation:** fixtures of real postings + a sample vault under `app/src/ai`, with snapshot tests on extraction.

## 10. Job posting retrieval

See [JOB_SOURCES.md](JOB_SOURCES.md). The phone apps fetch directly using native HTTP, so there are no browser CORS limits. In the web app, sources that do not allow cross-site requests fall back to pasting the job text.

## 11. What is next

1. Run it on real devices (iOS and Android) and fix what only shows there.
2. Deploy the backend (HTTPS, SMTP, backups): see the checklist in [SECURITY.md](SECURITY.md).
3. Then, in no fixed order: share-sheet target, calendar view, app lock, password-less sign-in (passkeys), end-to-end encryption as an option, desktop shell.
