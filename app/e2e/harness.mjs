// Shared set-up for the end-to-end tests: a real backend (serving the built web app) on a
// free port with a throw-away data folder, and Playwright.
// The backend needs Node 24.7 or newer; run these scripts with that version.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const appDir = resolve(here, '..');
export const serverDir = resolve(here, '..', '..', 'server');

// Playwright is expected to be installed globally (NODE_PATH) or in the project.
export const { chromium, devices } = createRequire(import.meta.url)('playwright');

const freePort = () =>
  new Promise((ok, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => ok(port));
    });
  });

/** Starts the backend. `env` adds settings (for example a stand-in for Google). */
export async function startBackend(env = {}) {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 24 || (major === 24 && minor < 7)) throw new Error(`The backend needs Node 24.7 or newer (this is ${process.versions.node}).`);
  const port = await freePort();
  const dataDir = mkdtempSync(join(tmpdir(), 'applycator-e2e-'));
  const url = `http://localhost:${port}`;
  const child = spawn(process.execPath, ['src/main.ts'], {
    cwd: serverDir,
    env: { ...process.env, NODE_ENV: 'development', PORT: String(port), DATA_DIR: dataDir, PUBLIC_URL: url, WEB_DIR: join(appDir, 'dist'), LOG_LEVEL: 'warn', RATE_LIMIT: '0', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  for (let i = 0; ; i++) {
    if (child.exitCode !== null) throw new Error(`The backend stopped while starting:\n${log}`);
    if (await fetch(`${url}/healthz`).then((r) => r.ok, () => false)) break;
    if (i > 100) throw new Error(`The backend did not start:\n${log}`);
    await new Promise((r) => setTimeout(r, 100));
  }
  return {
    url,
    dataDir,
    log: () => log,
    /** The newest email the server "sent" to an address (nothing is really sent while testing). */
    async latestEmail(to) {
      const { emails } = await fetch(`${url}/dev/outbox`, { headers: { accept: 'application/json' } }).then((r) => r.json());
      return emails.find((m) => m.to === to.toLowerCase());
    },
    async codeFor(to) {
      const mail = await this.latestEmail(to);
      if (!mail) throw new Error(`No email for ${to}`);
      return /\n {4}(\d[\d ]+\d)\n/.exec(mail.text)[1].replace(/ /g, '');
    },
    async stop() {
      child.kill('SIGTERM');
      await new Promise((r) => child.once('exit', r));
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

/** Starts the stand-in for Google's sign-in service (see server/test/fake-google.ts). */
export async function startFakeGoogle() {
  const child = spawn(process.execPath, ['test/run-fake-google.ts'], { cwd: serverDir, stdio: ['ignore', 'pipe', 'inherit'] });
  const info = await new Promise((ok, fail) => {
    child.stdout.once('data', (d) => ok(JSON.parse(String(d).split('\n')[0])));
    child.once('exit', (code) => fail(new Error(`The stand-in Google service stopped (${code})`)));
  });
  return {
    ...info,
    /** Chooses who "signs in" at the next consent screen. */
    signInAs: (person) => fetch(`${info.control}/person`, { method: 'POST', body: JSON.stringify(person) }),
    env: { GOOGLE_CLIENT_ID: info.clientId, GOOGLE_CLIENT_SECRET: info.clientSecret, GOOGLE_ISSUER: info.issuer },
    async stop() {
      child.kill('SIGTERM');
      await new Promise((r) => child.once('exit', r));
    },
  };
}

/** Collects console errors of a page, and offers the two checks every step makes. */
export function watch(page, shotsDir) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // Requests cut off by a page load or by going offline on purpose are not problems.
  const expected = (text) => /net::ERR_(INTERNET_DISCONNECTED|ABORTED|FAILED)|Failed to fetch/.test(text);
  if (shotsDir) mkdirSync(shotsDir, { recursive: true });
  const allowed = [];
  return {
    errors,
    /** Errors that were not announced beforehand with `allow`. */
    unexpected: () => errors.filter((e) => !expected(e) && !allowed.some((pattern) => pattern.test(e))),
    /** Some steps provoke an error on purpose (being signed out by another device, for example). */
    allow: (pattern) => allowed.push(pattern),
    shot: async (name) => {
      if (!shotsDir) return;
      // Let sheets and toasts finish moving before taking the picture.
      await page.waitForTimeout(350);
      await page.screenshot({ path: join(shotsDir, `${name}.png`) });
    },
    async step(name) {
      // No screen may scroll sideways.
      const [content, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      if (content > viewport) throw new Error(`${name}: page is wider than the screen (${content} > ${viewport})`);
      console.log(`✓ ${name}`);
    },
  };
}
