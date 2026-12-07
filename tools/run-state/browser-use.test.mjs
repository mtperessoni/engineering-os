// Offline tests for the browser-use check (plan 071, R-TEST-05): a gate pass after a screen phase is refused when an
// agent wrote a spec without reaching the screen through the browser tool, said `browser: used` with no page reached,
// or ran browser work with no `browser:` line. Fake transcripts only; never the real ones.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { append, appendMany } from './ledger.mjs';
import { browserFacts, browserProblems } from './browser-use.mjs';

const T = { timeout: 20000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-browser-use-')); made.push(d); return d; };

const STATE = `playbook: ticket-tester
subject: x-1
run: r1
previous: ~
status: active
next: P2
route: S
started: 2026-11-06T10:00:00Z
elapsed_min: 3
stop_at_min: ~
repos: {}
handoff: {}
`;
const runDir = () => { const d = path.join(tmp(), '2026-11-18-ticket-tester-x-1-r1'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'state.yaml'), STATE); return d; };
const later = (s) => new Date(Date.now() + s * 1000).toISOString();
const earlier = (s) => new Date(Date.now() - s * 1000).toISOString();

let n = 0;
const use = (name, input, at = later(1), side = true) => ({ id: `t${++n}`, rec: { type: 'assistant', isSidechain: side, timestamp: at, message: { content: [{ type: 'tool_use', id: `t${n}`, name, input }] } } });
const result = (id, text, at = later(2), side = true) => ({ type: 'user', isSidechain: side, timestamp: at, message: { content: [{ type: 'tool_result', tool_use_id: id, content: text }] } });
const say = (text, at = later(9), side = true) => ({ type: 'assistant', isSidechain: side, timestamp: at, message: { content: [{ type: 'text', text }] } });
const human = (text, at = later(1)) => ({ type: 'user', origin: { kind: 'human' }, timestamp: at, message: { content: text } });

/** Steps a subagent takes: the tool reaching a page, writing a spec, running a spec. Each returns its records. */
const navigate = (url = 'http://localhost:3000/tickets', at) => { const u = use('mcp__browser__browser_navigate', { url }, at); return [u.rec, result(u.id, `### Page\n- Page URL: ${url}\n- Page Title: Desk`, at)]; };
const PAGE_SPEC = "test('X-1 AC-1', async ({ page }) => { await page.goto('/tickets'); });";
const writeSpec = (file = 'specs/tickets/X-1/close.spec.ts', at) => { const u = use('Write', { file_path: file, content: PAGE_SPEC }, at); return [u.rec, result(u.id, 'File created successfully', at)]; };
const runSpec = (at) => { const u = use('Bash', { command: 'npx playwright test specs/tickets/X-1/close.spec.ts' }, at); return [u.rec, result(u.id, '1 passed', at)]; };

