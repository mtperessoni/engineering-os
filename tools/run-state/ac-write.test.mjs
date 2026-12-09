// Offline tests for `checks.mjs ac <run> --write` (plan 077 slice 6): the AC matrix rendered from the model's work/ac-map.txt,
// the criteria of intake.md, the verify stamps and the owner's answers; read back by the unchanged acCheck. Synthetic run
// folders; the shipping HEAD comes from fakes, except the CLI test, which uses a local git repository made here.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { acCheck, parseAcMap, renderAcMatrix, writeAcMatrix, verdictOf } from './proof.mjs';
import { hyperShipProblems } from './checks.mjs';

const T = { timeout: 20000 };
const CHECKS = path.join(import.meta.dirname, 'checks.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-acw-')); made.push(d); return d; };

const SHIP = `aaaaaaaaaaaa${'1'.repeat(28)}`;
const S12 = SHIP.slice(0, 12);
const OLD = `cccccccccccc${'3'.repeat(28)}`;
const fakes = { headOf: () => SHIP, changedSince: () => [] };
const HEADER = ['| Check | Command | Status | Result | vs baseline | At |', '|---|---|---|---|---|---|'];
const ROWS = (at = S12) => [
  `| Spec src/cart/total.test.ts | runner src/cart/total.test.ts | pass | 1/1 green at HEAD | n/a | ${at} |`,
  `| Spec e2e/cart.spec.ts | e2e-run e2e/cart.spec.ts | pass | 1/1 green at HEAD | n/a | ${at} |`,
  `| Spec e2e/cart.parity.spec.ts | e2e-run e2e/cart.parity.spec.ts | pass | 1/1 green at HEAD | n/a | ${at} |`,
  `| Related tests | runner src/cart/b.test.ts | pass | exit 0; 1 test file | none | ${at} |`];
const FINAL = (at = S12, rows = ROWS(at)) => [`<!-- verify:begin repo=fe head=${at} clean -->`, ...HEADER, ...rows, '<!-- verify:end -->', ''].join('\n');
const INTAKE = '# K-1 Cart totals\n\n- AC-1: the total shows the tax\n- AC-2: an empty cart says "Nothing here"\n- AC-3: the export works offline\n';
const MAP = [
  'AC-1 total.test.ts — the unit test computes the total with tax for three rates',
  'AC-2 e2e/cart.spec.ts — the spec opens an empty cart and reads the empty-state text',
  'AC-2 src/cart/total.test.ts — and the unit test holds the zero-item total',
  'AC-3 src/cart/b.test.ts — the export test runs with the network blocked', ''].join('\n');

function run({ files = {}, ledger = [], wt = '/wt/fe', playbook = 'feature-development', repos2 = false } = {}) {
  const d = tmp();
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };
  w('state.yaml', `playbook: ${playbook}\nrepos:\n  fe:\n    base: ${'b'.repeat(40)}\n    worktree: "${wt.replace(/\\/g, '/')}"\n${repos2 ? `  be:\n    base: ${'b'.repeat(40)}\n    worktree: "/wt/be"\n` : ''}`);
  const all = { 'intake.md': INTAKE, 'evidence/final.md': FINAL(), 'work/ac-map.txt': MAP, ...files };
  for (const [rel, text] of Object.entries(all)) if (text !== null) w(rel, text);
  w('ledger.jsonl', ledger.map((l) => JSON.stringify({ ts: '2026-12-09T10:00:00Z', ...l })).join('\n') + (ledger.length ? '\n' : ''));
  return d;
}
const rowOf = (d, id) => fs.readFileSync(path.join(d, 'verification', 'ac-matrix.md'), 'utf8').split('\n').find((l) => l.startsWith(`| ${id} |`));

test('map: a line is `ID target — why`; a proxy note splits off; manual and comma lists parse; bad lines are named', T, () => {
  const { entries, problems } = parseAcMap('# note\n\nAC-1 a/b.test.ts,c.spec.ts — why one; proxy: another screen\n- AC-2 "manual" -- the owner checks the print view\nD-1 `e2e/p.spec.ts` - values\nAC-3 only-a-path\n');
  assert.equal(entries.length, 3);
  assert.deepEqual(entries[0].targets, ['a/b.test.ts', 'c.spec.ts']);
  assert.equal(entries[0].why, 'why one'); assert.equal(entries[0].proxy, 'another screen');
  assert.equal(entries[1].manual, true); assert.deepEqual(entries[1].targets, []);
  assert.deepEqual(entries[2].targets, ['e2e/p.spec.ts']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^work\/ac-map\.txt line 6: not `AC-n <test path or manual> — <why this test proves it>`: AC-3 only-a-path/);
});

