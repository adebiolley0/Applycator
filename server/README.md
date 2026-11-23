# Applycator backend

Accounts, sync between a person's devices, encrypted storage for records and files, and Google sign-in. One Node process and one folder of data.

- **Node 24.7 or newer.** Uses the database (SQLite), password hashing (Argon2id) and TypeScript support that ship with Node, so there is nothing to compile and few dependencies (Fastify, zod, jose, nodemailer).
- **Runs TypeScript directly:** `node src/main.ts`. No build step.
- **Six languages** (English, French, German, Dutch, Spanish, Italian): errors follow the request's `Accept-Language`, emails the account's language (set at sign-up, changed with `PATCH /v1/account { locale }`). Messages live in `src/i18n/`; see [docs/I18N.md](../docs/I18N.md).

## Run it locally

```bash
npm install
npm start            # http://localhost:8787
npm run dev          # same, restarts when a file changes
npm test
```

With no settings it runs in development mode:

- data in `./data` (database, encrypted files, and the secrets it generated for itself);
- emails are **not sent**: read them in the terminal or at `/dev/outbox`;
- the built web app (`../app/dist`) is served at `/` if it exists;
- anyone who can reach the server can create an account.

Reach it from a phone on the same network with `HOST=0.0.0.0 npm start`.

## Settings

All settings are environment variables; [`.env.example`](.env.example) lists and explains them. Put them in `server/.env` and `npm start` picks them up.

In **production** (`NODE_ENV=production`) the server refuses to start without `APP_SECRET`, `DATA_ENCRYPTION_KEYS` and an `https://` `PUBLIC_URL`, and the development mailbox does not exist. Decide who may sign up with `SIGNUP_MODE` (for a personal server: `allowlist` with your own address).

**Docker** is there for a later deployment, not needed for local testing: from the repository root, `cp server/.env.example server/.env`, fill in the required values, `docker compose up --build`. The image contains the server and the built web app, runs as an unprivileged user on a read-only file system, and keeps its data in a volume. If a required setting is missing it stops with one line saying which.

## Operating it

There is no admin website to break into. Operator tasks are commands run on the machine that holds the data; each is recorded in the audit log.

```bash
npm run admin -- users                 # accounts, with record counts and storage
npm run admin -- user <email>
npm run admin -- verify <email>        # confirm an address without the emailed code
npm run admin -- disable <email>       # block an account and sign out its devices (enable undoes it)
npm run admin -- signout <email>
npm run admin -- delete <email> --yes  # erase an account and all its data
npm run admin -- audit 100             # recent security events
npm run admin -- maintenance           # run the retention clean-up now (it also runs hourly)
npm run admin -- backup <file>         # consistent copy of the database, safe while running
npm run admin -- rekey                 # re-encrypt everything with the newest data key
npm run admin -- new-epoch             # after restoring a backup (see below)
```

### Backups

Back up three things together: the database (`npm run admin -- backup /path/applycator.db`), the `data/blobs` folder, and the secrets from your environment. **Without `DATA_ENCRYPTION_KEYS` a backup cannot be read**; without `APP_SECRET` nobody can sign in with their password until they reset it.

After restoring an older backup, run `npm run admin -- new-epoch`. Devices then notice that the server went back in time and upload whatever it is missing, instead of silently diverging.

### Rotating keys

- **Data key:** add a new `id:key` pair at the front of `DATA_ENCRYPTION_KEYS`, restart, run `npm run admin -- rekey` until it reports nothing left, then remove the old pair.
- **`APP_SECRET`:** changing it signs everyone out and invalidates all passwords (people use "Forgot password"). Only do this if the secret leaked.

## API

Everything is under `/v1`; the request and response shapes are in [`../shared/protocol.ts`](../shared/protocol.ts).

| Area | Endpoints |
|---|---|
| Info | `GET /healthz`, `GET /v1/info` |
| Sign-up and sign-in | `POST /v1/auth/signup`, `verify-email`, `resend-verification`, `login`, `refresh`, `logout`, `password/forgot`, `password/reset` |
| Google | `GET /v1/auth/google/start`, `GET /v1/auth/google/callback`, `POST /v1/auth/exchange`, `POST /v1/account/google/link`, `DELETE /v1/account/google` |
| Account | `GET/PATCH /v1/account`, `POST /v1/account/password`, `POST /v1/account/email` and `email/confirm`, `GET /v1/account/sessions`, `DELETE /v1/account/sessions/:id`, `POST /v1/account/sessions/revoke-others`, `GET /v1/account/activity`, `GET /v1/account/export`, `POST /v1/account/delete` |
| Sync | `POST /v1/sync/push`, `GET /v1/sync/pull?since=&wait=` |
| Files | `PUT/GET/HEAD /v1/blobs/:collection/:id` |

Errors always look like `{ "error": { "code": "...", "message": "..." } }`; the message is safe to show to the person.

## Code map

```
src/main.ts            start-up            src/auth/routes.ts     sign-up, sign-in, reset
src/app.ts             HTTP hardening      src/auth/sessions.ts   access + refresh tokens
src/config.ts          settings            src/auth/google.ts     OpenID Connect flow
src/db.ts              schema, migrations  src/auth/passwords.ts  Argon2id, password rules
src/crypto.ts          encryption at rest  src/account/routes.ts  devices, export, deletion
src/sync/store.ts      merge logic         src/blobs.ts           encrypted files
src/sync/routes.ts     push / pull         src/jobs.ts            retention clean-up
src/audit.ts           security log        src/cli.ts             operator commands
```

How it is secured: [../docs/SECURITY.md](../docs/SECURITY.md). What it stores and for how long: [../docs/DATA_GOVERNANCE.md](../docs/DATA_GOVERNANCE.md).

## Before putting it on the internet

This was built to be deployable, but has only been run locally. Before real users:

1. Put it behind HTTPS (a reverse proxy such as Caddy or nginx) and set `TRUST_PROXY`.
2. Set `SMTP_URL` so codes can be emailed, and check they arrive (SPF/DKIM on your sending domain).
3. Set `SIGNUP_MODE` deliberately.
4. Schedule backups and test a restore.
5. One instance only for now: waiting devices are woken from memory (`src/sync/hub.ts`) and rate limits are counted in memory. Several instances would need a shared channel for both, and a move from SQLite to a server database.
6. Have the texts under "What Applycator stores, and where" reviewed, and name the operator and a contact address.