/** A fake projects directory: the session's main transcript and its subagents' transcripts. */
function transcripts({ main = [], agents = {} } = {}) {
  const dir = tmp();
  const proj = path.join(dir, 'C--w-proj');
  fs.mkdirSync(path.join(proj, 's-1', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(proj, 's-1.jsonl'), main.map((r) => JSON.stringify(r)).join('\n') + '\n');
  for (const [id, recs] of Object.entries(agents)) fs.writeFileSync(path.join(proj, 's-1', 'subagents', `agent-${id}.jsonl`), recs.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return dir;
}
const pass = (run, dir) => append(run, 'gate', { id: 'P2', result: 'pass', evidence: 'E-1' }, { session: 's-1', transcripts: dir });

test('a spec written without the browser tool reaching the screen refuses the gate pass, naming the spec and the way out', T, () => {
  const dir = transcripts({ agents: { a1: [...writeSpec(), ...runSpec(), say('done\n- browser: not used, the port was taken\nreport: done')] } });
  assert.throws(() => pass(runDir(), dir), (e) => /gate P2 pass refused/.test(e.message) && /close\.spec\.ts/.test(e.message) && /blocker/.test(e.message) && /agent a1/.test(e.message));
});

test('`browser: used` with no page reached through the tool refuses the gate pass', T, () => {
  const dir = transcripts({ agents: { a1: [...runSpec(), say('done\n- browser: used\nreport: done')] } });
  assert.throws(() => pass(runDir(), dir), /says browser: used, but the browser tool reached no page/);
});

test('the tool reached the page, then the spec was written: the gate passes', T, () => {
  const dir = transcripts({ agents: { a1: [...navigate(), ...writeSpec(), ...runSpec(), say('done\n- browser: used\nreport: done')] } });
  assert.doesNotThrow(() => pass(runDir(), dir));
});

test('reruns of saved specs only, or a spec written from a recipe, pass without the tool', T, () => {
  const rerun = transcripts({ agents: { a1: [...runSpec(), say('- browser: not used, reruns of saved specs only\nreport: done')] } });
  assert.doesNotThrow(() => pass(runDir(), rerun));
  const recipe = transcripts({ agents: { a1: [...writeSpec(), ...runSpec(), say('- browser: not used, the recipe docs/recipes/close-ticket.md gave the steps\nreport: done')] } });
  assert.doesNotThrow(() => pass(runDir(), recipe));
  // Review r1: "recipe" alone is no recipe; the reason names the one it followed.
  const none = transcripts({ agents: { a1: [...writeSpec(), say('- browser: not used, no recipe existed and the port was taken\nreport: done')] } });
  assert.throws(() => pass(runDir(), none), /blocker/);
});

test('the owner allowing a spec without the tool (an answer line on sheet browser) lets the gate pass', T, () => {
  const dir = transcripts({ main: [human('pode seguir só com specs nesta run')], agents: { a1: [...writeSpec(), ...runSpec(), say('- browser: not used, the owner allowed specs: the port was taken\nreport: done')] } });
  const run = runDir();
  assert.throws(() => pass(run, dir), /blocker/, 'the label alone is not the owner\'s yes');
  // Review r1: the owner choosing to fix the environment, or a standing or assumed line, allows nothing.
  append(run, 'answer', { sheet: 'browser', item: '1', verbatim: 'pode seguir só com specs nesta run', option: 'fix' }, { session: 's-1', transcripts: dir });
  append(run, 'answer', { sheet: 'browser', item: '2', verbatim: 'x', option: 'specs', assumed: true, standing: true }, { session: 's-1', transcripts: dir });
  assert.throws(() => pass(run, dir), /blocker/);
  append(run, 'answer', { sheet: 'browser', item: '1', verbatim: 'pode seguir só com specs nesta run', option: 'specs' }, { session: 's-1', transcripts: dir });
  assert.doesNotThrow(() => pass(run, dir));
});

test('browser work with no `browser:` line in the return refuses the gate pass', T, () => {
  const dir = transcripts({ agents: { a1: [...navigate(), ...runSpec(), say('done\nreport: done')] } });
  assert.throws(() => pass(runDir(), dir), /no browser: line/);
});

test('work before the previous gate line is not checked again', T, () => {
  const old = earlier(60);
  const dir = transcripts({ agents: { a1: [...writeSpec(undefined, old), say('- browser: not used, x\nreport: done', old)] } });
  const run = runDir();
  appendMany(run, [{ kind: 'gate', entry: { id: 'P1', result: 'pass', evidence: 'E-0' } }], { session: 's-1', transcripts: null });
  assert.doesNotThrow(() => pass(run, dir));
});

test('a waiting line between does not move the boundary: the phase\'s work before its sheet is still checked (review r1)', T, () => {
  const old = earlier(60);
  const dir = transcripts({ agents: { a1: [...writeSpec(undefined, old), say('- browser: not used, x\nreport: done', old)] } });
  const run = runDir();
  appendMany(run, [{ kind: 'gate', entry: { id: 'P2', result: 'waiting', evidence: 'E-0', sheet: 'proof' } }], { session: 's-1', transcripts: null });
  assert.throws(() => pass(run, dir), /blocker/);
});

test('a continued subagent keeps the pages it reached before the previous gate (review r1)', T, () => {
  const old = earlier(60);
  const dir = transcripts({ agents: { a1: [...navigate(undefined, old), say('- browser: used\nreport: done', old), ...writeSpec(), say('- browser: used\nreport: done')] } });
  const run = runDir();
  appendMany(run, [{ kind: 'gate', entry: { id: 'P1', result: 'pass', evidence: 'E-0' } }], { session: 's-1', transcripts: null });
  assert.doesNotThrow(() => pass(run, dir));
});

test('the main thread writing a spec without the tool refuses the gate pass; its summary label is not checked (review r1)', T, () => {
  const u = use('Edit', { file_path: 'e2e/close.spec.ts', old_string: 'a', new_string: "await page.getByRole('button').click();" }, later(1), false);
  const dir = transcripts({ main: [u.rec, result(u.id, 'updated', later(2), false)] });
  assert.throws(() => pass(runDir(), dir), /main thread wrote close\.spec\.ts/);
  const summary = transcripts({ main: [say('Gate summary\n- browser: used (the QA subagent)', later(3), false)] });
  assert.doesNotThrow(() => pass(runDir(), summary));
});

test('an API-only spec, a supertest e2e and an npm test:e2e run are no browser work (review r1)', T, () => {
  const api = use('Write', { file_path: 'specs/tickets/X-1/api.spec.ts', content: "test('a', async ({ request }) => { await request.get('/api/x'); });" });
  const nest = use('Write', { file_path: 'test/e2e/app.e2e.spec.ts', content: "request(app.getHttpServer()).get('/').expect(200);" });
  const jest = use('Bash', { command: 'npm run test:e2e' });
  const f = browserFacts([api.rec, nest.rec, jest.rec, say('- browser: not used, no screen in the phase\'s work')]);
  assert.deepEqual([f.specs, f.runs], [[], 0]);
  assert.deepEqual(browserProblems(f, 'agent a1'), []);
});

test('the kit\'s spec shape counts: page objects through user and app, page not first, a fragment in a specs folder (review r2)', T, () => {
  const kit = use('Write', { file_path: 'specs/tickets/X-1/close.spec.ts', content: "test('X-1 AC-1', async ({ user, app }) => { await user.nav.to('/tickets'); await app.table.row('A').click(); });" });
  const second = use('Write', { file_path: 'C:/w/fe/flows/b.spec.ts', content: "test('b', async ({ request, page }) => {});" });
  const fragment = use('Edit', { file_path: 'specs/tickets/X-1/c.spec.ts', old_string: 'a', new_string: "await app.table.row('B').click();" });
  const apiOnly = use('Edit', { file_path: 'specs/tickets/X-1/d.spec.ts', old_string: 'a', new_string: "test('d', async ({ request }) => { await request.get('/api'); });" });
  assert.deepEqual(browserFacts([kit.rec, second.rec, fragment.rec, apiOnly.rec]).specs.sort(), ['b.spec.ts', 'c.spec.ts', 'close.spec.ts']);
  // Review r3: an object literal argument is no fixture list.
  const unit = use('Write', { file_path: 'C:/w/svc/src/users/users.service.spec.ts', content: "it('lists', async () => { repo.find.mockResolvedValue({ user }); await service.findAll({ page: 1, limit: 10 }); expect(x).toMatchObject({ user: u }); });" });
  const apiList = use('Write', { file_path: 'specs/tickets/X-1/e.spec.ts', content: "test('e', async ({ api }) => { await api.list({ page: 2 }); });" });
  const helper = use('Write', { file_path: 'C:/w/fe/flows/f.spec.ts', content: "test('f', async () => { const { page } = await asIdentity('agent'); });" });
  const paged = use('Write', { file_path: 'C:/w/svc/src/x/x.service.spec.ts', content: "it('p', async () => { const { items, page, total } = await service.paginate(q); });" });
  assert.deepEqual(browserFacts([unit.rec, apiList.rec, helper.rec, paged.rec]).specs, ['f.spec.ts'], 'a paginated result is no page (review r4)');
  const win = browserFacts([kit.rec, say('- browser: not used, the recipe docs\\recipes\\close-ticket.md gave the steps')]);
  assert.deepEqual(browserProblems(win, 'agent a1'), [], 'a Windows path names a recipe too');
});

test('ways around it and label shapes: MultiEdit, a spec written from the shell, pnpm and yarn runs, a capitalised label (review r1)', T, () => {
  const multi = use('MultiEdit', { file_path: 'specs/x.spec.ts', edits: [{ old_string: 'a', new_string: "await page.goto('/')" }] });
  const shell = use('Bash', { command: `cat > specs/tickets/X-1/close.spec.ts <<'EOF'\ntest('a', async ({ page }) => {});\nEOF` });
  const pnpm = use('Bash', { command: 'pnpm exec playwright test specs/x.spec.ts' });
  const yarn = use('PowerShell', { command: 'yarn playwright test specs/x.spec.ts' });
  const f = browserFacts([multi.rec, shell.rec, pnpm.rec, yarn.rec, say('**Browser:** used')]);
  assert.deepEqual(f.specs.sort(), ['close.spec.ts', 'x.spec.ts']);
  assert.equal(f.runs, 2);
  assert.deepEqual(f.label, { used: true, reason: '' });
});

test('only a gate pass is checked; a waiting gate (the sheet that asks the owner) and no transcript are not', T, () => {
  const dir = transcripts({ agents: { a1: [...writeSpec(), say('- browser: not used, x\nreport: done')] } });
  assert.doesNotThrow(() => append(runDir(), 'gate', { id: 'P2', result: 'waiting', evidence: 'E-1', sheet: 'browser' }, { session: 's-1', transcripts: dir }));
  assert.doesNotThrow(() => pass(runDir(), null));
});

test('browserFacts: a chrome error page is no page reached; the last browser line is the label; unit test files are no specs', T, () => {
  const u = use('mcp__playwright__browser_navigate', { url: 'http://localhost:3000/' });
  const w = use('Write', { file_path: 'src/close.test.ts', content: '' });
  // Found on a real session: a backend's unit tests are named `.spec.ts` too (src/checklists/checklists.service.spec.ts).
  const nest = use('Edit', { file_path: 'C:/w/svc/src/checklists/checklists.service.spec.ts', old_string: 'a', new_string: 'expect(service.find()).toEqual([])' });
  const pw = use('Write', { file_path: 'C:/w/fe/src/flows/close.spec.ts', content: PAGE_SPEC });
  assert.deepEqual(browserFacts([nest.rec, pw.rec]).specs, ['close.spec.ts'], 'a spec counts by driving a page, wherever it lives');
  const f = browserFacts([u.rec, result(u.id, '### Page\n- Page URL: chrome-error://chromewebdata/'), w.rec, nest.rec, say('browser: used\n...\nbrowser: not used, no screen in the phase')]);
  assert.equal(f.pages, 0);
  assert.deepEqual(f.specs, []);
  assert.deepEqual(f.label, { used: false, reason: 'no screen in the phase' });
  assert.deepEqual(browserProblems(f, 'agent a1', { ownerAllowed: false }), []);
});

test('browserFacts: a sentence quoting the rule is no label, and a script naming the runner is no spec run (found on real reviewers)', T, () => {
  const quote = say('The test looks for `browser: used` anywhere in the brief.\n- `browser: used` or `browser: not used, <reason>`;\nreview: done');
  const grep = use('Bash', { command: "node -e \"if(/playwright test|npm run run/.test(c)) n++\" x.jsonl" });
  const real = use('Bash', { command: 'cd kit && E2E_BASE_URL=http://localhost:3001 npx playwright test specs/x.spec.ts' });
  const kit = use('PowerShell', { command: 'Set-Location kit; npm run run -- specs/x.spec.ts' });
  assert.equal(browserFacts([quote, grep.rec]).label, null);
  // The shapes real returns use.
  assert.deepEqual(browserFacts([say('- **browser: used** (Playwright specs, headless).')]).label, { used: true, reason: '(Playwright specs, headless).' });
  assert.deepEqual(browserFacts([say("- **browser: not used.** The FE can't be served on :3000.")]).label, { used: false, reason: "The FE can't be served on :3000." });
  assert.deepEqual(browserFacts([say('browser: not used, reruns of saved specs only')]).label, { used: false, reason: 'reruns of saved specs only' });
  assert.equal(browserFacts([grep.rec]).runs, 0);
  assert.equal(browserFacts([real.rec, kit.rec]).runs, 2);
});
