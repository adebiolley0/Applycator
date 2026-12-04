// End-to-end test of accounts and sync: two browsers stand in for two devices of one person,
// talking to a real backend. Also walks through Google sign-in against a stand-in for Google.
// Run with: npm run build && npm run e2e   (Node 24.7+)
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, startBackend, startFakeGoogle, watch } from './harness.mjs';

const shots = process.env.SHOTS_DIR;
const EMAIL = 'jane@example.com';
const PASSWORD = 'river-stone-lantern-42';
const JOB_TEXT = `Requirements:\n- Strong Python skills\n- Experience with data pipelines\n\nNice to have\n- Experience with JAX`;

const google = await startFakeGoogle();
const backend = await startBackend(google.env);
const base = `${backend.url}/`;
const browser = await chromium.launch();
// Accounts are not offered in the app yet; this test turns them on in every browser it opens.
const realNewContext = browser.newContext.bind(browser);
browser.newContext = async (options) => {
  const context = await realNewContext(options);
  await context.addInitScript(() => localStorage.setItem('applycator.accounts', 'on'));
  return context;
};

const laptopContext = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
const phoneContext = await browser.newContext({ ...devices['iPhone 14'] });
const laptop = await laptopContext.newPage();
const phone = await phoneContext.newPage();
const onLaptop = watch(laptop, shots && join(shots, 'laptop'));
const onPhone = watch(phone, shots && join(shots, 'phone'));
const step = async (name) => {
  await onLaptop.step(name);
};
/** Everything saved to the account, and the device says so. */
const inSync = (page) => page.getByText('In sync', { exact: true }).first().waitFor();
/** Waits until a field shows a value (screens fill in a moment after they open). */
async function hasValue(field, value) {
  for (let i = 0; i < 60 && (await field.inputValue()) !== value; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(await field.inputValue(), value);
}

try {
  // --- Create an account on the laptop
  await laptop.goto(base);
  await laptop.getByRole('heading', { name: 'Get started' }).waitFor();
  await onLaptop.shot('01-welcome');
  await laptop.goto(`${base}#/signup`);
  await laptop.getByLabel('Your name').fill('Jane Doe');
  await laptop.getByLabel('Email').fill(EMAIL);
  await laptop.getByLabel('Password', { exact: true }).fill('short');
  assert.equal(await laptop.getByRole('button', { name: 'Create account' }).isDisabled(), true, 'a short password cannot be submitted');
  await laptop.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await laptop.getByRole('checkbox').check();
  await onLaptop.shot('02-sign-up');
  await laptop.getByRole('button', { name: 'Create account' }).click();
  await laptop.getByRole('heading', { name: 'Check your email' }).waitFor();
  await laptop.getByText('This is a test server').waitFor();
  await onLaptop.shot('03-verify');

  onLaptop.allow(/status of 400/);
  await laptop.getByLabel('Code').fill('000000');
  await laptop.getByRole('button', { name: 'Confirm' }).click();
  await laptop.getByText(/code is not right or has expired/).waitFor();
  await laptop.getByLabel('Code').fill(await backend.codeFor(EMAIL));
  await laptop.getByRole('button', { name: 'Confirm' }).click();
  await laptop.getByText('No applications yet').waitFor();
  await inSync(laptop);
  await step('account created with an emailed code; a wrong code is refused');

  // --- First data on the laptop
  await laptop.getByRole('link', { name: 'New application' }).click();
  await laptop.getByRole('button', { name: 'Paste job text instead' }).click();
  await laptop.getByLabel('Job text').fill(JOB_TEXT);
  await laptop.getByLabel('Role title').fill('Research Engineer');
  await laptop.getByLabel('Company name').fill('Acme Labs');
  await laptop.getByRole('button', { name: 'Create application' }).click();
  await laptop.locator('.req', { hasText: 'Strong Python skills' }).waitFor();

  const cv = join(tmpdir(), `applycator-cv-${Date.now()}.txt`);
  writeFileSync(cv, 'Jane Doe\nSenior Data Engineer at Initech\nCut pipeline latency by 40 percent\n');
  await laptop.goto(`${base}#/vault?tab=documents`);
  await laptop.locator('input[type=file]').setInputFiles(cv);
  await laptop.getByRole('link', { name: /applycator-cv/ }).waitFor();
  await laptop.goto(`${base}#/settings`);
  await laptop.getByLabel('Full name').fill('Jane Doe');
  await laptop.getByLabel('Phone').click();
  await inSync(laptop);
  await step('an application, a document and a setting created on the laptop');

  // --- The phone signs in and receives everything
  await phone.goto(base);
  await phone.goto(`${base}#/signin/email`);
  await phone.getByRole('heading', { name: 'Welcome back' }).waitFor();
  onPhone.allow(/status of 401/);
  await phone.getByLabel('Email', { exact: true }).fill(EMAIL);
  await phone.getByLabel('Password', { exact: true }).fill('not-my-password-1');
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await phone.getByText('The email address or password is not right.').waitFor();
  await phone.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await onPhone.shot('01-sign-in');
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await phone.locator('a.card', { hasText: 'Research Engineer' }).waitFor();
  await onPhone.shot('02-synced');
  assert.match(await backend.latestEmail(EMAIL).then((m) => m.subject), /New sign-in/, 'the owner is told about the new device');
  await phone.goto(`${base}#/vault?tab=documents`);
  await phone.getByRole('link', { name: /applycator-cv/ }).click();
  await phone.locator('#doc-text').getByText('Cut pipeline latency').waitFor();
  await phone.getByRole('button', { name: 'Open original file' }).waitFor();
  await phone.goto(`${base}#/settings`);
  await hasValue(phone.getByLabel('Full name'), 'Jane Doe');
  await onPhone.step('the phone signed in and received the application, the document with its file, and the settings');

  // --- A change on the phone shows up on the laptop while it is open
  await laptop.goto(base);
  await laptop.locator('a.card', { hasText: 'Research Engineer' }).waitFor();
  await phone.goto(base);
  await phone.locator('a.card', { hasText: 'Research Engineer' }).click();
  await phone.getByRole('button', { name: 'Mark as applied' }).click();
  await laptop.locator('a.card', { hasText: 'Research Engineer' }).getByText('Applied').waitFor({ timeout: 8000 });
  await onLaptop.shot('04-applications');
  await step('a status change on the phone appears on the laptop by itself within moments');

  // --- Work offline on the phone, then come back
  await phoneContext.setOffline(true);
  await phone.getByRole('tab', { name: 'Notes' }).click();
  await phone.getByLabel('New note').fill('Written in the tunnel');
  await phone.getByRole('button', { name: 'Add note' }).click();
  await phone.getByText('Written in the tunnel').waitFor();
  await laptop.locator('a.card', { hasText: 'Research Engineer' }).click();
  await laptop.getByRole('tab', { name: 'Overview' }).waitFor();
  await laptop.getByLabel('Location').fill('Berlin');
  await laptop.getByLabel('Work model').click();
  await inSync(laptop);
  await phoneContext.setOffline(false);
  await phone.evaluate(() => window.dispatchEvent(new Event('online')));
  await laptop.getByRole('tab', { name: 'Notes' }).click();
  await laptop.getByText('Written in the tunnel').waitFor({ timeout: 15000 });
  await phone.getByRole('tab', { name: 'Overview' }).click();
  await phone.getByText('Berlin').first().waitFor({ timeout: 15000 });
  await hasValue(phone.getByLabel('Status'), 'applied');
  await onPhone.step('changes made offline on the phone and meanwhile on the laptop are both there afterwards');

  // --- A reload keeps the session (the browser holds it in a cookie the page cannot read)
  await laptop.reload();
  await laptop.getByText('Written in the tunnel').waitFor();
  const cookies = await laptopContext.cookies();
  const session = cookies.find((c) => c.name === 'apc_rt');
  assert.ok(session?.httpOnly && session.sameSite === 'Strict' && session.path === '/v1/auth', 'the session cookie is HttpOnly, SameSite=Strict and limited to the sign-in paths');
  assert.equal(await laptop.evaluate(() => JSON.stringify(localStorage).includes('apr1.')), false, 'no session token in storage that scripts can read');
  await step('the session survives a reload without any token being readable by the page');

  // --- Account screen: devices, activity, export
  await laptop.goto(`${base}#/account`);
  await laptop.getByText('This device', { exact: true }).waitFor();
  await laptop.getByText('Safari on iOS').waitFor();
  await onLaptop.shot('05-account');
  await laptop.getByRole('button', { name: 'Recent activity' }).click();
  const activity = laptop.getByRole('dialog', { name: 'Recent activity' });
  for (const event of ['Account created', 'Email address confirmed', 'Signed in', 'Failed sign-in attempt']) await activity.getByText(event, { exact: true }).first().waitFor();
  await onLaptop.shot('06-activity');
  await activity.getByRole('button', { name: 'Close' }).click();
  const [download] = await Promise.all([laptop.waitForEvent('download'), laptop.getByRole('button', { name: 'Download', exact: true }).click()]);
  assert.match(download.suggestedFilename(), /^applycator-export-\d{4}-\d{2}-\d{2}\.zip$/);
  await step('the account screen lists both devices and the security activity, and exports the data');

  // --- Change the password: the phone is signed out, its data stays until it signs in again
  onPhone.allow(/status of 401/);
  await laptop.getByRole('button', { name: 'Change', exact: true }).last().click();
  const pw = laptop.getByRole('dialog', { name: 'Change password' });
  await pw.getByLabel('Current password').fill(PASSWORD);
  await pw.getByLabel('New password').fill('an-entirely-new-password-7');
  await pw.getByRole('button', { name: 'Change password' }).click();
  await laptop.getByText('Password changed. Your other devices were signed out.').waitFor();
  await phone.getByText('You are signed out on this device.').waitFor({ timeout: 40000 });
  await onPhone.shot('03-signed-out-elsewhere');
  await phone.getByText('Berlin').first().waitFor();
  await phone.getByRole('link', { name: 'Sign in again' }).click();
  // Signing in again offers Google; this account has a password, so the test uses the email screen.
  await phone.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await phone.getByRole('button', { name: /Continue with Google/ }).waitFor();
  await phone.goto(`${base}#/signin/email`);
  await phone.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await phone.getByLabel('Email', { exact: true }).fill(EMAIL);
  await phone.getByLabel('Password', { exact: true }).fill('an-entirely-new-password-7');
  await phone.getByRole('button', { name: 'Sign in' }).click();
  await phone.locator('a.card', { hasText: 'Research Engineer' }).waitFor();
  await onPhone.step('changing the password signed the phone out; signing in again resumed without losing anything');

  // --- Signing out removes the data from the device; signing in brings it back
  await laptop.getByRole('button', { name: 'Sign out', exact: true }).click();
  await laptop.getByRole('heading', { name: 'Get started' }).waitFor();
  const left = await laptop.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('applycator');
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('applications')) return resolve(0);
          const count = db.transaction('applications').objectStore('applications').count();
          count.onsuccess = () => resolve(count.result);
        };
      }),
  );
  assert.equal(left, 0, 'nothing of the account is left in the browser after signing out');
  await laptop.goto(`${base}#/signin/email`);
  await laptop.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await laptop.getByLabel('Email', { exact: true }).fill(EMAIL);
  await laptop.getByLabel('Password', { exact: true }).fill('an-entirely-new-password-7');
  await laptop.getByRole('button', { name: 'Sign in' }).click();
  await laptop.locator('a.card', { hasText: 'Research Engineer' }).waitFor();
  await step('signing out erased the device; signing in restored everything from the account');

  // --- Google sign-in (against a stand-in for Google): a new person on a third device
  const tabletContext = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tablet = await tabletContext.newPage();
  const onTablet = watch(tablet, shots && join(shots, 'tablet'));
  await google.signInAs({ sub: 'google-123', email: 'ada@gmail.com', email_verified: true, name: 'Ada Lovelace' });
  await tablet.goto(base);
  await tablet.getByRole('button', { name: 'Continue with Google' }).waitFor();
  await onTablet.shot('01-welcome-with-google');
  await tablet.getByRole('button', { name: 'Continue with Google' }).click();
  await tablet.getByText('No applications yet').waitFor();
  assert.ok(!tablet.url().includes('ticket='), 'the one-time ticket does not stay in the address bar');
  await tablet.goto(`${base}#/account`);
  await tablet.getByText('Connected as ada@gmail.com').waitFor();
  await tablet.getByText('None yet. Add one to sign in without Google.').waitFor();
  await onTablet.shot('02-account-google');
  await onTablet.step('Continue with Google created an account and signed in');

  // The same Google account cannot be attached to Jane's account as well.
  await laptop.goto(`${base}#/account`);
  await laptop.getByRole('button', { name: 'Connect' }).click();
  await laptop.getByText('That Google account already signs in to a different Applycator account.').waitFor();
  await laptop.getByRole('link', { name: 'Back to sign in' }).waitFor();
  // A different Google account can.
  await google.signInAs({ sub: 'google-456', email: 'jane.doe@gmail.com', email_verified: true, name: 'Jane Doe' });
  await laptop.goto(`${base}#/account`);
  await laptop.getByRole('button', { name: 'Connect' }).click();
  await laptop.getByText('Connected as jane.doe@gmail.com').waitFor();
  await step('Google sign-in added to an existing account in settings; a Google account already in use is refused');

  // --- Delete the Google-only account (signed in moments ago, so no password is asked)
  await tablet.getByRole('button', { name: 'Delete', exact: true }).click();
  const del = tablet.getByRole('dialog', { name: 'Delete your account' });
  await del.getByLabel('Type DELETE to confirm').fill('DELETE');
  await onTablet.shot('03-delete');
  await del.getByRole('button', { name: 'Delete my account for good' }).click();
  await tablet.getByRole('heading', { name: 'Get started' }).waitFor();
  assert.match((await backend.latestEmail('ada@gmail.com')).subject, /account was deleted/);
  await onTablet.step('the account was deleted from the server and the device');

  // --- An account asked for on one device is confirmed on another: the code alone is not enough there
  const desk = await (await browser.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
  const pocket = await (await browser.newContext({ ...devices['iPhone 14'] })).newPage();
  const onPocket = watch(pocket, shots && join(shots, 'pocket'));
  await desk.goto(`${base}#/signup`);
  await desk.getByLabel('Your name').fill('Sam Roe');
  await desk.getByLabel('Email').fill('sam@example.com');
  await desk.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await desk.getByRole('checkbox').check();
  await desk.getByRole('button', { name: 'Create account' }).click();
  await desk.getByRole('heading', { name: 'Check your email' }).waitFor();
  // Sam reads the email on the phone and opens the app there instead.
  await pocket.goto(`${base}#/verify?email=${encodeURIComponent('sam@example.com')}`);
  await pocket.getByText('the code only works on the device that asked for the account').waitFor();
  await onPocket.shot('01-code-needs-sign-in');
  await pocket.getByRole('link', { name: 'Sign in here' }).click();
  await pocket.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await pocket.getByLabel('Email', { exact: true }).fill('sam@example.com');
  await pocket.getByLabel('Password', { exact: true }).fill(PASSWORD);
  onPocket.allow(/status of 403/);
  await pocket.getByRole('button', { name: 'Sign in' }).click();
  await pocket.getByRole('heading', { name: 'Check your email' }).waitFor();
  assert.equal(await pocket.getByText('the code only works on the device that asked for the account').count(), 0, 'having signed in, this device may confirm');
  await pocket.getByLabel('Code').fill(await backend.codeFor('sam@example.com'));
  await pocket.getByRole('button', { name: 'Confirm' }).click();
  await pocket.getByText('No applications yet').waitFor();
  await onPocket.step('an account asked for on one device is confirmed on another after signing in there');

  for (const [name, w] of [['laptop', onLaptop], ['phone', onPhone], ['tablet', onTablet], ['second phone', onPocket]]) assert.deepEqual(w.unexpected(), [], `no unexpected console errors on the ${name}`);
  console.log('\nAll sync checks passed.');
} catch (e) {
  if (shots) {
    await laptop.screenshot({ path: join(shots, 'FAILURE-laptop.png') }).catch(() => {});
    await phone.screenshot({ path: join(shots, 'FAILURE-phone.png') }).catch(() => {});
  }
  console.error('\nFAILED:', e.message, '\nLaptop console:', onLaptop.errors, '\nPhone console:', onPhone.errors, '\nServer log:\n', backend.log().slice(-2000));
  process.exitCode = 1;
} finally {
  await browser.close();
  await backend.stop();
  await google.stop();
}
