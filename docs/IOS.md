# The iOS app

The iOS app is the same code as the web app, inside a native shell made with Capacitor. The Xcode project is in [`app/ios/`](../app/ios/) and is checked in. Every push that touches it is compiled and started in an iOS Simulator on GitHub (Actions → *Build iOS app*), so the project is known to build and launch.

## What you need

- A Mac with **Xcode 16** or newer (the GitHub build uses 16.4). The app runs on iOS 15 and later
- **Node 24**
- To run on your own iPhone: an Apple ID (free is enough for your own device; the app then expires after 7 days and must be reinstalled). To give it to others (TestFlight, App Store): the Apple Developer Program

No CocoaPods: the project uses Swift Package Manager, and Xcode fetches what it needs the first time.

## Run it in the Simulator

```bash
cd app
npm install
npm run ios:sync     # builds the web code and copies it into the Xcode project
npm run ios:open     # opens Xcode
```

In Xcode choose an iPhone simulator and press **Run**.

Without a server the app runs on the device only. To try accounts, start the backend on the same Mac (`cd server && npm start`) and build with `VITE_ACCOUNTS=on VITE_API_URL=http://localhost:8787 npm run ios:sync` (in the Simulator, `localhost` is your Mac), then create an account. The confirmation code is at http://localhost:8787/dev/outbox.

## Run it on your iPhone

1. In Xcode: select the **App** target → *Signing & Capabilities* → tick *Automatically manage signing* and choose your team. If the identifier `app.applycator` is taken, change it to something of your own (and the same in `app/capacitor.config.ts`).
2. Connect the phone, select it as the destination, press **Run**. The first time, allow the developer on the phone under *Settings → General → VPN & Device Management*.
3. Start the server so the phone can reach it: `HOST=0.0.0.0 npm start`. Enter `http://<your Mac's address>:8787` in the app (find the address under *System Settings → Wi-Fi → Details*). iOS asks once for permission to find devices on your network: allow it.

For a build that already knows its server: `VITE_API_URL=https://your-server npm run ios:sync`.

## After changing the app

Web code only: `npm run ios:sync`, then Run again in Xcode. Nothing else.

After adding or updating a Capacitor plugin: `npm run ios:sync` updates `ios/App/CapApp-SPM/Package.swift`; commit that file.

## What is set up natively

| Thing | Where | Why |
|---|---|---|
| App icon and launch screen (light and dark) | `ios/App/App/Assets.xcassets`, drawn by `npm run icons` | The Applycator mark |
| Link `applycator://` | `Info.plist` → `CFBundleURLTypes` | The system browser returns here after "Continue with Google" |
| Plain http on the local network only | `Info.plist` → `NSAllowsLocalNetworking`, `NSLocalNetworkUsageDescription` | Reaching a server on your own computer. Everything else must be https |
| Session token in the Keychain | `@aparajita/capacitor-secure-storage` | Not readable by other apps, not copied to backups or other devices |
| Keyboard resizes the page | `capacitor.config.ts` → `Keyboard.resize: 'native'` | The writing workspace's bottom bar stays above the keyboard |
| No export-compliance question | `Info.plist` → `ITSAppUsesNonExemptEncryption = false` | The app only uses the encryption built into iOS (https, Keychain) |
| Notch and home indicator | The page itself (`viewport-fit=cover` + safe-area insets) | Content never hides under them |

Plugins in use: App (links), Browser (Google sign-in), Filesystem and Share (exports), Keyboard, Local Notifications (reminders), Secure Storage.

## What has and has not been checked

- **Checked on GitHub's Macs, on every change to the native side:** the project compiles with all plugins; the app is installed and started in an iPhone simulator, is still running after 20 seconds, and a picture of its first screen is kept (Actions → *Build iOS app* → artifact `applycator-ios-first-screen`). That picture shows the welcome screen in the new design.
- **Checked in a browser at phone size:** everything the app does, through the end-to-end tests and the accessibility audit. It is the same code.
- **Not checked yet, because it needs hands on a device or the Simulator:** this work was done on a machine without Xcode. On the first run, look at: the keyboard on the writing workspace, the return from Google sign-in, the session surviving a restart (Keychain), file export through the share sheet, and reminder notifications (the phone asks for permission the first time there is something to remind about, not at launch).

## Shipping it

1. Set the version in Xcode (*General → Identity*).
2. Build with the production server address baked in.
3. *Product → Archive*, then *Distribute App* → TestFlight.

App Store review will want the privacy details from [DATA_GOVERNANCE.md](DATA_GOVERNANCE.md) (data linked to the user: email, name, user content; no tracking), a working account-deletion path in the app (present: Settings → Account → Delete account), and a demo account.
