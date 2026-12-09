// Plan 071: every skill that tests explores live through the browser tool (the Playwright MCP, headless, isolated,
// signed in from a saved login file), writes the spec once from the code the session printed, and revalidates by
// rerunning that spec. The kit fails fast and writes its own evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const T = { timeout: 15000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const TEMPLATE = path.join(ROOT, 'playbooks', 'e2e-kit', 'assets', 'kit-template');
const tmpl = (rel) => fs.readFileSync(path.join(TEMPLATE, rel), 'utf8');
const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, ...opts });
const METHOD = 'playbooks/_shared/browser-testing.md';

function mdFiles(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { recursive: true })
    .filter((f) => f.endsWith('.md'))
    .map((f) => path.join(dir, f).replaceAll('\\', '/'));
}

test('the agents that test get their own isolated browser tool, started through EOS_CORE; the reviewer gets none', T, () => {
  for (const a of ['eos-executor', 'eos-investigator']) {
    const text = read(`agents/${a}.md`);
    const fm = text.slice(0, text.indexOf('\n---', 4));
    assert.match(fm, /^tools: .*mcp__browser__\*/m, `${a}: the server's tools must be listed, or the agent never sees them`);
    assert.match(fm, /mcpServers:\n\s+- browser:\n\s+type: stdio\n\s+command: node/, `${a}: an inline server, so parallel agents never share a browser`);
    assert.ok(fm.includes("process.env.EOS_CORE+'/tools/browser/mcp-server.mjs'"), `${a}: frontmatter expands no variable, so the launcher reads EOS_CORE itself`);
    assert.match(text, /shared\/browser-testing\.md/, `${a}: points to the method`);
  }
  assert.doesNotMatch(read('agents/eos-reviewer.md'), /mcp__browser|mcpServers/);
});

test('one home for the method: four moves, a row per moment, headless, a login by file, the fallback a deviation', T, () => {
  const m = read(METHOD);
  assert.match(m, /^Read when: /m);
  for (const move of ['## 1. What there is to use', '## 2. Explore', '## 3. Write the spec', '## 4. Run and revalidate']) assert.ok(m.includes(move), move);
  for (const moment of ['Reproduction', 'Criterion proof', 'QA hunt', 'Re-test', 'PR fix', 'Plain request']) assert.match(m, new RegExp(`\\| ${moment} \\|`), moment);
  assert.match(m, /headless/i);
  assert.match(m, /R-OPS-03/);
  assert.match(m, /never typed/i);
  assert.match(m, /npm run session -- <identity>/);
  assert.match(m, /--login-code/);
  assert.match(m, /exploring proves nothing/i);
  assert.match(m, /discovery spec/i);
  assert.match(m, /deviation/i);
  assert.match(m, /cookie|storage/i, 'reading cookies, storage or auth headers is forbidden by name');
});

test('no other file prescribes a discovery spec: they point to the method', T, () => {
  const offenders = [...mdFiles('playbooks'), ...mdFiles('agents')]
    .filter((f) => f !== METHOD && !f.endsWith('/INDEX.md'))
    .filter((f) => /discovery spec/i.test(read(f)));
  assert.deepEqual(offenders, []);
  for (const f of [
    'playbooks/bug-resolution/references/reproduction.md',
    'playbooks/ticket-tester/references/checks-and-proofs.md',
    'playbooks/_shared/qa.md',
    'playbooks/_shared/ac-verify.md',
    'playbooks/feature-development/references/tests.md',
    'playbooks/e2e-kit/assets/kit-template/docs/writing-a-spec.md',
    'playbooks/e2e-kit/assets/kit-template/docs/red-triage.md',
  ]) assert.match(read(f), /browser-testing\.md/, `${f} points to the method`);
});

test('each moment keeps its gates: a reproduction is red on the assertion, a re-test and a PR fix rerun specs only', T, () => {
  assert.match(read('playbooks/bug-resolution/references/reproduction.md'), /only the test, run with the bound command, passes G1/);
  assert.match(read('playbooks/bug-resolution/references/phases/p6-verify.md'), /rerun/i);
  assert.match(read('playbooks/ticket-tester/references/test-plan.md'), /never explored again|no new exploration/i);
  assert.match(read('playbooks/pr-feedback/SKILL.md'), /existing spec/i);
  assert.match(read('playbooks/feature-development/references/tests.md'), /no red run/);
});

