// Accessibility audit. Opens every main screen and dialog on a phone, a very narrow phone and a
// desktop, in light and dark, and every screen again in German (the longest language), and fails if it finds:
//   - a WCAG 2.2 A/AA problem or a best-practice problem that axe-core can detect;
//   - a screen that scrolls sideways (checked down to 320px wide);
//   - on touch screens, a control whose touch area is smaller than 44 × 44px;
//   - a dialog that lets the keyboard focus escape, or does not give it back.
// The touch area is measured by hit-testing, because what matters is where a tap lands, not the drawn box.
// Run: npm run build && npm run a11y   (Node 24.7+, Playwright; see harness.mjs)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, devices, startBackend } from './harness.mjs';
import { seedInto } from './sample-data.mjs';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const PASSWORD = 'river-stone-lantern-42';
const MIN_TARGET = 44;

const backend = await startBackend();
const base = `${backend.url}/`;
const browser = await chromium.launch();
const findings = [];
const seen = new Set();
let screens = 0;

/** In the page: the controls whose touch area is smaller than `min` in either direction. */
function smallTargets(min) {
  const out = [];
  for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role="tab"], summary')) {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (box.width === 0 || box.height === 0 || style.visibility === 'hidden' || el.disabled) continue;
    // Links inside running text are exempt (WCAG 2.5.8, "inline").
    if (el.tagName === 'A' && style.display === 'inline') continue;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    // A checkbox inside its label is operated through the label.
    const label = el.matches('input[type=checkbox], input[type=radio]') ? el.closest('label') : null;
    const r = (label ?? el).getBoundingClientRect();
    const cx = Math.round(r.left + r.width / 2);
    const cy = Math.round(r.top + r.height / 2);
    const owns = (x, y) => {
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true;
      const hit = document.elementFromPoint(x, y);
      if (!hit) return false;
      if (hit === el || el.contains(hit)) return true;
      const hitLabel = hit.closest('label');
      return Boolean(hitLabel && (hitLabel.contains(el) || (el.id && hitLabel.htmlFor === el.id)));
    };
    if (!owns(cx, cy)) continue; // behind a bar or a dialog: not reachable in this state
    const reach = (dx, dy) => {
      let d = 0;
      while (d < 30 && owns(cx + dx * (d + 1), cy + dy * (d + 1))) d++;
      return d;
    };
    const w = reach(-1, 0) + reach(1, 0) + 1;
    const h = reach(0, -1) + reach(0, 1) + 1;
    if (w < min || h < min) {
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).trim().slice(0, 40);
      out.push({ name, selector: `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`, w, h });
    }
  }
  window.scrollTo(0, 0);
  return out;
}

async function audit(page, setup, screen, touch) {
  screens++;
  await page.waitForTimeout(350);
  const add = (kind, key, detail) => {
    if (seen.has(`${kind}|${key}`)) return;
    seen.add(`${kind}|${key}`);
    findings.push({ kind, setup, screen, detail });
  };

  await page.evaluate(axeSource);
  const { violations } = await page.evaluate(() =>
    axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }, resultTypes: ['violations'] }),
  );
  const theme = setup.endsWith('dark') ? 'dark' : 'light';
  for (const v of violations) {
    for (const node of v.nodes) {
      const target = node.target.join(' ');
      add(v.tags.includes('best-practice') ? 'best practice' : 'WCAG', `${v.id}|${target}|${theme}`, `${v.id}: ${target}\n      ${(node.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 240)}`);
    }
  }

  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (over > 1) add('sideways scroll', `${setup}|${screen}`, `the page is ${over}px wider than the screen`);

  if (touch) {
    for (const t of await page.evaluate(smallTargets, MIN_TARGET)) add('touch target', `${t.selector}|${t.name}`, `"${t.name}" (${t.selector}) reacts over ${t.w} × ${t.h}px`);
  }
}

