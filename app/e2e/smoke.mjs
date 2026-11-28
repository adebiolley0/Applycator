// End-to-end smoke test: drives the built app in a phone-sized browser, without an account
// (everything stays on the device). Sync and accounts are covered by e2e/sync.mjs.
// Run with: npm run build && npm run e2e   (Node 24.7+, because it starts the real backend)
import { jsPDF } from 'jspdf';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { chromium, devices, startBackend, watch } from './harness.mjs';

const shots = process.env.SHOTS_DIR;
const work = join(tmpdir(), `applycator-e2e-${Date.now()}`);
mkdirSync(work, { recursive: true });

const pdf = new jsPDF();
pdf.text('Jane Doe', 20, 20);
pdf.text('Senior Data Engineer at Initech (2021 - 2024)', 20, 30);
pdf.text('Cut pipeline latency by 40 percent', 20, 40);
const cvPath = join(work, 'jane-cv.pdf');
writeFileSync(cvPath, Buffer.from(pdf.output('arraybuffer')));

const JOB_TEXT = `Research Engineer

What you'll do
- Design and run large-scale experiments
- Work with research scientists

Requirements:
- Strong Python skills
- Experience with data pipelines

Nice to have
- Experience with JAX

Benefits
- Free lunch

Apply by 3 March 2027`;

const backend = await startBackend();
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Galaxy S9+'], acceptDownloads: true });
const page = await context.newPage();
const { errors, unexpected, shot, step } = watch(page, shots);
const base = `${backend.url}/`;
// Autosave runs shortly after typing stops: wait for it to start, then to finish.
const saved = async () => {
  await page.getByText('Saving…').waitFor();
  await page.getByText('Saved', { exact: true }).waitFor();
};
/** Presses the confirming button of the app's own confirmation dialog. */
const confirm = (title, button) => page.getByRole('dialog', { name: title }).getByRole('button', { name: button, exact: true }).click();

