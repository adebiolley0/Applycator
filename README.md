# Applycator

Start, manage and track job applications. Applycator keeps all your career data in one place (a "vault"), reads job postings, works out what each application needs, and uses AI to help with tailored CVs, cover letters, form answers and recruiter emails.

**Status:** Phase 1 app implemented in [`app/`](app/) (standalone, no AI). See [Run it](#run-it).
**Plan:** Phase 1 is a standalone tool (no AI) → Phase 2 AI assist (Mistral) → Phase 3 proactive AI.

| Doc | What's in it |
|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Vision, core concepts, user flows, MVP scope, roadmap |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack decision, components, data model, AI pipeline |
| [docs/EMAIL.md](docs/EMAIL.md) | Email integration that only ever sees job-related mail |
| [docs/JOB_SOURCES.md](docs/JOB_SOURCES.md) | How job postings are read from each ATS, with examples |

**Targets:** Desktop (main) · Android (Samsung Galaxy S23) · Web. **Language:** English first.

## Run it

```bash
cd app
npm install
npm run dev        # open the printed address in a browser (use a phone-sized window)
npm test           # unit tests (posting parser, job-site adapters, reminders)
npm run build && npm run e2e   # end-to-end check in a phone-sized browser (needs Playwright)
```

### Install on an Android phone

Every push builds a debug APK with GitHub Actions (workflow **Build Android app**).
Open the latest run under the repository's **Actions** tab, download the `applycator-debug-apk`
artifact, unzip it, and open `app-debug.apk` on the phone (allow "install unknown apps" when asked).

To build locally instead (needs Android Studio / the Android SDK and JDK 21):

```bash
cd app
npm run android:sync
cd android && ./gradlew assembleDebug
```

## What Phase 1 includes

- **Applications**: list, board and company views, "Needs attention" strip, filters
- **New application**: paste a job link (Greenhouse, Lever and Ashby are read through their public
  APIs; other pages through their embedded job data) or paste the job text; requirements, deadline
  and form questions are extracted without AI
- **Application folder**: overview, requirements with evidence from the vault, items to submit,
  interviews, tasks, notes, people, files, archived posting, timeline
- **Writing workspace**: autosave, character/word limits, named versions, compare, locked copy of
  what was submitted, context panel (requirements, vault, answer bank, past answers, posting),
  copy/share, cover letter export (PDF, Word, text)
- **Vault**: entries by type, documents (PDF text is read on the device; select text to create an
  entry), answer bank, quick-capture inbox
- **Reminders** (deadlines, follow-ups, interviews, tasks) as phone notifications, email templates,
  search with interview question log, insights

Not built yet: Android share-sheet target ("Share to Applycator"), calendar view, adding
interviews to the phone calendar, app lock, backup/export.

## AI (Phase 2, in progress)

Provider-agnostic layer in `app/src/ai`, with two providers: Anthropic (Claude Haiku 5.5 by default) and Mistral. Turn it on in
**Settings → AI assistant**, paste an API key, tap **Test connection**. Available so far:

- **Analyse with AI** (Requirements tab): classifies the posting's requirements.
- **Suggest evidence** (Requirements tab): proposes vault entries and a strong/weak/gap rating per requirement.
- **Extract entries with AI** (Vault → a document): turns a CV or cover letter into vault entries.

Every AI result is shown for review before anything is saved.
