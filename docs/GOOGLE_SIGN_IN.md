# Turning on "Continue with Google"

Everything is built: the server flow, the buttons, the account linking, and tests that run the whole flow against a stand-in for Google. What is missing is **your credentials**: two values from Google that identify your installation. Until they are set, the button does not appear.

## 1. Create the credentials (about five minutes)

In the [Google Cloud console](https://console.cloud.google.com/), under **Google Auth Platform** (older screens call the same pages *APIs & Services → OAuth consent screen* and *Credentials*):

1. Create a project (any name) and open **Google Auth Platform**. The first time, it asks for an app name ("Applycator"), a support email, and the audience: choose **External**.
2. **Audience:** while the app is in *Testing*, only the Google accounts listed under *Test users* can sign in. Add yours.
3. **Data access:** nothing to add. Applycator only asks who the person is (`openid`, `email`, `profile`), which needs no review by Google.
4. **Clients → Create client**, application type **Web application**. Under **Authorized redirect URIs** press *Add URI* and enter the address of your server followed by `/v1/auth/google/callback`:
   - local testing: `http://localhost:8787/v1/auth/google/callback`
   - later: `https://your-server.example/v1/auth/google/callback`
5. Copy the **Client ID** and **Client secret** (the secret is shown once; download it or copy it now).

One "Web application" client serves the web app **and** both phone apps: the phones open the system browser, which goes through the same server address. No iOS or Android client is needed.

Google's own description of these steps: [Using OAuth 2.0 for Web Server Applications](https://developers.google.com/identity/protocols/oauth2/web-server).

## 2. Give them to the server

Create `server/.env`:

```
GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
```

Restart the server (`npm start`). The start-up summary says `Google sign-in  on` and shows the redirect address it expects. It must match step 4 exactly, including `http` or `https` and with no slash at the end; if it does not, Google answers `redirect_uri_mismatch`. The secret stays on the server and is never sent to the apps.

## 3. Try it

Open http://localhost:8787, press **Continue with Google**. The first time you are asked to choose an account; after that you are returned to the app, signed in.

Also under **Settings → Account → Google → Connect** for an account that was created with a password.

## Phones and local testing

In the app, accounts are off until launch: build with `VITE_ACCOUNTS=on` (or set `localStorage` `applycator.accounts` to `on` in a browser) to see a working "Continue with Google" button.

Google only accepts redirect addresses that are `http://localhost…` or an `https://` address with a real domain name (not a bare IP address such as `192.168.1.20`). So:

| Where the app runs | Works against a server on your computer? |
|---|---|
| Web app on the same computer | Yes |
| iOS Simulator | Yes: `localhost` in the simulator is your Mac. Build with `VITE_API_URL=http://localhost:8787` |
| Android emulator | Yes, after `adb reverse tcp:8787 tcp:8787`, built with `VITE_API_URL=http://localhost:8787` |
| A real phone | Only through an `https://` address: deploy the server, or use a tunnel (for example `cloudflared tunnel --url http://localhost:8787`), set `PUBLIC_URL` to that address and add `<that address>/v1/auth/google/callback` in step 4 |

Sign-in with email and password has no such restriction and works on a real phone against `http://<your computer's address>:8787`.

## How it works (for review)

```
app ──▶ server /v1/auth/google/start ──▶ Google ──▶ server /v1/auth/google/callback
                                                        │ exchanges the code (client secret + PKCE),
                                                        │ verifies Google's signature, audience, nonce
app ◀── one-time ticket (2 minutes) ◀───────────────────┘
app ──▶ server /v1/auth/exchange  { ticket + the secret the app made up beforehand } ──▶ session
```

- The server asks Google only for who the person is (`openid email profile`). It never gets access to their mail, calendar or files.
- An account is found by its Google identifier. If none is linked yet, the address decides, **but only for addresses Google itself answers for** (Gmail, or a Google Workspace account): an existing account with that confirmed address gets Google sign-in added and its owner is told by email; otherwise a new account is created.
- A Google account registered with some other address (say an Outlook or company mailbox that is not on Workspace) is not accepted on the sign-in screen, because Google cannot say who owns that mailbox today. Its owner creates the account with email and password, then connects Google under **Settings → Account**; from then on "Continue with Google" works for them too.
- The return address is fixed by the server's configuration: the web app's own address, or `applycator://auth/callback` for the phone apps (registered in `Info.plist` and `AndroidManifest.xml`).
- The threat cases are listed in [SECURITY.md](SECURITY.md) and exercised in `server/test/google.test.ts`.

## Before a public launch

Publish the consent screen (*In production*) so that anyone can sign in, not only test users. Google asks for a privacy policy link and a verified domain at that point.
