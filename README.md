# Applycator

Start, manage and track job applications. Applycator keeps your career data in one place (a "vault"), reads job postings, works out what each application needs, and helps you write CVs, cover letters and form answers.

It runs as an **iOS app**, an **Android app** and a **web app** from one codebase, and keeps your data **in step across all your devices** through its own backend. It also still works with no account at all, entirely on one device.

| Part | Where | What it is |
|---|---|---|
| App | [`app/`](app/) | React + TypeScript. The web app, and (wrapped with Capacitor) the iOS and Android apps |
| Backend | [`server/`](server/) | Accounts, sync, encrypted storage, Google sign-in. Node 24, no native modules |
| Contract | [`shared/`](shared/) | The API types both sides compile against |

## Try it on your computer

You need **Node 24.7 or newer** (`node --version`).

```bash
# 1. Build the web app
cd app && npm install && npm run build

# 2. Start the backend. It also serves the web app.
cd ../server && npm install && npm start
```

Open **http://localhost:8787**. Create an account; the confirmation code is not emailed while testing, it is shown in the terminal and at **http://localhost:8787/dev/outbox**. Open the same address in a second browser (or a private window), sign in, and watch a change made in one appear in the other.

Nothing needs configuring for this: the server creates its own secrets and database under `server/data/`. Delete that folder to start over.

To work on the app with instant reload, run `npm run dev` in `app/` while the server runs, and open the address it prints.

## The phone apps

Both apps are the same web code inside a native shell. People choose between signing in (Google, shown as "coming soon" for now) and using the app on the device only; they are never asked for a server address.

**Accounts are off for now.** Turn them on with `VITE_ACCOUNTS=on` at build time, or in a browser with `localStorage.setItem('applycator.accounts', 'on')` (development and the end-to-end tests). The email and password screens (`#/signin/email`, `#/signup`) are only reachable with accounts on.

- **Android:** every push builds a debug APK (GitHub → Actions → *Build Android app* → `applycator-debug-apk`). Install it on the phone. To build yourself: `cd app && npm run android:sync && cd android && ./gradlew assembleDebug`.
- **iOS:** needs a Mac with Xcode. `cd app && npm install && npm run ios:sync && npm run ios:open`, then press Run. Details, including running on your own iPhone: [docs/IOS.md](docs/IOS.md).

The phone apps reach the server at the address built into them: `VITE_ACCOUNTS=on VITE_API_URL=https://your-server npm run build` (for a server on your computer, its address on your network, for example `http://192.168.1.20:8787`, with the server started as `HOST=0.0.0.0 npm start`).

## Sign in with Google

Everything for it is built and tested against a stand-in for Google. To switch it on you need your own Google credentials (two values): [docs/GOOGLE_SIGN_IN.md](docs/GOOGLE_SIGN_IN.md). Until then the button simply does not appear.

## Tests

```bash
cd server && npm test          # 96 tests: accounts, sessions, sync, files, Google sign-in, hardening
cd app && npm test             # unit tests + two simulated devices syncing through the real backend
cd app && npm run build && npm run e2e   # real browsers (needs Playwright): local use; accounts and sync on two devices;
                                         # and an accessibility audit of every screen (npm run a11y on its own)
```

## Documentation

| Doc | What's in it |
|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Vision, concepts, user flows, roadmap |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit: local-first storage, sync, backend, decisions |
| [docs/DESIGN.md](docs/DESIGN.md) | The design language: colours, type, components, rules |
| [docs/I18N.md](docs/I18N.md) | The six languages: how translation works, the glossary, rules for translators |
| [docs/SECURITY.md](docs/SECURITY.md) | Threats considered and how each is handled |
| [docs/DATA_GOVERNANCE.md](docs/DATA_GOVERNANCE.md) | What is stored, for how long, who can reach it, your users' rights |
| [docs/GOOGLE_SIGN_IN.md](docs/GOOGLE_SIGN_IN.md) | Turning on Google sign-in |
| [docs/IOS.md](docs/IOS.md) | Building and running the iOS app |
| [server/README.md](server/README.md) | Running, configuring, backing up and operating the backend |
| [docs/EMAIL.md](docs/EMAIL.md), [docs/JOB_SOURCES.md](docs/JOB_SOURCES.md) | Email integration plan; how postings are read |

## What the app does

- **Applications:** pipeline at a glance, list / board / company views, a "Needs attention" agenda, filters
- **New application:** paste a job link (Greenhouse, Lever and Ashby are read through their public APIs) or the job text; requirements, deadline and form questions are extracted
- **Application folder:** requirements with evidence from your vault, items to submit, interviews, tasks, notes, people, files, the archived posting, a timeline
- **Writing workspace:** autosave, character and word limits, named versions, compare, a locked copy of what you sent, context beside the text, export to PDF / Word / text
- **Vault:** entries by type, documents (PDF text is read on the device), answer bank, quick-capture inbox
- **Reminders, email templates, search, insights**
- **AI assistance (optional):** classify a posting, extract vault entries from a CV, suggest evidence. Uses your own Anthropic or Mistral key, which stays on the device
- **Accounts and sync:** email + password or Google, your devices listed and revocable, security activity, data export, account deletion
- **Six languages:** English, French, German, Dutch, Spanish and Italian, following the device or chosen in Settings; emails and server messages too. Job postings in those languages are read as well as English ones

Not built yet: share-sheet target, calendar view, app lock, password-less sign-in, public deployment.