const setups = [
  { name: 'phone-light', options: devices['iPhone 14'], account: true, touch: true },
  { name: 'phone-dark', options: { ...devices['iPhone 14'], colorScheme: 'dark' }, account: false, touch: false },
  { name: 'narrow-light', options: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, account: false, touch: true },
  { name: 'desktop-light', options: { viewport: { width: 1440, height: 900 } }, account: true, touch: false },
  { name: 'desktop-dark', options: { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }, account: true, touch: false },
  // German runs longest of the six languages: if a label fits in German, it fits everywhere.
  { name: 'phone-de', options: { ...devices['iPhone 14'], locale: 'de-DE' }, german: true, touch: true },
  { name: 'narrow-de', options: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-DE' }, german: true, touch: true },
  { name: 'desktop-de', options: { viewport: { width: 1440, height: 900 }, locale: 'de-DE' }, german: true, touch: false },
];

/** The screens reached by address alone, for runs in a language whose button names the script does not know. */
const ROUTES = [
  ['/', 'applications'],
  ['/new', 'new application'],
  ['/company/c1', 'company'],
  ...['overview', 'requirements', 'submit', 'interviews', 'tasks', 'notes', 'people', 'files', 'posting', 'timeline'].map((tab) => [`/app/a1?tab=${tab}`, `application: ${tab}`]),
  ['/app/a1/write/s2', 'workspace: letter'],
  ['/app/a1/write/s3', 'workspace: question with a limit'],
  ...['entries', 'documents', 'answers', 'inbox'].map((tab) => [`/vault?tab=${tab}`, `vault: ${tab}`]),
  ['/search', 'search'],
  ['/insights', 'insights'],
  ['/settings', 'settings'],
];

try {
  for (const setup of setups) {
    // The audit script is injected into the page, which the app's own content policy would refuse.
    const context = await browser.newContext({ ...setup.options, bypassCSP: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const go = async (hash) => {
      await page.goto(`${base}#${hash}`);
      await page.waitForTimeout(250);
    };
    const check = (screen) => audit(page, setup.name, screen, setup.touch);
    /** The sign-in screens as shipped, then the account screens that are only there with accounts turned on (ends on sign-up). */
    const authScreens = async () => {
      for (const [hash, screen] of [['/signin', 'sign in'], ['/privacy', 'what is stored']]) {
        await go(hash);
        await check(screen);
      }
      await page.evaluate(() => localStorage.setItem('applycator.accounts', 'on'));
      for (const [hash, screen] of [['/welcome', 'welcome with accounts'], ['/signin/email', 'sign in with email'], ['/forgot', 'forgot password'], ['/signup', 'sign up']]) {
        await go(hash);
        await check(screen);
      }
    };
    /** Opens a dialog on the current screen and checks it; the page is reloaded afterwards to close it. */
    const dialog = async (screen, open) => {
      await open();
      await check(screen);
      await page.reload();
    };

    if (setup.german) {
      // The device is set to German: the app must come up in German without being asked.
      await page.goto(base);
      await page.locator('.auth').waitFor();
      if ((await page.evaluate(() => document.documentElement.lang)) !== 'de') {
        findings.push({ kind: 'language', setup: setup.name, screen: 'welcome', detail: 'a German device did not get the German app' });
      }
      await check('welcome');
      await authScreens();
      await seedInto(page);
      for (const [hash, screen] of ROUTES) {
        await go(hash);
        await check(screen);
      }
      if (errors.length) findings.push({ kind: 'page error', setup: setup.name, screen: '-', detail: errors.join('\n      ') });
      console.log(`✓ ${setup.name}`);
      await context.close();
      continue;
    }

    // --- Before signing in
    await page.goto(base);
    await page.getByRole('button', { name: 'Continue on this device only' }).waitFor();
    await check('welcome');
    await authScreens();

    if (setup.account) {
      const email = `${setup.name}@example.com`;
      await page.getByLabel('Your name').fill('Jane Doe');
      await page.getByLabel('Email').fill(email);
      await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
      await page.getByRole('checkbox').check();
      await page.getByRole('button', { name: 'Create account' }).click();
      await page.getByRole('heading', { name: 'Check your email' }).waitFor();
      await check('confirm email');
      await page.getByLabel('Code').fill(await backend.codeFor(email));
      await page.getByRole('button', { name: 'Confirm' }).click();
      await page.getByText('Start your first application').waitFor();
    }
    await seedInto(page);

    // --- Applications
    await go('/');
    await page.getByText('Needs attention').first().waitFor();
    await check('applications');
    await page.getByRole('tab', { name: 'Board' }).click();
    await check('board');
    await page.getByRole('tab', { name: 'Companies' }).click();
    await check('companies');
    await go('/new');
    await check('new application');
    await go('/company/c1');
    await check('company');

    // --- One application
    for (const tab of ['overview', 'requirements', 'submit', 'interviews', 'tasks', 'notes', 'people', 'files', 'posting', 'timeline']) {
      await go(`/app/a1?tab=${tab}`);
      await check(`application: ${tab}`);
    }
    await go('/app/a1');
    await dialog('write email', () => page.getByRole('button', { name: 'Write email' }).click());
    await go('/app/a1?tab=requirements');
    await dialog('link evidence', () => page.getByRole('button', { name: /^Evidence/ }).first().click());
    await dialog('confirm deletion', () => page.getByRole('button', { name: 'Delete requirement' }).first().click());
    await go('/app/a1?tab=interviews');
    await dialog('interview', () => page.getByRole('button', { name: /System design/ }).click());

    // --- Keyboard: a dialog keeps the focus, Escape closes only the top one, focus returns to where it was
    if (!setup.touch && setup.name.endsWith('light')) {
      const inDialog = () => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')));
      const dialogs = () => page.getByRole('dialog').count();
      const problem = (detail) => findings.push({ kind: 'keyboard', setup: setup.name, screen: 'interview', detail });
      await go('/app/a1?tab=interviews');
      const opener = page.getByRole('button', { name: /System design/ });
      await opener.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('dialog').waitFor();
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press(i % 7 === 6 ? 'Shift+Tab' : 'Tab');
        if (!(await inDialog())) {
          problem(`after ${i + 1} presses of Tab the focus left the dialog`);
          break;
        }
      }
      await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
      await page.getByRole('heading', { name: 'Delete this interview?' }).waitFor();
      if ((await page.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Cancel') problem('a dangerous question should start with the focus on Cancel');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      if ((await dialogs()) !== 1) problem(`Escape on the question left ${await dialogs()} dialogs open instead of 1`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      if ((await dialogs()) !== 0) problem('Escape did not close the dialog');
      if (!(await opener.evaluate((el) => el === document.activeElement))) problem('the focus did not return to the control that opened the dialog');
      screens++;
    }

    // --- Writing workspace
    await go('/app/a1/write/s2');
    await check('workspace: letter');
    if (page.viewportSize().width < 960) await dialog('workspace: context', () => page.getByRole('button', { name: 'Context' }).click());
    await dialog('workspace: versions', () => page.getByRole('button', { name: /^Versions/ }).click());
    await dialog('workspace: more', () => page.getByRole('button', { name: 'More' }).click());
    await go('/app/a1/write/s3');
    await check('workspace: question with a limit');

    // --- Vault, search, insights, settings
    for (const tab of ['entries', 'documents', 'answers', 'inbox']) {
      await go(`/vault?tab=${tab}`);
      await check(`vault: ${tab}`);
    }
    await go('/vault?tab=entries');
    await dialog('vault entry', () => page.getByRole('button', { name: /Senior Data Engineer/ }).first().click());
    await go('/vault?tab=answers');
    await dialog('vault answer', () => page.getByRole('button', { name: /Why do you want to work here/ }).first().click());
    await go('/search');
    await check('search');
    await go('/insights');
    await check('insights');
    await go('/settings');
    await check('settings');

    // --- Account
    if (setup.account) {
      const ready = () => page.getByText('This device', { exact: true }).waitFor();
      await go('/account');
      await ready();
      await check('account');
      await dialog('recent activity', () => page.getByRole('button', { name: 'Recent activity' }).click());
      await ready();
      await dialog('change email', () => page.getByRole('button', { name: 'Change', exact: true }).first().click());
      await ready();
      await dialog('change password', () => page.getByRole('button', { name: 'Change', exact: true }).nth(1).click());
      await ready();
      await dialog('delete account', () => page.getByRole('button', { name: 'Delete', exact: true }).click());
    }

    if (errors.length) findings.push({ kind: 'page error', setup: setup.name, screen: '-', detail: errors.join('\n      ') });
    console.log(`✓ ${setup.name}`);
    await context.close();
  }
} finally {
  await browser.close();
  await backend.stop();
}

if (findings.length) {
  for (const kind of [...new Set(findings.map((f) => f.kind))]) {
    const list = findings.filter((f) => f.kind === kind);
    console.error(`\n${kind}: ${list.length}`);
    for (const f of list) console.error(`  [${f.setup} / ${f.screen}] ${f.detail}`);
  }
  console.error(`\nAccessibility audit failed: ${findings.length} finding(s) on ${screens} screen checks.`);
  process.exit(1);
}
console.log(`\nAccessibility audit passed: ${screens} screen checks, no findings.`);