// 2026-12-04: running sessions had the method installed and the tool listed, yet a QA subagent wrote a hunt spec from
// guessed selectors (two red runs, about 15 minutes) and no report showed it. The rule binds the main thread and
// every subagent, a new locator comes from what the tool printed, and every report of browser work says if it used it.
test('a snapshot or screenshot never takes a filename, which writes into the checkout (plan 072)', T, () => {
  assert.match(read('playbooks/_shared/browser-testing.md'), /Take neither with a `filename`/);
});

test('the browser rule binds the main thread and every subagent, and each report says whether the tool was used', T, () => {
  const line = read('rules/delivery.md').split('\n').find((l) => l.startsWith('R-TEST-05:'));
  assert.match(line, /main thread and every subagent/);
  assert.match(line, /never guessed/);
  assert.match(line, /`browser: used`/);
  const method = read(METHOD);
  assert.match(method, /`browser: used`/);
  assert.match(method, /`browser: not used, <reason>`/);
  // 2026-12-07, the owner: always start with the tool; when it cannot run, stop and tell the owner why, and go on as the
  // owner decides. No check blocks the run ("não quer ficar injetando e travando o processo"); an audit reads it after.
  assert.match(method, /There is no other: a tool that cannot reach the screen is a blocker \(§6\)/, 'one verdict for §4 and §6');
  assert.match(method, /that is a blocker, never a fallback to specs alone/);
  assert.match(method, /The run always starts with the tool/);
  assert.match(method, /tells the owner at once that the tool is not running and why/);
  assert.match(method, /Nothing checks this during the run; an audit can read it afterwards/);
  assert.match(line, /always starts with the tool; when it cannot start or reach the screen, the agent stops and tells the owner at once what fails and why the tool is not running/);
  assert.doesNotMatch(line, /ledger refuses/);
  assert.doesNotMatch(read('tools/run-state/ledger.mjs'), /browser-use/, 'no gate reads the audit');
  for (const a of ['agents/eos-executor.md', 'agents/eos-investigator.md']) assert.match(read(a), /A screen check always starts with the tool; when it cannot start or reach the screen, stop and return at once a gap that says what fails and why/, a);
  assert.match(method, /no screen in the phase's work/, 'a phase with no screen is no deviation');
  for (const a of ['agents/eos-executor.md', 'agents/eos-investigator.md']) {
    assert.match(read(a), /never guessed from the source/, `${a}: a new locator comes from printed code`);
    assert.match(read(a), /`browser: used` or `browser: not used, <reason>`/, `${a}: reports the line`);
  }
  for (const b of [
    'playbooks/_shared/qa-brief.md',
    'playbooks/bug-resolution/assets/investigate-brief.md',
    'playbooks/bug-resolution/assets/fix-brief.md',
    'playbooks/feature-development/assets/build-brief.md',
    'playbooks/ticket-tester/assets/prove-brief.md',
    'playbooks/ticket-tester/assets/fix-brief.md',
    'playbooks/ticket-tester/assets/fix-b-brief.md',
  ]) {
    const text = read(b);
    assert.match(text, /\*\*Browser\.\*\*[^\n]*browser-testing\.md/, `${b}: names the tool and the method in the brief itself`);
    assert.match(text.slice(text.indexOf('**Return**')), /`browser: used`/, `${b}: its return carries the line`);
  }
  // Review 1: the prove brief also serves the re-test, which reruns saved specs only (method §5).
  assert.match(read('playbooks/ticket-tester/assets/prove-brief.md'), /on a re-test, rerun the saved specs/);
  const qa = read('playbooks/_shared/qa.md');
  assert.match(qa.slice(qa.indexOf('## Return')), /`browser: used`/, 'qa.md Return carries the line');
});

// 2026-12-04, the owner: no fixed reading order and no new commands. The agent knows what the kit and the maps hold
// (docs, recipes, traps, helpers) and loads each as it needs it, from the index down; a helper runs outside a spec too.
test('the agent knows what docs and helpers exist and loads them as it needs them, with no fixed order', T, () => {
  const line = read('rules/delivery.md').split('\n').find((l) => l.startsWith('R-TEST-05:'));
  assert.match(line, /docs and helpers/);
  assert.match(line, /as (it|they) needs? them/);
  const method = read(METHOD);
  const s1 = method.slice(method.indexOf('## 1.'), method.indexOf('## 2.'));
  assert.doesNotMatch(s1, /Climb|in this order|then the recipe/i, 'no ladder');
  assert.match(s1, /`npm run brief -- <area>`[^\n]*shortcut/, 'the brief is an optional shortcut');
  assert.match(s1, /capabilities\//);
  assert.match(s1, /npx tsx/);
  assert.match(s1, /index/i);
  const readme = tmpl('README.md');
  assert.doesNotMatch(readme, /in this order/i);
  assert.match(readme, /exploring in the browser tool/i, 'the index sends an exploration to the helpers');
  const caps = tmpl('docs/capabilities/README.md');
  const outside = caps.slice(caps.indexOf('## Outside a spec'));
  assert.ok(caps.includes('## Outside a spec'), 'capabilities README shows a helper outside a spec');
  assert.match(outside, /npx --no tsx specs\/tickets\/<KEY>\/<what>\.data\.ts/, 'never downloads an unpinned tsx');
  assert.match(outside, /never a header, token or cookie/);
  // Review 1: a failed API call's message carries a call log with every request header, the token included.
  assert.match(outside, /\.split\('\\n'\)\[0\]/, 'an error prints its first line only');
  assert.doesNotMatch(outside, /console\.error\(e instanceof Error \? e\.message : e\)/);
  assert.match(outside, /apiHeadersOf\(identity\(who\)\)/, "the identity's tenant headers, as the fixture sends them");
  assert.match(outside, /DEFAULT_IDENTITY/);
  const spec = tmpl('docs/writing-a-spec.md');
  assert.doesNotMatch(spec, /^1\. Run `npm run brief/m, 'writing-a-spec has no fixed first read');
  assert.doesNotMatch(spec, /last resort/);
  assert.match(tmpl('package.json'), /"tsx": "\d+\.\d+\.\d+"/, 'tsx pinned, so it runs offline');
  assert.doesNotMatch(read('playbooks/_shared/ac-verify.md'), /Read the kit's `README\.md`, then `npm run brief/, 'no ladder in ac-verify');
  for (const a of ['agents/eos-executor.md', 'agents/eos-investigator.md']) assert.match(read(a), /the kit's docs and helpers/, a);
});

// 2026-12-04: a project whose login accepts one origin could run specs but not the browser tool, because
// run-code was limited to the login code and the launcher took no extra option. The tool now runs set up the way the
// project's specs are; only reading or printing a secret stays forbidden.
test('the browser tool runs set up the way the project specs are; only a secret in a result is forbidden', T, () => {
  const line = read('rules/delivery.md').split('\n').find((l) => l.startsWith('R-TEST-05:'));
  assert.match(line, /set up the way the project's specs are/);
  const m = read(METHOD);
  assert.doesNotMatch(m, /The run-code action runs only the login code/);
  assert.match(m, /run-code action runs the setup the step needs/);
  assert.match(m, /never returns or prints a cookie, a storage value or a header/);
  assert.match(m, /"args": \["--host-resolver-rules=MAP localhost:3000 127\.0\.0\.1:3001"\]/, 'the launch argument the specs use, in the config file');
  assert.match(m, /\.route\('http:\/\/localhost:3000\/\*\*'/, 'a route for a session already running');
  // Proven on the fixture: the browser follows a route-fulfilled redirect over the network, not through the route.
  assert.match(m, /follows a redirect outside the route/);
  assert.match(m, /EOS_BROWSER_ARGS/);
  assert.match(m, /EOS_BROWSER_CONFIG/);
  assert.match(m, /by path \(the kit's session code or `--login-code`\), never by reading its values/);
  assert.match(m, /`browser: used` means the tool reached the screen, signed in/);
  for (const a of ['agents/eos-executor.md', 'agents/eos-investigator.md']) {
    assert.match(read(a), /set up the way the project's specs are/, a);
    assert.match(read(a), /never return or print a cookie, storage value or header/, a);
  }
});

test('R-TEST-05 is one always-loaded line that points to the method, with its index row and counts', T, () => {
  const line = read('rules/delivery.md').split('\n').find((l) => l.startsWith('R-TEST-05:'));
  assert.ok(line, 'R-TEST-05 in delivery.md');
  assert.match(line, /browser-testing\.md/);
  assert.match(line, /headless/);
  // Review 1: the always-loaded line agrees with the method: a recipe needs no exploring, a one-off check no spec.
  assert.match(line, /recipe/);
  assert.match(line, /repeat/);
  const index = read('rules/index.md');
  assert.match(index, /\| R-TEST-05 \| always \|/);
  assert.match(index, /14 delivery rules/);
});

test('the kit fails fast: bounded actions and navigations, the evidence reporter before the scrub, a session project only on request', T, () => {
  const c = tmpl('playwright.config.ts');
  assert.match(c, /actionTimeout: 10_000/);
  assert.match(c, /navigationTimeout: 20_000/);
  assert.ok(c.indexOf('evidence-reporter.mjs') > -1 && c.indexOf('evidence-reporter.mjs') < c.indexOf('scrub-reporter.mjs'), 'evidence first, so the scrub covers it');
  assert.match(c, /process\.env\.E2E_SESSION_IDENTITY\s*\?/);
  assert.match(c, /name: 'session'[^\n]*trace: 'off'/);
  assert.match(tmpl('package.json'), /"session": "node scripts\/session\.mjs"/);
});

test('the evidence reporter writes one row per test run: AC ids, status, duration, first error line, artifact paths', T, async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-evidence-'));
  try {
    const { default: Reporter } = await import(pathToFileURL(path.join(TEMPLATE, 'support', 'evidence-reporter.mjs')).href);
    const r = new Reporter();
    r.onBegin({ projects: [{ outputDir: path.join(out, 'test-results') }] });
    const mk = (title, line) => ({ title, tags: ['@orders'], location: { file: path.join(TEMPLATE, 'specs', 'tickets', 'K-1', 'a.spec.ts'), line }, repeatEachIndex: 0, parent: { project: () => ({ name: 'specs' }) } });
    r.onTestEnd(mk('K-1 AC-1: the list shows the order', 3), { status: 'passed', duration: 1200, errors: [], attachments: [] });
    r.onTestEnd(mk('K-1 AC-2: the total updates', 9), { status: 'failed', duration: 10400, errors: [{ message: '\u001b[31mError: expect(locator).toHaveText(expected)\u001b[39m\n\nExpected: "3"' }], attachments: [{ name: 'error-context', path: path.join(out, 'ctx.md') }] });
    r.onEnd({ status: 'failed' });
    const ev = JSON.parse(fs.readFileSync(path.join(out, 'evidence.json'), 'utf8'));
    assert.deepEqual(ev.totals, { passed: 1, failed: 1 });
    assert.deepEqual(ev.tests[0].ac, ['AC-1']);
    assert.equal(ev.tests[1].error, 'Error: expect(locator).toHaveText(expected)');
    assert.equal(ev.tests[1].errorContext, path.join(out, 'ctx.md'));
    assert.match(ev.tests[1].file, /specs[\\/]tickets[\\/]K-1[\\/]a\.spec\.ts:9$/);
    assert.deepEqual(ev.errors, [], 'no run-level error');
    // Review 1: an error outside any test after the run began (a failing global setup or teardown) is kept, so the
    // summary can show it; a spec that does not load fails before onBegin, and the runner falls back to the log.
    const r2 = new Reporter();
    r2.onBegin({ projects: [{ outputDir: path.join(out, 'test-results') }] });
    r2.onError({ message: '\u001b[31mSyntaxError: Unexpected token\u001b[39m\n  at a.spec.ts:2' });
    r2.onEnd({ status: 'failed' });
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'evidence.json'), 'utf8')).errors, ['SyntaxError: Unexpected token']);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

// The split: a run's own spec under specs/tickets/ prints a fixed-time wait and an import of another ticket's folder for the next
// harvest (exit 0); a spec of the kept regression shelf (anywhere else under specs/) still fails on a fixed-time wait, as on network idle
// and an element ref carried from a snapshot.
const lintKit = (specs) => {
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-lint-'));
  try {
    fs.mkdirSync(path.join(kit, 'scripts'));
    fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'check-kit.mjs'), path.join(kit, 'scripts', 'check-kit.mjs'));
    fs.copyFileSync(path.join(TEMPLATE, 'identities.ts'), path.join(kit, 'identities.ts'));
    fs.writeFileSync(path.join(kit, 'catalog.md'), '# Catalog\n');
    for (const [file, text] of Object.entries(specs)) {
      fs.mkdirSync(path.dirname(path.join(kit, file)), { recursive: true });
      fs.writeFileSync(path.join(kit, file), text);
    }
    return node([path.join(kit, 'scripts', 'check-kit.mjs')], { cwd: kit });
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
};

test('check-kit prints a fixed-time wait and a cross-ticket import of a spec under specs/tickets/ and exits 0', T, () => {
  const r = lintKit({ 'specs/tickets/K-1/a.spec.ts': "import { help } from '../K-2/helper';\nawait page.waitForTimeout(500);\n" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /harvest: specs[\\/]tickets[\\/]K-1[\\/]a\.spec\.ts:1: imports another ticket folder \(K-2\)/);
  assert.match(r.stdout, /harvest: specs[\\/]tickets[\\/]K-1[\\/]a\.spec\.ts:2: fixed-time wait/);
});

test('check-kit fails a fixed-time wait in a helper of the kept shelf and prints one in a helper under specs/tickets/', T, () => {
  const kept = lintKit({ 'pages/orders.ts': 'await page.waitForTimeout(500);\n' });
  assert.equal(kept.status, 1);
  assert.match(kept.stderr, /pages[\\/]orders\.ts:1: fixed sleep \(waitForTimeout\) in a helper of the kept shelf/);
  const kept2 = lintKit({ 'specs/support/wait.ts': 'await page.waitForTimeout(500);\n' });
  assert.equal(kept2.status, 1, 'a helper beside the kept specs fails too');
  const ticket = lintKit({ 'specs/tickets/K-1/helper.ts': 'await page.waitForTimeout(500);\n' });
  assert.equal(ticket.status, 0, ticket.stderr);
  assert.match(ticket.stdout, /harvest: specs[\\/]tickets[\\/]K-1[\\/]helper\.ts:1: fixed-time wait/);
});

test('check-kit still refuses a fixed sleep, network idle and an element ref in a spec of the kept regression shelf', T, () => {
  const r = lintKit({ 'specs/regression/orders/a.spec.ts': "await page.waitForTimeout(500);\nawait page.waitForLoadState('networkidle');\nawait page.locator('aria-ref=e12').click();\n" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /a\.spec\.ts:1: fixed sleep/);
  assert.match(r.stderr, /a\.spec\.ts:2: network idle/);
  assert.match(r.stderr, /a\.spec\.ts:3: element ref/);
});

test('npm run session prints the target, the files and a login code that names paths only', T, () => {
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-session-'));
  try {
    fs.mkdirSync(path.join(kit, 'scripts'));
    fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'session.mjs'), path.join(kit, 'scripts', 'session.mjs'));
    // The runner stands in for Playwright: it writes the saved login and the init script the session setup writes.
    fs.writeFileSync(path.join(kit, 'scripts', 'run.mjs'), [
      "import fs from 'node:fs'; import path from 'node:path';",
      "const d = path.join(process.env.E2E_STATE_DIR, 'auth', 'app.test');",
      "fs.mkdirSync(d, { recursive: true });",
      "fs.writeFileSync(path.join(d, process.env.E2E_SESSION_IDENTITY + '.json'), '{\"cookies\":[{\"value\":\"TOKEN-9\"}]}');",
      "fs.writeFileSync(path.join(d, process.env.E2E_SESSION_IDENTITY + '.mcp.js'), '/* TOKEN-9 */');",
    ].join('\n'));
    const state = path.join(kit, 'state');
    const r = node([path.join(kit, 'scripts', 'session.mjs'), 'qa'], { env: { ...process.env, E2E_STATE_DIR: state, E2E_BASE_URL: 'https://app.test' } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /target: https:\/\/app\.test/);
    assert.match(r.stdout, /async \(page\) => \{ await page\.context\(\)\.setStorageState\(".*qa\.json"\); await page\.context\(\)\.addInitScript\(\{ path: ".*qa\.mcp\.js" \}\); \}/);
    assert.ok(!r.stdout.includes('TOKEN-9'), 'no value from the saved login is printed');
    assert.equal(node([path.join(kit, 'scripts', 'session.mjs')]).status, 2, 'an identity is required');
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('the runner prints each failure from the evidence file, so nothing parses the log', T, () => {
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-run-ev-'));
  try {
    fs.mkdirSync(path.join(kit, 'scripts'));
    fs.mkdirSync(path.join(kit, 'support'));
    fs.mkdirSync(path.join(kit, 'node_modules', '@playwright', 'test'), { recursive: true });
    fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'run.mjs'), path.join(kit, 'scripts', 'run.mjs'));
    fs.copyFileSync(path.join(TEMPLATE, 'support', 'scrub.mjs'), path.join(kit, 'support', 'scrub.mjs'));
    const ev = { totals: { passed: 1, failed: 1 }, tests: [
      { title: 'K-1 AC-1: ok', file: 'specs/tickets/K-1/a.spec.ts:3', status: 'passed', durationMs: 900 },
      { title: 'K-1 AC-2: total', file: 'specs/tickets/K-1/a.spec.ts:9', status: 'failed', durationMs: 10400, error: 'Error: expect(locator).toHaveText(expected)', errorContext: 'C:/x/ctx.md' },
    ] };
    fs.writeFileSync(path.join(kit, 'node_modules', '@playwright', 'test', 'cli.js'),
      `require('fs').writeFileSync(require('path').join(process.env.E2E_OUT, 'evidence.json'), ${JSON.stringify(JSON.stringify(ev))}); console.log('  1 failed'); process.exit(1);`);
    const out = path.join(kit, 'out');
    const r = node([path.join(kit, 'scripts', 'run.mjs')], { env: { ...process.env, E2E_OUT: out } });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /failed specs\/tickets\/K-1\/a\.spec\.ts:9 K-1 AC-2: total: Error: expect\(locator\)\.toHaveText\(expected\) \(context: C:\/x\/ctx\.md\)/);
    assert.match(r.stdout, /1 passed, 1 failed/);
    assert.match(r.stdout, /evidence: .*evidence\.json/);
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('the runner never prints an older evidence file, and shows a run-level error when no test failed', T, () => {
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-run-stale-'));
  try {
    fs.mkdirSync(path.join(kit, 'scripts'));
    fs.mkdirSync(path.join(kit, 'support'));
    fs.mkdirSync(path.join(kit, 'node_modules', '@playwright', 'test'), { recursive: true });
    fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'run.mjs'), path.join(kit, 'scripts', 'run.mjs'));
    fs.copyFileSync(path.join(TEMPLATE, 'support', 'scrub.mjs'), path.join(kit, 'support', 'scrub.mjs'));
    const out = path.join(kit, 'out');
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out, 'evidence.json'), JSON.stringify({ status: 'passed', totals: { passed: 3 }, tests: [] }));
    const cli = path.join(kit, 'node_modules', '@playwright', 'test', 'cli.js');
    fs.writeFileSync(cli, "console.log('Error: No tests found'); process.exit(1);");
    let r = node([path.join(kit, 'scripts', 'run.mjs')], { env: { ...process.env, E2E_OUT: out } });
    assert.equal(r.status, 1);
    assert.doesNotMatch(r.stdout, /3 passed/, 'the previous run is not reported as this one');
    const ev = { status: 'failed', totals: {}, tests: [], errors: ['SyntaxError: Unexpected token'] };
    fs.writeFileSync(cli, `require('fs').writeFileSync(require('path').join(process.env.E2E_OUT, 'evidence.json'), ${JSON.stringify(JSON.stringify(ev))}); process.exit(1);`);
    r = node([path.join(kit, 'scripts', 'run.mjs')], { env: { ...process.env, E2E_OUT: out } });
    assert.match(r.stdout, /run failed: SyntaxError: Unexpected token/);
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});

test('the sign-in keeps its own, longer timeouts under the kit\'s bounded ones', T, () => {
  assert.match(tmpl('support/session.ts'), /setDefaultNavigationTimeout\(SIGN_IN_TIMEOUT\)/);
  assert.match(tmpl('support/session.ts'), /setDefaultTimeout\(SIGN_IN_TIMEOUT\)/);
});

test('config-check fails a Playwright MCP that is headed or shares one profile, and passes the eos launcher', T, async () => {
  const { browserMcpFindings } = await import(pathToFileURL(path.join(ROOT, 'tools', 'config-check.mjs')).href);
  const launcher = { command: 'node', args: ['-e', "import(require('node:url').pathToFileURL(process.env.EOS_CORE+'/tools/browser/mcp-server.mjs')).then(m=>m.main())"] };
  const f = browserMcpFindings([
    { where: 'a', name: 'playwright', def: { command: 'node', args: ['C:/x/@playwright/mcp/cli.js'] } },
    { where: 'b', name: 'playwright', def: { command: 'npx', args: ['@playwright/mcp@0.0.83', '--headless'] } },
    { where: 'c', name: 'playwright', def: launcher },
    { where: 'd', name: 'pw', def: { command: 'npx', args: ['@playwright/mcp', '--headless', '--isolated'] } },
    { where: 'e', name: 'github', def: { command: 'npx', args: ['github-mcp'] } },
  ]);
  assert.deepEqual(f.map((x) => x.where).sort(), ['a', 'b']);
  assert.match(f.find((x) => x.where === 'a').message, /--headless/);
  assert.match(f.find((x) => x.where === 'b').message, /--isolated/);
  // Review 1: the launcher made headed by its env opens a window; --headless=true is a valid spelling.
  const headed = browserMcpFindings([
    { where: 'h', name: 'playwright', def: { ...launcher, env: { EOS_BROWSER_HEADED: '1' } } },
    { where: 'k', name: 'pw', def: { command: 'npx', args: ['@playwright/mcp', '--headless=true', '--isolated'] } },
  ]);
  assert.deepEqual(headed.map((x) => x.where), ['h']);
  assert.match(headed[0].message, /EOS_BROWSER_HEADED/);
  // Review 2: an agent file's inline server is read with its env.
  const { browserMcpEntries } = await import(pathToFileURL(path.join(ROOT, 'tools', 'config-check.mjs')).href);
  const agents = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-agents-'));
  try {
    const agent = fs.readFileSync(path.join(ROOT, 'agents', 'eos-executor.md'), 'utf8');
    fs.writeFileSync(path.join(agents, 'x.md'), agent.replace(/(\n {6}args: .*\n)/, '$1      env:\n        EOS_BROWSER_HEADED: "1"\n'));
    fs.writeFileSync(path.join(agents, 'y.md'), agent);
    const found = browserMcpFindings(browserMcpEntries({ agentsDir: agents }));
    assert.deepEqual(found.map((x) => path.basename(x.where)), ['x.md']);
  } finally {
    fs.rmSync(agents, { recursive: true, force: true });
  }
});

test('housekeeping removes old browser-tool output, which may hold snapshots of signed-in pages', T, () => {
  assert.match(read('playbooks/housekeeping/SKILL.md'), /eos\/mcp/);
});