test('write: every criterion mapped to a test stamped green at the shipping SHA renders confirmed, and acCheck reads it clean', T, () => {
  const d = run();
  const r = writeAcMatrix(d, fakes);
  assert.deepEqual(r.problems, []);
  const text = fs.readFileSync(path.join(d, 'verification', 'ac-matrix.md'), 'utf8');
  assert.match(text, /^# AC matrix: K-1 Cart totals at fe@aaaaaaaaaaaa$/m);
  assert.match(rowOf(d, 'AC-1'), /\| AC-1 \| the total shows the tax \| test \| src\/cart\/total\.test\.ts \| E-G3\.4 \(src\/cart\/total\.test\.ts@aaaaaaaaaaaa\) \| confirmed \| \| the unit test computes/, 'the short path the model wrote becomes the path verify ran');
  assert.match(rowOf(d, 'AC-2'), /\| e2e\/cart\.spec\.ts, src\/cart\/total\.test\.ts \|/, 'two lines of one criterion make one row');
  assert.match(rowOf(d, 'AC-2'), /the spec opens an empty cart[^|]*; and the unit test holds/);
  assert.match(text, /^AC: 3\/3 confirmed\. Design rows: 0\/0 confirmed\./m);
  const c = acCheck(d, fakes);
  assert.deepEqual(c.problems, []);
  assert.deepEqual([...c.mapped.keys()], ['AC-1', 'AC-2', 'AC-3']);
});

test('write: a criterion with no line stays visible as not run, and the check refuses it as before', T, () => {
  const d = run({ files: { 'work/ac-map.txt': MAP.split('\n').filter((l) => !l.startsWith('AC-3')).join('\n') } });
  writeAcMatrix(d, fakes);
  assert.match(rowOf(d, 'AC-3'), /\| not run: no line for AC-3 in work\/ac-map\.txt \|/);
  assert.match(acCheck(d, fakes).problems.join('\n'), /^AC-3: no test its row names|^AC-3: no row/m);
  assert.deepEqual(acCheck(d, fakes).mapped.has('AC-3'), false);
});

test('write: a mapped test that is not stamped, stale or failing is not confirmed, and the bar does not move', T, () => {
  const none = run({ files: { 'work/ac-map.txt': 'AC-1 src/cart/never-run.test.ts — the unit test\nAC-2 e2e/cart.spec.ts — spec\nAC-3 src/cart/b.test.ts — export\n' } });
  writeAcMatrix(none, fakes);
  assert.match(rowOf(none, 'AC-1'), /\| not run: no verify\.mjs stamp for src\/cart\/never-run\.test\.ts \|/);
  assert.match(acCheck(none, fakes).problems.join('\n'), /^AC-1: no test its row names \(src\/cart\/never-run\.test\.ts\) is stamped green/m);
  const stale = run();
  writeAcMatrix(stale, { ...fakes, headOf: () => OLD });
  assert.match(rowOf(stale, 'AC-1'), /not run: src\/cart\/total\.test\.ts was stamped at aaaaaaaaaaaa, the shipping HEAD of fe is cccccccccccc: rerun verify\.mjs checks/);
  assert.equal(acCheck(stale, { ...fakes, headOf: () => OLD }).problems.length, 3);
  const red = FINAL(S12, ROWS().map((l) => (l.startsWith('| Spec e2e/cart.spec.ts') ? l.replace('| pass | 1/1', '| fail | 0/1') : l)));
  const failing = run({ files: { 'evidence/final.md': red } });
  writeAcMatrix(failing, fakes);
  assert.match(rowOf(failing, 'AC-2'), /\| unmet: e2e\/cart\.spec\.ts is not green at the shipping HEAD \(fail\) \|/);
  assert.match(acCheck(failing, fakes).problems.join('\n'), /^AC-2: e2e\/cart\.spec\.ts is not green/m);
});

test('write: manual maps to the owner\'s answer line: pending without one, confirmed on an A, unmet on a B', T, () => {
  const files = { 'work/ac-map.txt': MAP.replace('AC-3 src/cart/b.test.ts — the export test runs with the network blocked', 'AC-3 manual — the owner prints the export with the network off') };
  const answer = (o) => [{ kind: 'answer', sheet: 'ship', item: '0.1', ac: 'AC-3', option: o, verbatim: o }];
  const pending = run({ files }); writeAcMatrix(pending, fakes);
  assert.match(rowOf(pending, 'AC-3'), /\| manual check \| none \| E-G3\.4 \| probable: manual check pending \|/);
  assert.match(acCheck(pending, fakes).problems.join('\n'), /^AC-3: /m);
  const a = run({ files, ledger: answer('A') }); writeAcMatrix(a, fakes);
  assert.match(rowOf(a, 'AC-3'), /E-G3\.4 \(answer ship\/0\.1 \(A\)\) \| confirmed \|/);
  assert.deepEqual(acCheck(a, fakes).problems, []);
  const b = run({ files, ledger: answer('B') }); writeAcMatrix(b, fakes);
  assert.match(rowOf(b, 'AC-3'), /\| unmet: the owner's manual check failed \(ship\/0\.1, B\): back to the fix \|/);
  assert.match(acCheck(b, fakes).problems.join('\n'), /^AC-3: the owner's manual check failed/m);
  const assumed = run({ files, ledger: [{ ...answer('A')[0], assumed: true }] }); writeAcMatrix(assumed, fakes);
  assert.match(rowOf(assumed, 'AC-3'), /probable: manual check pending/, 'an assumed answer is not the owner\'s');
});

test('write: a proxy note keeps the row probable (hyper\'s ship refuses it) while the stamped test still maps the criterion', T, () => {
  const d = run({ files: { 'work/ac-map.txt': MAP.replace('the unit test computes the total with tax for three rates', 'the unit test computes the total; proxy: the cart page shows it through the mini-cart, not the checkout page') } });
  writeAcMatrix(d, fakes);
  assert.match(rowOf(d, 'AC-1'), /\| probable: proxy flow: the cart page shows it through the mini-cart, not the checkout page; the owner decides \|/);
  assert.deepEqual(acCheck(d, fakes).problems, []);
  assert.match(hyperShipProblems(d, { headOf: () => SHIP, entries: [] }).join('\n'), /AC-1 is "probable: proxy flow/);
});

test('write: design rows (D-n, AC-p) and the run\'s own rows are rendered beside the criteria; an unknown ID is refused', T, () => {
  const map = `${MAP}D-1 e2e/cart.parity.spec.ts — the parity spec measures the cart heading's size and colour\nD-2 e2e/missing.parity.spec.ts — the empty state\nAC-r1 e2e/cart.spec.ts — the checkout still opens\nAC-9 e2e/cart.spec.ts — a typo\n`;
  const d = run({ files: { 'work/ac-map.txt': map } });
  const r = writeAcMatrix(d, fakes);
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /^work\/ac-map\.txt line 8: AC-9 is no criterion of intake\.md/);
  assert.match(rowOf(d, 'D-1'), /\| D-1 \| the parity spec measures the cart heading's size and colour \| test \| e2e\/cart\.parity\.spec\.ts \| E-G3\.4 \(e2e\/cart\.parity\.spec\.ts@aaaaaaaaaaaa\) \| confirmed \|/);
  assert.match(rowOf(d, 'D-2'), /\| not run: no verify\.mjs stamp for e2e\/missing\.parity\.spec\.ts \|/);
  assert.match(rowOf(d, 'AC-r1'), /\| confirmed \|/);
  assert.equal(rowOf(d, 'AC-9'), undefined);
  assert.match(fs.readFileSync(path.join(d, 'verification', 'ac-matrix.md'), 'utf8'), /^AC: 4\/4 confirmed\. Design rows: 1\/2 confirmed\./m);
  assert.deepEqual(acCheck(d, fakes).problems, [], 'design rows are not criteria: acCheck reads the three criteria');
  assert.match(hyperShipProblems(d, { headOf: () => SHIP, entries: [] }).join('\n'), /design row D-2 is "not run: no verify\.mjs stamp/);
});

test('write: no map file writes nothing and names the format; no criterion writes nothing and leaves the message to acCheck', T, () => {
  const keep = '# AC matrix: hand written\n';
  const d = run({ files: { 'work/ac-map.txt': null, 'verification/ac-matrix.md': keep } });
  const r = writeAcMatrix(d, fakes);
  assert.equal(r.text, null);
  assert.match(r.problems[0], /^work\/ac-map\.txt is missing: write one line per criterion, `AC-n <test path or manual> — <why/);
  assert.equal(fs.readFileSync(path.join(d, 'verification', 'ac-matrix.md'), 'utf8'), keep);
  const none = run({ files: { 'intake.md': '# K-1\nNo criteria.\n' } });
  assert.deepEqual(renderAcMatrix(none, fakes), { text: null, problems: [] });
});

test('write: criteria come from work/test-plan.md when intake.md has none, as acCheck reads them', T, () => {
  const d = run({ files: { 'intake.md': '# T-1\nNothing numbered.\n', 'work/test-plan.md': '| ID | Check |\n|---|---|\n| AC-1 | the total shows tax |\n', 'work/ac-map.txt': 'AC-1 src/cart/total.test.ts — the unit test\n' } });
  writeAcMatrix(d, fakes);
  assert.match(rowOf(d, 'AC-1'), /\| AC-1 \| the total shows tax \| test \|/);
  assert.deepEqual(acCheck(d, fakes).problems, []);
});

// The CLI reads a real git HEAD.
const gitIn = (cwd, ...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-C', cwd, ...a], { encoding: 'utf8', windowsHide: true });
test('CLI: ac --write renders then checks; exit 0 clean, 1 on an unmet criterion or a bad map line, 2 on usage', T, () => {
  const wt = tmp();
  gitIn(wt, 'init', '-q'); gitIn(wt, 'commit', '-q', '--allow-empty', '-m', 'one');
  const real = gitIn(wt, 'rev-parse', 'HEAD').stdout.trim();
  const cli = (...args) => spawnSync(process.execPath, [CHECKS, ...args], { encoding: 'utf8', env: { ...process.env, EOS_TRANSCRIPTS_DIR: tmp() } });
  const ok = run({ wt, files: { 'evidence/final.md': FINAL(real.slice(0, 12)) } });
  const r = cli('ac', ok, '--write');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^ac: wrote verification\/ac-matrix\.md$/m);
  assert.match(r.stdout, /^ac clean: 3 criteria/m);
  assert.equal(cli('ac', ok).status, 0, 'the written matrix is what plain `ac` reads');
  const short = run({ wt, files: { 'evidence/final.md': FINAL(real.slice(0, 12)), 'work/ac-map.txt': 'AC-1 src/cart/total.test.ts — unit\n' } });
  const bad = cli('ac', short, '--write');
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^ac: AC-2: /m);
  const typo = run({ wt, files: { 'evidence/final.md': FINAL(real.slice(0, 12)), 'work/ac-map.txt': `${MAP}garbage\n` } });
  const t = cli('ac', typo, '--write');
  assert.equal(t.status, 1);
  assert.match(t.stdout, /^ac: work\/ac-map\.txt line 5: not `AC-n/m);
  const nomap = run({ wt, files: { 'work/ac-map.txt': null } });
  assert.equal(cli('ac', nomap, '--write').status, 1);
  assert.equal(cli('ac', '--write').status, 2, 'usage');
});

// --- plan 077 round 1 fixes ---------------------------------------------------------------------------------------------
const rowsOf = (...r) => r.join('\n');
const FIN = (rows, repo = 'fe') => [`<!-- verify:begin repo=${repo} head=${S12} clean -->`, ...HEADER, ...rows, '<!-- verify:end -->', ''].join('\n');
const spec = (p, ok = true) => `| Spec ${p} | e2e-run ${p} | ${ok ? 'pass' : 'fail'} | ${ok ? '1/1 green at HEAD' : '0/1 failed'} | n/a | ${S12} |`;

test('write: a target is matched by whole path segments, and one that fits two stamped paths is refused as ambiguous, never taken from the green one', T, () => {
  const d = run({ files: { 'evidence/final.md': FIN([spec('e2e/admin/login.spec.ts'), spec('e2e/user/login.spec.ts', false), spec('e2e/mylogin.spec.ts')]),
    'work/ac-map.txt': 'AC-1 login.spec.ts — the login works\nAC-2 user/login.spec.ts — the user login\nAC-3 admin/login.spec.ts — the admin login\n' } });
  const r = writeAcMatrix(d, fakes);
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /^work\/ac-map\.txt line 1: login\.spec\.ts matches e2e\/admin\/login\.spec\.ts, e2e\/user\/login\.spec\.ts: write the longer path/);
  assert.match(rowOf(d, 'AC-1'), /\| not run: login\.spec\.ts is ambiguous/);
  assert.doesNotMatch(rowOf(d, 'AC-1'), /confirmed/);
  assert.match(rowOf(d, 'AC-2'), /\| unmet: e2e\/user\/login\.spec\.ts is not green at the shipping HEAD \(fail\) \|/);
  assert.match(rowOf(d, 'AC-3'), /\| e2e\/admin\/login\.spec\.ts \| .* \| confirmed \|/);
  const seg = run({ files: { 'evidence/final.md': FIN([spec('e2e/mylogin.spec.ts')]), 'work/ac-map.txt': 'AC-1 login.spec.ts — x\nAC-2 e2e/cart.spec.ts — y\nAC-3 e2e/cart.spec.ts — z\n' } });
  writeAcMatrix(seg, fakes);
  assert.match(rowOf(seg, 'AC-1'), /\| not run: no verify\.mjs stamp for login\.spec\.ts \|/, 'mylogin.spec.ts is not login.spec.ts');
});

test('write: the same relative path stamped in two repositories is ambiguous, and <repo>:<path> picks one', T, () => {
  const final = FIN([spec('e2e/login.spec.ts')], 'fe') + FIN([spec('e2e/login.spec.ts', false)], 'be');
  const d = run({ repos2: true, files: { 'evidence/final.md': final, 'work/ac-map.txt': 'AC-1 e2e/login.spec.ts — the login\nAC-2 fe:e2e/login.spec.ts — the login in fe\nAC-3 be:e2e/login.spec.ts — the login in be\n' } });
  const r = writeAcMatrix(d, fakes);
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /line 1: e2e\/login\.spec\.ts matches be:e2e\/login\.spec\.ts, fe:e2e\/login\.spec\.ts: write the longer path or <repo>:<path>/);
  assert.match(rowOf(d, 'AC-2'), /\| confirmed \|/);
  assert.match(rowOf(d, 'AC-3'), /\| unmet: /);
});

test('write: a red stamp of the matched path at the shipping SHA makes the row unmet even when another stamp of it is green', T, () => {
  const rows = [spec('e2e/cart.spec.ts'), `| Related tests | runner e2e/cart.spec.ts | fail | exit 1; 1 failed | none | ${S12} |`];
  const d = run({ files: { 'evidence/final.md': FIN(rows), 'work/ac-map.txt': 'AC-1 e2e/cart.spec.ts — cart\nAC-2 e2e/cart.spec.ts — cart\nAC-3 e2e/cart.spec.ts — cart\n' } });
  writeAcMatrix(d, fakes);
  assert.match(rowOf(d, 'AC-1'), /\| unmet: e2e\/cart\.spec\.ts is not green at the shipping HEAD \(fail\) \|/);
});

test('map: an optional "; not run: <reason>" note parses apart from the why and the proxy note', T, () => {
  const { entries, problems } = parseAcMap('AC-2 e2e/cart.spec.ts — the spec opens the cart; not run: X-REPEAT the spec fails on a selector\nAC-1 a/b.test.ts — why; proxy: stand-in; not run: X-REPEAT login form not drivable\n');
  assert.deepEqual(problems, []);
  assert.equal(entries[0].why, 'the spec opens the cart');
  assert.equal(entries[0].notRun, 'X-REPEAT the spec fails on a selector');
  assert.equal(entries[1].why, 'why'); assert.equal(entries[1].proxy, 'stand-in'); assert.equal(entries[1].notRun, 'X-REPEAT login form not drivable');
  assert.equal(parseAcMap('AC-1 a/b.test.ts — why\n').entries[0].notRun, '');
});

test('write: a not-run note turns a red stamp into not run (BLOCKED), never raises a row to confirmed, and never hides another line\'s red', T, () => {
  const red = FIN(ROWS().map((l) => (l.startsWith('| Spec e2e/cart.spec.ts') ? l.replace('| pass | 1/1', '| fail | 0/1') : l)));
  const note = 'not run: X-REPEAT the spec fails on a selector';
  const d = run({ files: { 'evidence/final.md': red, 'work/ac-map.txt': `AC-1 src/cart/total.test.ts — unit\nAC-2 e2e/cart.spec.ts — the spec; ${note}\nAC-3 src/cart/b.test.ts — export; ${note}\n` } });
  writeAcMatrix(d, fakes);
  assert.match(rowOf(d, 'AC-2'), /\| not run: X-REPEAT the spec fails on a selector \|/);
  assert.match(rowOf(d, 'AC-3'), /\| not run: X-REPEAT the spec fails on a selector \|/, 'a green test with the note is lowered, not confirmed');
  assert.match(rowOf(d, 'AC-1'), /\| confirmed \|/);
  const mixed = run({ files: { 'evidence/final.md': red, 'work/ac-map.txt': `AC-1 src/cart/total.test.ts — unit\nAC-2 e2e/cart.spec.ts — the spec\nAC-2 src/cart/total.test.ts — and unit; ${note}\nAC-3 src/cart/b.test.ts — export\n` } });
  writeAcMatrix(mixed, fakes);
  assert.match(rowOf(mixed, 'AC-2'), /\| unmet: e2e\/cart\.spec\.ts is not green/, 'the red line without a note still fails the row');
  const v = verdictOf(d, fakes);
  assert.ok(v.reasons.some((x) => x.verdict === 'BLOCKED' && /^AC-2: not run: X-REPEAT/i.test(x.why)), JSON.stringify(v.reasons));
  assert.ok(!v.reasons.some((x) => x.verdict === 'FAIL' && /^AC-2:/.test(x.why)));
});

test('write: the Evidence cell cites an ID the run has: E-G3.4 for feature-development, E-G4 for bug-resolution, E-<ID> for ticket-tester, the stamp alone otherwise', T, () => {
  const cell = (playbook) => { const d = run({ playbook }); writeAcMatrix(d, fakes); return rowOf(d, 'AC-1').split('|')[5].trim(); };
  assert.equal(cell('feature-development'), 'E-G3.4 (src/cart/total.test.ts@aaaaaaaaaaaa)');
  assert.equal(cell('bug-resolution'), 'E-G4 (src/cart/total.test.ts@aaaaaaaaaaaa)');
  assert.equal(cell('ticket-tester'), 'E-AC-1 (src/cart/total.test.ts@aaaaaaaaaaaa)');
  assert.equal(cell('pr-feedback'), 'src/cart/total.test.ts@aaaaaaaaaaaa');
});

test('map: a target that is neither a test path nor manual is malformed, and its criterion stays not run', T, () => {
  const { entries, problems } = parseAcMap('AC-1 the-login-test — the login\nAC-2 evidence/ac-2.txt — a record, not a test\nAC-3 src/b.test.ts,nothing — one good one bad\n');
  assert.equal(entries.length, 0);
  assert.equal(problems.length, 3);
  assert.match(problems[0], /^work\/ac-map\.txt line 1: "the-login-test" is neither a test path nor `manual`/);
  const d = run({ files: { 'work/ac-map.txt': 'AC-1 the-login-test — x\nAC-2 e2e/cart.spec.ts — y\nAC-3 src/cart/b.test.ts — z\n' } });
  const r = writeAcMatrix(d, fakes);
  assert.equal(r.problems.length, 1);
  assert.match(rowOf(d, 'AC-1'), /\| not run: no line for AC-1 in work\/ac-map\.txt \|/);
});

test('write: a D-row the owner accepted (answer A) renders "deviation (answer <sheet>/<item>)", which hyper\'s ship check reads; B sends it back', T, () => {
  const map = `${MAP}D-1 e2e/cart.parity.spec.ts — the parity spec\nD-4 e2e/missing.parity.spec.ts — the empty state heading\nD-5 e2e/missing.parity.spec.ts — the footer\n`;
  const ans = (item, option, ac) => ({ kind: 'answer', sheet: 'ship', item, ac, option, verbatim: option });
  const ledger = [ans('5', 'A', 'D-4'), ans('6', 'B', 'D-5'), ans('7', 'A', 'D-1')];
  const d = run({ files: { 'work/ac-map.txt': map }, ledger });
  writeAcMatrix(d, fakes);
  assert.match(rowOf(d, 'D-4'), /\| deviation \(answer ship\/5\) \|/);
  assert.match(rowOf(d, 'D-5'), /\| unmet: the owner rejected the deviation \(ship\/6, B\): back to the fix \|/);
  assert.match(rowOf(d, 'D-1'), /\| confirmed \|/, 'a green parity spec needs no deviation');
  assert.match(fs.readFileSync(path.join(d, 'verification', 'ac-matrix.md'), 'utf8'), /Design rows: 1\/3 confirmed, 1 by deviation\./);
  const p = hyperShipProblems(d, { headOf: () => SHIP, entries: ledger }).join('\n');
  assert.doesNotMatch(p, /D-4/);
  assert.match(p, /design row D-5 is "unmet/);
  assert.match(hyperShipProblems(d, { headOf: () => SHIP, entries: [] }).join('\n'), /design row D-4 is "deviation \(answer ship\/5\)" with no owner answer/, 'without the answer line in the ledger the check still refuses');
});