try {
  await page.goto(base);
  await page.getByRole('heading', { name: 'Your job search, in good order.' }).waitFor();
  await shot('welcome');
  await page.getByRole('button', { name: 'Continue on this device only' }).click();
  await page.getByText('No applications yet').waitFor();
  await step('welcome screen, then the empty app without an account');
  await shot('empty');

  // --- New application from pasted text
  await page.getByRole('link', { name: 'New application' }).click();
  await page.getByRole('button', { name: 'Paste job text instead' }).click();
  await page.getByLabel('Job text').fill(JOB_TEXT);
  await page.getByLabel('Role title').fill('Research Engineer');
  await page.getByLabel('Company name').fill('Acme Labs');
  await page.getByLabel('Company website').fill('https://www.acmelabs.example');
  await page.getByRole('button', { name: 'Create application' }).click();
  await page.locator('.req', { hasText: 'Strong Python skills' }).waitFor();
  assert.equal(await page.locator('.req').count(), 5, 'five non-ignored requirements');
  await page.getByRole('tab', { name: /Ignored/ }).click();
  await page.getByText('Free lunch').waitFor();
  await page.getByRole('tab', { name: /^All/ }).click();
  await step('application created, requirements extracted and classified');
  await shot('requirements');

  // --- Overview: deadline was detected
  await page.getByRole('tab', { name: 'Overview' }).click();
  assert.equal(await page.getByLabel('Deadline').inputValue(), '2027-03-03');
  await step('deadline detected');

  // --- Vault: upload CV, create an entry from selected text
  await page.goto(`${base}#/vault?tab=documents`);
  await page.locator('input[type=file]').setInputFiles(cvPath);
  await page.getByRole('link', { name: /jane-cv\.pdf/ }).click();
  await page.locator('#doc-text').getByText('Cut pipeline latency').waitFor();
  await page.evaluate(() => {
    const node = document.getElementById('doc-text').firstChild;
    const at = node.textContent.indexOf('Cut pipeline latency by 40 percent');
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + 'Cut pipeline latency by 40 percent'.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  });
  await page.getByRole('button', { name: 'Create entry from selection' }).click();
  await page.getByRole('button', { name: 'Accomplishment' }).click();
  assert.equal(await page.getByLabel('Title').inputValue(), 'Cut pipeline latency by 40 percent');
  await page.getByLabel('Metric (e.g. −40% latency)').fill('-40% latency');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('1 entry created from this document').waitFor();
  await step('CV uploaded, text extracted, entry created from selection');
  await shot('document');

  await page.goto(`${base}#/vault`);
  await page.getByRole('button', { name: /Cut pipeline latency/ }).waitFor();
  await shot('vault');

  // --- Link evidence + strength
  await page.goto(base);
  await page.locator('a.card', { hasText: 'Research Engineer' }).click();
  await page.getByRole('tab', { name: 'Requirements' }).click();
  const req = page.locator('.req', { hasText: 'Experience with data pipelines' });
  await req.getByRole('button', { name: 'Strong' }).click();
  await req.getByRole('button', { name: /Evidence/ }).click();
  await page.getByRole('dialog').getByRole('checkbox').click();
  await page.getByRole('dialog').getByRole('checkbox', { checked: true }).waitFor();
  await page.getByRole('button', { name: 'Done' }).click();
  await req.getByText('Accomplishment: Cut pipeline latency').waitFor();
  await page.getByText('1 strong').waitFor();
  await step('evidence linked and requirement rated');

  // --- Writing workspace
  await page.getByRole('tab', { name: 'To submit' }).click();
  await page.locator('.card', { hasText: 'Cover letter' }).getByRole('link', { name: 'Start writing' }).click();
  const editor = page.getByLabel('Your text');
  await editor.fill('Dear hiring team,\n\nI build reliable data pipelines.');
  await saved();
  assert.match(await page.getByLabel('Characters').innerText(), /^51\b/);
  assert.match(await page.getByLabel('Words').innerText(), /^8\b/);
  await page.getByRole('button', { name: 'Save version' }).click();
  await page.getByLabel('Name').fill('v1 first draft');
  await page.getByRole('dialog').getByRole('button', { name: 'Save version' }).click();
  await editor.fill('Dear hiring team,\n\nI build fast and reliable data pipelines.');
  await saved();
  await page.getByRole('button', { name: /^Versions/ }).click();
  await page.getByRole('button', { name: 'Show differences' }).click();
  assert.match(await page.locator('.diff ins').innerText(), /fast and/);
  await shot('versions');
  await page.getByRole('button', { name: 'Close' }).click();

  // Insert evidence from the context panel
  await page.getByRole('button', { name: 'Context' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).click();
  assert.match(await editor.inputValue(), /Cut pipeline latency by 40 percent/);
  await saved();
  await step('workspace: autosave, counters, versions, compare, insert from vault');
  await shot('workspace');

  // Export + submit
  await page.getByRole('button', { name: 'More' }).click();
  for (const [button, ext] of [['Export PDF', 'pdf'], ['Export Word', 'docx'], ['Export text file', 'txt']]) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()]);
    assert.equal(download.suggestedFilename(), `cover-letter-acme-labs-research-engineer.${ext}`);
    assert.ok((await download.createReadStream()).readableLength >= 0);
  }
  await page.getByRole('button', { name: 'Save to answer bank' }).click();
  await page.getByRole('dialog').getByLabel('Status').selectOption('submitted');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByText(/^Submitted .* The copy you sent is kept/).waitFor();
  await editor.fill('Changed after sending');
  await saved();
  await page.reload();
  assert.equal(await page.getByLabel('Your text').inputValue(), 'Changed after sending');
  await page.getByRole('button', { name: 'Versions (2)' }).click();
  const sent = page.locator('.card', { hasText: 'Sent copy' });
  assert.match(await sent.innerText(), /Submitted/);
  await sent.getByRole('button', { name: 'Restore' }).click();
  await confirm(/Restore “Submitted”/, 'Restore');
  await page.getByText('Version restored').waitFor();
  assert.match(await page.getByLabel('Your text').inputValue(), /fast and reliable/);
  await step('export (PDF, Word, text), submitted snapshot survives later edits and reload');

  // --- Mark applied, interview, attention strip
  await page.goto(base);
  await page.locator('a.card', { hasText: 'Research Engineer' }).click();
  await page.getByRole('button', { name: 'Mark as applied' }).click();
  await page.getByText(/^Applied /).waitFor();
  await page.getByRole('tab', { name: 'Interviews' }).click();
  await page.getByRole('button', { name: /Add interview/ }).click();
  await page.getByLabel('Type').selectOption('Technical (coding)');
  const yesterday = new Date(Date.now() - 86400000);
  const pad = (n) => String(n).padStart(2, '0');
  await page.getByLabel('Date and time').fill(`${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}T10:00`);
  await page.getByLabel('New preparation item').fill('Review graph algorithms');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByLabel(/Questions you were asked/).fill('Reverse a linked list\nDesign a rate limiter');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Round 1: Technical (coding)').waitFor();
  await shot('interviews');
  await page.goto(base);
  await page.locator('.attention-item', { hasText: 'Write debrief: Technical (coding)' }).waitFor();
  await page.locator('.attention-item', { hasText: 'Send thank-you: Technical (coding)' }).waitFor();
  await shot('applications');
  await step('applied, interview logged, attention strip shows debrief and thank-you');

  // --- Search finds the interview question
  await page.goto(`${base}#/search`);
  await page.getByText('Design a rate limiter').waitFor();
  await page.getByLabel('Search everything').fill('rate limiter');
  await page.getByText('Interview questions').waitFor();
  await step('search and question log');

  // --- Reading a posting from a job site (network mocked)
  await context.route('https://boards-api.greenhouse.io/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        title: 'ML Engineer',
        company_name: 'Globex',
        location: { name: 'London' },
        content: '&lt;h3&gt;Requirements&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;PyTorch&lt;/li&gt;&lt;/ul&gt;',
        questions: [
          { label: 'Resume/CV', required: true, fields: [{ name: 'resume', type: 'input_file' }] },
          { label: 'Why Globex?', required: true, fields: [{ name: 'question_1', type: 'textarea' }] },
        ],
      }),
    }),
  );
  await page.goto(`${base}#/new`);
  await page.getByLabel('Job posting link').fill('https://job-boards.greenhouse.io/globex/jobs/123');
  await page.getByText('Recognised: Greenhouse').waitFor();
  await page.getByRole('button', { name: 'Read posting' }).click();
  await page.getByText(/Read from Greenhouse: “ML Engineer”, London\. 2 form items found/).waitFor();
  assert.equal(await page.getByLabel('Company name').inputValue(), 'Globex');
  await page.getByRole('button', { name: 'Create application' }).click();
  await page.locator('.req', { hasText: 'PyTorch' }).waitFor();
  await page.getByRole('tab', { name: 'To submit' }).click();
  await page.getByText('Why Globex?', { exact: true }).waitFor();
  await step('posting read from Greenhouse, form questions became items to submit');

  // Past answers from the other application are offered in the workspace
  await page.locator('.card', { hasText: 'Why Globex?' }).getByRole('link', { name: 'Start writing' }).click();
  await page.getByRole('button', { name: 'Context' }).click();
  await page.getByRole('tab', { name: 'Past answers' }).click();
  await page.getByRole('dialog').getByText('Cover letter').waitFor();
  await page.getByRole('tab', { name: 'Answer bank' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Insert' }).waitFor();
  await page.getByRole('button', { name: 'Close' }).click();
  await step('past answers and answer bank available in the workspace');

  // --- Applying on the company's site: blocked until required items are done, then the form opens next to the answers
  await page.goto(base);
  await page.locator('a.card', { hasText: 'ML Engineer' }).click();
  await page.getByRole('tab', { name: 'To submit' }).click();
  const apply = page.getByRole('button', { name: 'Apply on the company’s site' });
  assert.ok(await apply.isDisabled(), 'apply waits for required items');
  await page.getByText('Still to do before applying: CV and Why Globex?.').waitFor();
  for (const label of ['CV', 'Why Globex?']) await page.getByLabel(`Status of ${label}`).selectOption('ready');
  await page.getByText('The form opens in your browser').waitFor();
  await context.route('https://job-boards.greenhouse.io/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>form</p>' }));
  const [form] = await Promise.all([context.waitForEvent('page'), apply.click()]);
  assert.match(form.url(), /job-boards\.greenhouse\.io\/globex\/jobs\/123/);
  await form.close();
  const panel = page.getByRole('dialog', { name: 'Your answers' });
  await panel.getByRole('button', { name: 'I’ve sent it' }).click();
  await page.getByText('Marked as Applied.').waitFor();
  await step('apply: waits for required items, opens the form, answers panel, marked applied');

  // --- Accepting closes the application and offers to withdraw the others
  await page.goto(base);
  await page.locator('a.card', { hasText: 'Research Engineer' }).click();
  await page.getByLabel('Status').first().selectOption('accepted');
  await page.getByText('You still have 1 open application').waitFor();
  await page.getByRole('button', { name: 'Withdraw selected (1)' }).click();
  await page.getByText('1 application withdrawn').waitFor();
  await page.goto(base);
  await page.getByText('No applications yet').waitFor({ state: 'detached' });
  await page.getByText('Nothing matches this filter').waitFor();
  assert.equal(await page.getByText('Needs attention').count(), 0, 'closed applications raise no reminders');
  await page.getByRole('tab', { name: /Closed/ }).click();
  await page.getByText('Accepted').waitFor();
  await page.getByText('Withdrawn').waitFor();
  await step('accepted closes the application; others withdrawn; reminders stop');

  // --- Settings + insights render
  await page.goto(`${base}#/insights`);
  await page.getByText('Got a response').waitFor();
  await page.goto(`${base}#/settings`);
  await page.getByLabel('Full name').fill('Jane Doe');
  await page.getByLabel('Email', { exact: true }).click();
  await page.waitForTimeout(400);
  await page.reload();
  await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Jane Doe'));
  await step('insights and settings');

  // --- AI: settings, test connection, analyse a posting (Claude API simulated)
  const aiCalls = [];
  await context.route('https://api.anthropic.com/**', async (route) => {
    const body = JSON.parse(route.request().postData() ?? '{}');
    aiCalls.push(body);
    const system = String(body.system ?? '');
    const prompt = String(body.messages?.[0]?.content ?? '');
    const ref = (prefix, re) => {
      const line = prompt.split('\n').find((l) => l.startsWith(prefix) && re.test(l));
      return line ? line.split(' ')[0] : undefined;
    };
    const answer = system.includes('connection check')
      ? { ok: true }
      : system.includes('into structured entries')
      ? {
          entries: [
            { type: 'experience', title: 'Senior Data Engineer', body: 'Built data pipelines.', fields: [{ key: 'company', value: 'Initech' }, { key: 'start', value: '2021-01' }], tags: ['data'] },
            { type: 'skill', title: 'PyTorch', body: '', fields: [], tags: ['ml'] },
            { type: 'accomplishment', title: 'Cut pipeline latency by 40 percent', body: '', fields: [{ key: 'metric', value: '-40%' }], tags: [] },
          ],
        }
      : system.includes('back each requirement')
      ? {
          matches: [
            { requirement: ref('R', /PyTorch/), entries: [ref('E', /Skill: PyTorch/)], strength: 'strong', reason: 'PyTorch is listed as a skill.' },
            { requirement: ref('R', /Publications/), entries: [], strength: 'gap', reason: 'No publications in the vault.' },
          ],
        }
      : {
          requirements: [
            { text: 'Production experience with PyTorch', kind: 'must', section: 'Requirements' },
            { text: 'Publications at ML venues', kind: 'nice', section: 'Nice to have' },
            { text: 'Based in London, 3 days a week in the office', kind: 'logistics', section: '' },
          ],
          deadline: '2027-04-01',
          location: 'London',
          workModel: 'Hybrid',
          salary: null,
        };
    await route.fulfill({
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      body: JSON.stringify({
        id: 'msg_test', type: 'message', role: 'assistant', model: body.model,
        content: [{ type: 'text', text: JSON.stringify(answer) }],
        stop_reason: 'end_turn', stop_sequence: null,
        usage: { input_tokens: 900, output_tokens: 150, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }),
    });
  });
  await page.goto(`${base}#/settings`);
  // Pasting a Claude API key is all it takes: AI turns on, with Claude Haiku at low effort.
  await page.getByLabel('Claude API key').fill('sk-ant-e2e');
  await page.getByLabel('Claude API key').press('Tab');
  await page.getByLabel('Use AI features', { exact: true }).and(page.locator(':checked')).waitFor();
  await page.getByRole('button', { name: 'Test connection' }).click();
  await page.getByText('Connected. Model: claude-haiku-5-5.').waitFor();
  await page.getByText(/This month on this device: 1 AI request/).waitFor();
  await shot('ai-settings');

  await page.goto(base);
  await page.getByRole('tab', { name: /^All/ }).first().click();
  await page.locator('a.card', { hasText: 'ML Engineer' }).click();
  await page.getByRole('tab', { name: 'Requirements' }).click();
  await page.getByRole('button', { name: /Analyse with AI/ }).click();
  await confirm('Analyse the posting with AI?', 'Analyse');
  await page.locator('.req', { hasText: 'Production experience with PyTorch' }).waitFor();
  await page.locator('.req', { hasText: 'Based in London' }).waitFor();
  assert.equal(await page.locator('.req', { hasText: /^PyTorch/ }).count(), 0, 'untouched heuristic requirement replaced');
  const aiReq = aiCalls.at(-1);
  assert.equal(aiReq.model, "claude-haiku-5-5");
  assert.match(aiReq.messages[0].content, /<posting>[\s\S]*PyTorch[\s\S]*<\/posting>/);
  assert.equal(aiReq.output_config.format.type, 'json_schema');
  await shot('ai-requirements');
  await page.getByRole('tab', { name: 'Overview' }).click();
  assert.equal(await page.getByLabel('Deadline').inputValue(), '2027-04-01');
  assert.equal(await page.getByLabel('Work model').inputValue(), 'Hybrid');
  await step('AI: connection test, posting analysed, requirements replaced, empty fields filled');

  // --- AI: extract vault entries from the CV, then suggest evidence (Claude API simulated)
  await page.goto(`${base}#/vault?tab=documents`);
  await page.getByRole('link', { name: /jane-cv\.pdf/ }).click();
  await page.getByRole('button', { name: /Extract entries with AI/ }).click();
  const review = page.getByRole('dialog', { name: 'AI found 3 entries' });
  await review.waitFor();
  const dup = review.locator('label', { hasText: 'Cut pipeline latency by 40 percent' });
  await dup.getByText('Already in vault').waitFor();
  assert.equal(await dup.getByRole('checkbox').isChecked(), false, 'duplicate starts unchecked');
  await shot('ai-extract');
  await review.getByRole('button', { name: 'Add 2', exact: true }).click();
  await page.getByText('2 entries added to your vault').waitFor();
  await page.goto(`${base}#/vault`);
  await page.getByRole('button', { name: /Senior Data Engineer/ }).waitFor();
  await page.getByRole('button', { name: /^PyTorch/ }).waitFor();
  await step('AI: entries extracted from a CV, reviewed, duplicates skipped');

  await page.goto(base);
  await page.getByRole('tab', { name: /^All/ }).first().click();
  await page.locator('a.card', { hasText: 'ML Engineer' }).click();
  await page.getByRole('tab', { name: 'Requirements' }).click();
  await page.getByRole('button', { name: /Suggest evidence/ }).click();
  const ev = page.getByRole('dialog', { name: 'Suggested evidence' });
  await ev.getByText('PyTorch is listed as a skill.').waitFor();
  const matchReq = aiCalls.at(-1);
  assert.match(matchReq.messages[0].content, /<vault>/);
  assert.ok(!/Salary|logistics/i.test(matchReq.messages[0].content.split('<vault>')[1] ?? ''), 'no logistics entries sent');
  await shot('ai-evidence');
  await ev.getByRole('button', { name: 'Apply 2' }).click();
  const pt = page.locator('.req', { hasText: 'Production experience with PyTorch' });
  await pt.getByText('AI: PyTorch is listed as a skill.').waitFor();
  await pt.getByText('Skill: PyTorch').waitFor();
  assert.equal(await pt.getByRole('button', { name: 'Strong' }).getAttribute('aria-pressed'), 'true');
  const pub = page.locator('.req', { hasText: 'Publications at ML venues' });
  assert.equal(await pub.getByRole('button', { name: 'Gap' }).getAttribute('aria-pressed'), 'true');
  await step('AI: evidence suggested, reviewed and applied');

  assert.deepEqual(unexpected(), [], 'no console errors');
  console.log('\nAll smoke checks passed.');
} catch (e) {
  if (shots) await page.screenshot({ path: join(shots, 'FAILURE.png') });
  console.error('\nFAILED:', e.message, '\nConsole errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  await backend.stop();
}
