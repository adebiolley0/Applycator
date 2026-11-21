# Applycator: Security

What is protected, against what, and how. Most rows below are checked by a test in `server/test/` or `app/src/sync/sync.test.ts`; the test names read like the rows.

## Reporting a problem

If you find a security problem, do not open a public issue. Use the repository's **Security → Report a vulnerability** on GitHub (private advisory). Before the service is public, add a contact address here.

## What is worth protecting

| Asset | Why it matters |
|---|---|
| The vault and applications | A person's whole career history, salary expectations, where they are applying |
| Uploaded documents | CVs, diplomas, references |
| The account (password, sessions) | Whoever holds a session can read all of the above |
| AI provider keys | They cost money if stolen. **They never reach the server** |

## Threats and what answers them

### Someone tries to get into an account

| Threat | Answer |
|---|---|
| Guessing passwords | Argon2id hashes (64 MiB, 3 passes). After 5 wrong tries an address is locked for 1 minute, doubling up to 15; the same for addresses that have no account, so the lock reveals nothing. Rate limits per network address on every sign-in route |
| Weak passwords | At least 10 characters; common passwords, repeated characters, and the person's own email or name are refused |
| Finding out who has an account | Sign-up, "forgot password" and "resend code" answer the same whether or not the address exists; the difference is only in the email sent. A wrong password and an unknown address give the identical answer, after the same amount of work |
| Guessing an emailed code | Codes are single-use and time-limited (6 digits / 30 minutes to confirm an address, 8 digits / 15 minutes to reset a password), cancelled after 5 wrong tries, and limited to 6 per hour |
| Signing up with someone else's address to hijack them later | An unconfirmed sign-up has no session. If the real owner later signs up or signs in with Google, the unconfirmed password is discarded |
| Stolen database | Passwords are hashed with a server-held pepper; emailed codes, tickets and OAuth state are stored only as keyed hashes; records and files are encrypted (below) |

### Someone steals a session

| Threat | Answer |
|---|---|
| Script injection reading the session in a browser | The long-lived token is in an `HttpOnly`, `SameSite=Strict` cookie limited to `/v1/auth`; scripts cannot read it. The short-lived access token (10 minutes) is kept in memory only. A strict Content-Security-Policy allows no inline or foreign scripts |
| Another website using the visitor's cookie (CSRF) | The cookie is only honoured from a known origin, with a custom header, and never on cross-site requests. All other endpoints need the access token in a header, which a foreign site cannot add |
| A copied refresh token | Each refresh token works once. Using an old one ends the session for everyone holding it and is logged. A browser token that shows up outside its cookie ends the session too |
| A lost or sold phone | The account screen lists every device; any can be signed out, or all others at once. Changing or resetting the password signs out all other devices. Sessions end after 30 days unused and after 180 days at most |
| Token on a phone | Stored in the iOS Keychain / Android Keystore, excluded from backups and device transfers |

Sign-ins from a device not seen before, password and email changes, and Google being added or removed all send a notice to the account's address.

### Sign in with Google

| Threat | Answer |
|---|---|
| Forged or replayed identity tokens | The server exchanges the code itself (with the client secret and PKCE) and verifies the ID token: Google's signature (RS256 only), issuer, audience, expiry, and a nonce tied to this attempt. Unsigned, HMAC-signed, wrong-audience, wrong-issuer, expired and replayed tokens are all rejected in tests |
| Planting a sign-in in the victim's browser | The attempt is bound to the browser that started it by a cookie and works once |
| Redirecting the result to an attacker | The return address is chosen by the server from its own configuration, never taken from the request |
| Another phone app catching the return link | The app gets a single-use, 2-minute ticket that only works with a secret the app generated before starting; the ticket alone is useless |
| Attaching an attacker's Google account to a victim | Linking starts from an authenticated request and its one-time link; a Google account already used by one Applycator account cannot be attached to another |
| Unverified Google addresses | Refused |

### Someone reaches the data at rest or in transit

| Threat | Answer |
|---|---|
| Reading another account's data | Every query is scoped by the account taken from the verified session; record and file ids from the client are never trusted to pick an account. Tested: another account sees nothing and cannot overwrite or delete |
| Stolen disk, backup or database dump | Every record and file is encrypted with AES-256-GCM under a key that is not in the database. The ciphertext is bound to its account and record, so it cannot be moved between rows. Keys can be rotated (`rekey`) |
| Network eavesdropping | Production requires `https://`; HSTS is sent; release builds of the Android app refuse plain http, iOS allows it only for addresses on the local network (for testing) |
| A malicious uploaded file | Files are served as downloads with `nosniff` and a sandboxing policy; names are never used as paths |
| Path tricks | File ids must match a strict pattern before they touch the file system |

### Someone tries to break or overload the server

Request bodies are size-limited everywhere (256 KB by default, 8 MB for sync, 25 MB per file); records, files and total storage have per-account limits; every route is rate-limited; one account cannot hold more than 20 waiting requests; password hashing is queued so a burst cannot exhaust memory. Errors never include stack traces or internal detail. Logs contain request paths only: no query strings, bodies, tokens or cookies.

### The operator

There is no admin API or admin login. Operator actions are commands on the server machine (`npm run admin`), each written to the audit log. The server stores records without reading them: it has no code path that interprets the contents of a vault.

## What is deliberately not protected

- **The server operator can read your data.** Encryption at rest protects disks and backups, not against whoever runs the server and holds the key. End-to-end encryption (where the server could not read anything) would rule out password reset and Google sign-in as they work today; it is a possible later step.
- **A device you are signed in on holds your data unencrypted** in the browser's or app's own storage, protected by the device's lock and sandbox. Signing out erases it.
- **The web app over plain http on a local network** is for testing only.

## Checklist before going public

- [ ] HTTPS in front, `TRUST_PROXY` set, `PUBLIC_URL` correct
- [ ] `APP_SECRET` and `DATA_ENCRYPTION_KEYS` generated, stored in a secrets manager, backed up separately from the data
- [ ] `SIGNUP_MODE` chosen; SMTP configured and tested
- [ ] Backups scheduled, a restore rehearsed (`new-epoch` afterwards)
- [ ] `npm audit` clean (it runs in CI) and dependencies updated
- [ ] An independent security review of `server/src/auth` and `server/src/sync`
