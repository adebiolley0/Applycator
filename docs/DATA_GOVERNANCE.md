# Applycator: Data governance

Who is responsible for what data, how long it is kept, who can reach it, and what the people it belongs to can do about it. Written for whoever operates an Applycator server.

## Roles

| Role | Who | Responsible for |
|---|---|---|
| **Account owner** | Each person using the app | Their own data. They can see, export, correct and erase it without asking anyone |
| **Operator** | Whoever runs the server (today: you, locally) | Keeping the server patched, the secrets safe, the backups working, and these rules followed. Legally the "controller" of the personal data on the server |
| **Outside parties** | Google (only for people who choose Google sign-in); the AI provider a person configures | See "What leaves the system" |

There is no "admin" who browses user data. The operator's tools (`npm run admin`) show account metadata (address, counts, sizes) and never record contents. Reading contents would take the encryption key and custom code; treat doing so as an incident unless the owner asked for it.

## What is stored

| Data | Where | Why | Kept until |
|---|---|---|---|
| Applications, vault entries, drafts, notes, interviews, tasks, contacts, settings | The person's devices; the server when they have an account (encrypted) | To be the product: track applications and keep devices in step | The owner deletes it, or the account |
| Uploaded documents (CVs, certificates) | Same | Same | Same |
| Deleted records | Server: a marker without content, so other devices learn of the deletion | Sync correctness | 180 days, then gone |
| Email address, name | Server | Sign-in, security notices | Account deletion |
| Password | Server: a one-way Argon2id hash only | Sign-in | Changed or account deleted |
| Google account identifier and address | Server, only with Google sign-in | Recognise the person at the next sign-in | Google is disconnected, or account deleted |
| Devices signed in: device name, platform, IP address, browser, times | Server | Let the owner see and end sessions | 30 days after a session ends |
| Security activity: sign-ins, failed attempts, password / email / Google changes, exports, with time, IP address and browser | Server | Detect and investigate misuse; show the owner what happened on their account | 180 days |
| Which terms were accepted, and when | Server | Proof of agreement | Account deletion |
| Sign-ups never confirmed | Server | Pending confirmation | 7 days |
| AI provider API keys | **Only** the device they were typed on | To call the provider from that device | The owner removes them |
| AI usage counts | Only the device | Show cost estimates | The owner erases the device |

The retention periods are settings (`AUDIT_RETENTION_DAYS`, `TOMBSTONE_RETENTION_DAYS`, `UNVERIFIED_ACCOUNT_DAYS`, session lifetimes) and are enforced by a clean-up that runs at start-up and every hour (`server/src/jobs.ts`). It is tested.

Not collected at all: analytics, advertising identifiers, location, contacts from the phone, the person's inbox.

## What leaves the system

| To | What | When |
|---|---|---|
| Google | Nothing from Applycator. Google tells Applycator the person's Google identifier, address and name | Only when the person chooses "Continue with Google" |
| The AI provider the person chose (Anthropic or Mistral) | The text one AI action needs: one posting, one document, or requirements plus vault entries (never "logistics" entries such as salary) | Only when the person presses an AI action, directly from their device with their own key. **The Applycator server is not involved and never sees it** |
| Job sites | The request for a posting the person asked to read | When they press "Read posting" |
| The email provider (SMTP) | The person's address and the message: codes and security notices, plain text, no tracking | Sign-up, reset, security events |

## What people can do with their data

All of it is in the app, under **Settings → Account**, without contacting the operator.

| Right | How |
|---|---|
| See what is stored | The app shows all of it; "Recent activity" shows the security log; "Devices" shows sessions |
| Take it away | **Download my data**: a ZIP with the profile, the activity log, every record as JSON and every file as uploaded |
| Correct it | Edit it in the app; name and address under Account |
| Erase it | **Delete account**: erases the profile, sign-in methods, sessions, every record, every file and the activity log from the server at once. One anonymous log line remains, saying that an account was deleted. Backups made before then still hold the data until they expire: keep backup retention short and state it |
| Withdraw from Google sign-in | Add a password, then remove Google under Account |
| Stop using the server | Sign out (the device is erased; the account keeps the data), or delete the account |

If someone asks the operator directly: `npm run admin -- user <email>` to find them, `delete <email> --yes` to erase, and the export is theirs to download while signed in.

## Controls the operator relies on

| Control | Where |
|---|---|
| Accounts can only be created by people you allow | `SIGNUP_MODE=allowlist` or `closed` |
| Every security-relevant action is recorded, with who and from where | `audit_log` table; `npm run admin -- audit` |
| Operator actions are recorded too, marked as the operator's | Same log, `actor = operator` |
| An account can be blocked at once | `npm run admin -- disable <email>` (also ends its sessions) |
| Data is encrypted where stored; keys can be rotated without downtime | `DATA_ENCRYPTION_KEYS`, `npm run admin -- rekey` |
| Secrets are not in the code or the repository | Environment only; the server refuses to start in production without them; `.env` is git-ignored |
| Dependencies are few, pinned by lockfiles, and checked for known vulnerabilities on every push | `.github/workflows/ci.yml` (`npm audit`) |
| Every change is tested before it is built into the apps | Same workflow: backend tests, sync tests on two simulated devices, browser runs |
| Consistent backups, and a defined step after a restore | `npm run admin -- backup`, then `new-epoch` |

## If something goes wrong

1. **Contain.** `disable` the affected accounts, or `signout` them. If a secret may have leaked: rotate the data key (`rekey`); rotate `APP_SECRET` only if it leaked itself (it signs everyone out and forces password resets, which is what you want then).
2. **Understand.** `npm run admin -- audit 1000` shows sign-ins, failures, token reuse ("a sign-in token was used twice") and changes, with addresses and times.
3. **Tell people.** Affected account owners, and, where the law requires it (in the EU: the data protection authority within 72 hours of becoming aware of a breach of personal data).
4. **Fix and write down** what happened and what changed.

## Open points before offering this to others

- Name the operator and a contact address in the app's "What Applycator stores, and where" page, and have that text and the terms reviewed by someone qualified. They are drafts.
- Decide where the server runs; that decides which data-protection law applies and whether data leaves the person's region.
- Choose an email provider and sign a data-processing agreement with it.
- Decide how long backups are kept (that is how long deleted data can still exist).
- Consider end-to-end encryption if the operator should not be able to read the data at all (see docs/SECURITY.md).
