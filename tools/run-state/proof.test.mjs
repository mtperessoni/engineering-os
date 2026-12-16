// Offline tests for tools/run-state/proof.mjs (plan 076 slice 5): the three proof bars graded by tools at the shipping SHA.
// Synthetic run folders; the shipping HEAD and the files changed since a review come from fakes, except the CLI and ledger
// tests, which use a local git repository made here.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { criteriaOf, acCheck, designCheck, reviewCheck, verdictOf, proofCheck } from './proof.mjs';
import { append } from './ledger.mjs';

const T = { timeout: 20000 };
const CHECKS = path.join(import.meta.dirname, 'checks.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-proof-')); made.push(d); return d; };
const cli = (...args) => spawnSync(process.execPath, [CHECKS, ...args], { encoding: 'utf8', env: { ...process.env, EOS_TRANSCRIPTS_DIR: tmp() } });

const SHIP = `aaaaaaaaaaaa${'1'.repeat(28)}`;
const S12 = SHIP.slice(0, 12);
const OLD = `cccccccccccc${'3'.repeat(28)}`;
const atShip = () => SHIP;
const HEADER = ['| Check | Command | Status | Result | vs baseline | At |', '|---|---|---|---|---|---|'];
const ROWSET = (at = S12) => [
  `| Spec src/cart/total.test.ts | runner src/cart/total.test.ts | pass | 1/1 green at HEAD | n/a | ${at} |`,
  `| Spec e2e/cart.spec.ts | e2e-run e2e/cart.spec.ts | pass | 1/1 green at HEAD | n/a | ${at} |`,
  `| Spec e2e/cart.parity.spec.ts | e2e-run e2e/cart.parity.spec.ts | pass | 1/1 green at HEAD | n/a | ${at} |`,
  `| Related tests | runner src/cart/a.test.ts src/cart/b.test.ts | pass | exit 0; 2 test files | none | ${at} |`,
  `| Module tests | runner src/cart | pass | exit 0; 1 module(s): src/cart | none | ${at} |`,
  `| Type check | tsc | pass | exit 0 | none | ${at} |`, `| Lint | lint src/cart/cart.ts | pass | exit 0 | none | ${at} |`,
  `| Build | builder | pass | exit 0 | none | ${at} |`, `| Touched-flow e2e | e2e-run | pass | 2 of 2 specs green at HEAD | n/a | ${at} |`,
  `| Full suite | runner --all | pass | at ${at}: exit 0 | none | ${at} |`];
const FINAL = (at = S12, rows = ROWSET(at)) => [`<!-- verify:begin repo=fe head=${at} clean -->`, ...HEADER, ...rows, '<!-- verify:end -->', ''].join('\n');
const INTAKE = '# K-1 Cart totals\n\n- AC-1: the total shows the tax\n- AC-2: an empty cart says "Nothing here"\n- AC-3: the export works offline\n';
const MATRIX = ['# AC matrix: K-1 at fe@aaaaaaaaaaaa', '', '| ID | Expected | Method | Test | Evidence | Status | Note |', '|---|---|---|---|---|---|---|',
  '| AC-1 | the total shows the tax | unit | src/cart/total.test.ts | E-AC-1 | confirmed | |',
  '| AC-2 | an empty cart says "Nothing here" | e2e | e2e/cart.spec.ts | E-AC-2 | confirmed | |',
  '| AC-3 | the export works offline | integration | src/cart/b.test.ts | E-AC-3 | confirmed | |',
  '| AC-r1 | the checkout still opens | e2e | e2e/cart.spec.ts | E-AC-r1 | confirmed | |', ''].join('\n');
const DESIGN = ['# Design parity: K-1', '', 'Design source: design tool: https://design.example/file/abc?node=1-2', '',
  '| Screen | State or breakpoint | Parity spec | Note |', '|---|---|---|---|',
  '| Cart | default @ 1440 | e2e/cart.parity.spec.ts | |', '| Cart | empty @ 390 | e2e/cart.parity.spec.ts | |',
  '| Cart | loading | not covered | the design does not draw it and no tokens are bound |', ''].join('\n');
const REVIEW = (extra = {}) => ({ kind: 'review', round: 2, critical: 0, high: 0, medium: 1, low: 0, result: 'clean', head: SHIP, ...extra });

/** A run folder: state.yaml for `playbook` with one repository `fe` (worktree `wt`), the files given, the ledger lines. */
function proofRun({ playbook = 'feature-development', files = {}, ledger = [REVIEW()], wt = '/wt/fe' } = {}) {
  const d = tmp();
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };
  w('state.yaml', `playbook: ${playbook}\nrepos:\n  fe:\n    base: ${'b'.repeat(40)}\n    worktree: "${wt.replace(/\\/g, '/')}"\n`);
  const all = { 'intake.md': INTAKE, 'verification/ac-matrix.md': MATRIX, 'evidence/final.md': FINAL(), 'verification/design-parity.md': DESIGN, ...files };
  for (const [rel, text] of Object.entries(all)) if (text !== null) w(rel, text);
  w('ledger.jsonl', ledger.map((l) => JSON.stringify({ ts: '2026-12-09T10:00:00Z', ...l })).join('\n') + (ledger.length ? '\n' : ''));
  return d;
}
const fakes = { headOf: atShip, changedSince: () => [] };

test('criteria: AC-<n> lines and Items rows of kind AC in intake.md; run-made rows (AC-r, AC-p) and other kinds are not criteria', T, () => {
  assert.deepEqual(criteriaOf(proofRun()), ['AC-1', 'AC-2', 'AC-3']);
  const items = '| ID | Kind | Quote | Source |\n|---|---|---|---|\n| STEP-1 | STEP | "open the cart" | description |\n| AC-1 | AC | "the total shows tax" | description |\n| AC-2 | AC | "rounds half up" | comment 2 |\n';
  assert.deepEqual(criteriaOf(proofRun({ files: { 'intake.md': `# K-2\n\n${items}` } })), ['AC-1', 'AC-2']);
  assert.deepEqual(criteriaOf(proofRun({ files: { 'intake.md': '# K-3\n- AC-r1: adjacent\n- **AC-1** the one criterion\n' } })), ['AC-1']);
});

test('ac: every criterion maps to a test verify stamped green at the shipping SHA: clean', T, () => {
  const r = acCheck(proofRun(), fakes);
  assert.deepEqual(r.problems, []);
  assert.deepEqual([...r.mapped.keys()], ['AC-1', 'AC-2', 'AC-3']);
  assert.match(r.mapped.get('AC-3'), /src\/cart\/b\.test\.ts/, 'a test of the related-tests row, which exited 0');
});

test('ac: a criterion with no row, or whose row names no test verify stamped, is named with how to proceed', T, () => {
  const matrix = MATRIX.replace('src/cart/total.test.ts | E-AC-1', 'src/cart/other.test.ts | E-AC-1').replace(/\| AC-3 [^\n]*\n/, '');
  const p = acCheck(proofRun({ files: { 'verification/ac-matrix.md': matrix } }), fakes).problems;
  assert.equal(p.length, 2, p.join('\n'));
  assert.match(p[0], /^AC-1: no test its row names \(src\/cart\/other\.test\.ts\) is stamped green by verify\.mjs: pass it to `verify\.mjs checks` \(--specs or --e2e\) at the shipping HEAD, or record the owner's manual check/);
  assert.match(p[1], /^AC-3: no row in verification\/ac-matrix\.md: add one naming the test that proves it/);
  assert.match(acCheck(proofRun({ files: { 'verification/ac-matrix.md': null } }), fakes).problems.join('\n'), /verification\/ac-matrix\.md is missing/);
  assert.match(acCheck(proofRun({ files: { 'intake.md': '# K-1\nNo criteria here.\n' } }), fakes).problems.join('\n'), /intake\.md names no acceptance criterion as AC-<n>/);
});

// Plan 076 final review F3: one green test must not stand for a criterion whose rows name another that never ran.
test('ac: every test a criterion\'s rows name must be stamped green, a case row (AC-n.k) included', T, () => {
  const two = MATRIX.replace('| unit | src/cart/total.test.ts | E-AC-1 |', '| unit + e2e | src/cart/total.test.ts, e2e/never-run.spec.ts | E-AC-1 |')
    .replace(/(\| AC-2 [^\n]*\n)/, '$1| AC-2.2 | the empty cart in dark mode | e2e | e2e/dark.spec.ts | E-AC-2.2 | confirmed | |\n');
  const r = acCheck(proofRun({ files: { 'verification/ac-matrix.md': two } }), fakes);
  assert.equal(r.problems.length, 2, r.problems.join('\n'));
  assert.match(r.problems[0], /^AC-1: no test its row names \(.*e2e\/never-run\.spec\.ts.*\) is stamped green/);
  assert.match(r.problems[1], /^AC-2: no test its row names \(.*e2e\/dark\.spec\.ts.*\) is stamped green/);
  assert.equal(r.mapped.has('AC-1'), false);
});

test('ac: a test stamped green at another SHA than the shipping HEAD is stale; a failing one is not green', T, () => {
  const stale = acCheck(proofRun(), { ...fakes, headOf: () => OLD }).problems;
  assert.equal(stale.length, 3);
  assert.match(stale[0], /^AC-1: src\/cart\/total\.test\.ts was stamped green at aaaaaaaaaaaa, the shipping HEAD of fe is cccccccccccc: rerun `verify\.mjs checks` at the shipping HEAD/);
  const failing = FINAL(S12, ROWSET().map((l) => (l.startsWith('| Spec e2e/cart.spec.ts') ? l.replace('| pass | 1/1', '| fail | 0/1') : l)));
  assert.match(acCheck(proofRun({ files: { 'evidence/final.md': failing } }), fakes).problems.join('\n'), /^AC-2: e2e\/cart\.spec\.ts is not green at the shipping HEAD \(fail: 0\/1 green at HEAD\): fix the code or the test, then rerun `verify\.mjs checks`/m);
  const baselineOnly = FINAL(S12, ROWSET().map((l) => (l.startsWith('| Related tests') ? l.replace('exit 0; 2 test files | none', 'exit 1, 1 failing; 2 test files | all failures in baseline') : l)));
  assert.match(acCheck(proofRun({ files: { 'evidence/final.md': baselineOnly } }), fakes).problems.join('\n'), /^AC-3: /m, 'a row that passed only against the baseline stamps none of its files green');
});

test('ac: the owner\'s manual-check answer maps a criterion; a B is unmet; an assumed answer is not the owner\'s', T, () => {
  const matrix = MATRIX.replace('| integration | src/cart/b.test.ts | E-AC-3 | confirmed |', '| unit + manual check | none | E-AC-3 | probable: manual check pending |');
  const answer = (o) => [REVIEW(), { kind: 'answer', sheet: 'ship', item: '0.1', ac: 'AC-3', option: o, verbatim: o }];
  const files = { 'verification/ac-matrix.md': matrix };
  assert.deepEqual(acCheck(proofRun({ files, ledger: answer('A') }), fakes).problems, []);
  assert.match(acCheck(proofRun({ files, ledger: answer('A') }), fakes).mapped.get('AC-3'), /owner's manual check \(ship\/0\.1\)/);
  assert.match(acCheck(proofRun({ files, ledger: answer('B') }), fakes).problems.join('\n'), /^AC-3: the owner's manual check failed \(ship\/0\.1, B\): back to the fix/m);
  const assumed = [REVIEW(), { kind: 'answer', sheet: 'ship', item: '0.1', ac: 'AC-3', option: 'A', verbatim: 'A', assumed: true }];
  assert.match(acCheck(proofRun({ files, ledger: assumed }), fakes).problems.join('\n'), /^AC-3: no test its row names/m);
});

test('ac: a bug run maps its expected behaviour to the regression row of the verify block', T, () => {
  const items = '| ID | Kind | Quote | Source |\n|---|---|---|---|\n| OBS-1 | OBS | "shows 1" | description |\n| AC-1 | AC | "shows 4" | description |\n';
  const final = FINAL(S12, [`| Regression test | runner src/cart/cart.test.ts | pass | red at the base bbbbbbbbbbbb (1/1, G1's assertion); 3/3 green at HEAD | n/a | ${S12} |`, ...ROWSET().slice(3)]);
  const matrix = '| ID | Expected | Method | Evidence | Status |\n|---|---|---|---|---|\n| AC-1 | shows 4 | regression 3/3 (src/cart/cart.test.ts) | E-AC-1 | confirmed |\n';
  assert.deepEqual(acCheck(proofRun({ playbook: 'bug-resolution', files: { 'intake.md': `# B-1\n${items}`, 'evidence/final.md': final, 'verification/ac-matrix.md': matrix } }), fakes).problems, []);
});

test('design: no record is named with how to proceed; no user-facing UI has no design bar', T, () => {
  assert.match(designCheck(proofRun({ files: { 'verification/design-parity.md': null } }), fakes).problems.join('\n'),
    /verification\/design-parity\.md is missing: write `Design source: <role>: <where>` with one row per touched screen at each state and breakpoint its bound frames show, and its parity spec, or `Design source: none`, or `User-facing UI: no`/);
  const r = designCheck(proofRun({ files: { 'verification/design-parity.md': '# Design parity: K-1\nUser-facing UI: no (an API change)\n' } }), fakes);
  assert.deepEqual(r, { problems: [], caps: [], notes: ['no user-facing UI: no design bar'], applies: false });
});

test('design: no design source must be on a sheet, and then caps the outcome', T, () => {
  const none = { 'verification/design-parity.md': 'Design source: none\n' };
  assert.match(designCheck(proofRun({ files: none }), fakes).problems.join('\n'), /no design source: say "no design source" on the plan sheet, so the owner decides whether that is acceptable/);
  const r = designCheck(proofRun({ files: { ...none, 'sheets/plan.md': '# Plan\n- Design: no design source; compared with nothing.\n' } }), fakes);
  assert.deepEqual(r.problems, []);
  assert.match(r.caps.join('\n'), /a user-facing change with no design source/);
});

test('design: every row maps to a parity spec stamped green at the shipping SHA; a state the design does not draw is "not covered" with its reason', T, () => {
  const r = designCheck(proofRun(), fakes);
  assert.deepEqual(r.problems, []);
  assert.match(r.caps.join('\n'), /Cart \/ loading: not covered \(the design does not draw it and no tokens are bound\)/);
  const bad = DESIGN.replace('| Cart | empty @ 390 | e2e/cart.parity.spec.ts | |', '| Cart | empty @ 390 | e2e/cart.empty.parity.spec.ts | |')
    .replace('| not covered | the design does not draw it and no tokens are bound |', '| not covered | |');
  const p = designCheck(proofRun({ files: { 'verification/design-parity.md': bad } }), fakes).problems;
  assert.equal(p.length, 2, p.join('\n'));
  assert.match(p[0], /^Cart \/ empty @ 390: no parity spec it names \(e2e\/cart\.empty\.parity\.spec\.ts\) is stamped green by verify\.mjs: pass it to `verify\.mjs checks --e2e` at the shipping HEAD/);
  assert.match(p[1], /^Cart \/ loading: not covered without a reason: say why/);
  assert.match(designCheck(proofRun({ files: { 'verification/design-parity.md': 'Design source: tokens: design-system/tokens.json\n' } }), fakes).problems.join('\n'), /names no touched screen/);
  const stale = designCheck(proofRun(), { ...fakes, headOf: () => OLD }).problems;
  assert.match(stale.join('\n'), /Cart \/ default @ 1440: e2e\/cart\.parity\.spec\.ts was stamped green at aaaaaaaaaaaa, the shipping HEAD of fe is cccccccccccc/);
});

test('design: an image the owner supplies cannot be measured, and the outcome says so', T, () => {
  const r = designCheck(proofRun({ files: { 'verification/design-parity.md': DESIGN.replace('design tool: https://design.example/file/abc?node=1-2', 'image: work/layout/frames/cart.png') } }), fakes);
  assert.deepEqual(r.problems, []);
  assert.match(r.caps.join('\n'), /the design source is an image: values are not measurable, the parity specs check structure and order only/);
});

test('review: the last review covered the shipping SHA, or only tests changed since; otherwise named with how to proceed', T, () => {
  assert.deepEqual(reviewCheck(proofRun(), fakes).problems, []);
  assert.match(reviewCheck(proofRun({ ledger: [] }), fakes).problems.join('\n'), /no review line: the diff that ships has no independent review/);
  assert.match(reviewCheck(proofRun({ ledger: [REVIEW({ high: 1, result: 'fix' })] }), fakes).problems.join('\n'), /the last review round \(2\) has 0 Critical and 1 High open: fix them and recheck/);
  assert.match(reviewCheck(proofRun({ ledger: [REVIEW({ head: undefined })] }), fakes).problems.join('\n'), /the last review line names no head: append it with head: <the SHA the reviewer read>/);
  const moved = { headOf: atShip, changedSince: () => ['src/cart/cart.test.ts', 'e2e/cart.spec.ts'], addedSince: () => ['src/cart/cart.test.ts', 'e2e/cart.spec.ts'] };
  assert.deepEqual(reviewCheck(proofRun({ ledger: [REVIEW({ head: OLD })] }), moved).problems, [], 'only tests changed since the review');
  const code = { headOf: atShip, changedSince: () => ['src/cart/cart.ts', 'src/cart/cart.test.ts'] };
  assert.match(reviewCheck(proofRun({ ledger: [REVIEW({ head: OLD })] }), code).problems.join('\n'),
    /fe: src\/cart\/cart\.ts, src\/cart\/cart\.test\.ts changed since the reviewed cccccccccccc and the review has not read them: rerun the review over them/);
  assert.deepEqual(reviewCheck(proofRun({ ledger: [REVIEW({ head: undefined, heads: { fe: SHIP } })] }), fakes).problems, [], 'heads by repository');
});

// Plan 076 final review F4, F11: a test edited after the review can loosen an assertion (R-TEST-03), and a file in a
// test folder is not a test by its folder alone; a run with no worktree cannot be compared with its shipping HEAD.
test('review: only a test added since the review is exempt; an edited test, a non-test file in a test folder or no worktree is named', T, () => {
  const changed = ['e2e/cart.spec.ts', 'src/cart/cart.test.ts', 'api/specs/openapi.yaml'];
  const o = { headOf: atShip, changedSince: () => changed, addedSince: () => ['e2e/cart.spec.ts', 'api/specs/openapi.yaml'] };
  const p = reviewCheck(proofRun({ ledger: [REVIEW({ head: OLD })] }), o).problems.join('\n');
  assert.match(p, /src\/cart\/cart\.test\.ts/, 'an edited test');
  assert.match(p, /api\/specs\/openapi\.yaml/, 'a file in a test folder that is not a test');
  assert.doesNotMatch(p, /e2e\/cart\.spec\.ts/, 'a spec written after the review');
  const noTree = proofRun({ ledger: [REVIEW({ head: OLD })] });
  fs.writeFileSync(path.join(noTree, 'state.yaml'), 'playbook: feature-development\nrepos:\n  fe:\n    base: abc\n');
  assert.match(reviewCheck(noTree, o).problems.join('\n'), /no repository with a worktree in state\.yaml/);
});

test('review: after a base merge, a file the merge brought and the run does not change is not unreviewed code', T, () => {
  // outward.md §4: the new merge base becomes the recorded base, so the run's own diff is base..HEAD.
  const merged = { headOf: atShip, changedSince: () => ['src/upstream/a.ts', 'src/cart/cart.ts'], runFiles: () => ['src/cart/cart.ts', 'src/cart/cart.test.ts'] };
  const p = reviewCheck(proofRun({ ledger: [REVIEW({ head: OLD })] }), merged).problems;
  assert.equal(p.length, 1, p.join('\n'));
  assert.match(p[0], /^fe: src\/cart\/cart\.ts changed since the reviewed cccccccccccc/);
  const upstreamOnly = { ...merged, changedSince: () => ['src/upstream/a.ts'] };
  assert.deepEqual(reviewCheck(proofRun({ ledger: [REVIEW({ head: OLD })] }), upstreamOnly).problems, []);
  const unreadable = { ...merged, runFiles: () => { throw new Error('no such base'); } };
  assert.match(reviewCheck(proofRun({ ledger: [REVIEW({ head: OLD })] }), unreadable).problems.join('\n'), /src\/upstream\/a\.ts/, 'without the run\'s own diff every changed file counts');
});

const TT = (files = {}, ledger = []) => proofRun({ playbook: 'ticket-tester', files, ledger });
test('verdict: computed from the records, the first that holds wins (FAIL, BLOCKED, PASS WITH NOTES, PASS)', T, () => {
  assert.deepEqual(verdictOf(TT({ 'verification/design-parity.md': DESIGN.replace(/\| Cart \| loading[^\n]*\n/, '') }), fakes), { verdict: 'PASS', reasons: [] });
  const probable = verdictOf(TT({ 'verification/ac-matrix.md': MATRIX.replace('E-AC-1 | confirmed', 'E-AC-1 | probable: reading') }), fakes);
  assert.equal(probable.verdict, 'PASS WITH NOTES', 'a probable criterion is never PASS');
  assert.match(probable.reasons.map((x) => x.why).join('\n'), /AC-1: probable: reading/);
  assert.equal(verdictOf(TT(), fakes).verdict, 'PASS WITH NOTES', 'a state not covered is a note');
  assert.equal(verdictOf(TT({ 'verification/ac-matrix.md': MATRIX.replace('E-AC-2 | confirmed', 'E-AC-2 | unmet') }), fakes).verdict, 'FAIL');
  assert.equal(verdictOf(TT({ 'verification/ac-matrix.md': MATRIX.replace('E-AC-2 | confirmed', 'E-AC-2 | not run: environment down') }), fakes).verdict, 'BLOCKED');
  assert.equal(verdictOf(TT({ 'verification/ac-matrix.md': MATRIX.replace(/\| AC-3 [^\n]*\n/, '') }), fakes).verdict, 'BLOCKED', 'a criterion with no row was not run');
});

test('verdict: a UI change with no design source caps at PASS WITH NOTES', T, () => {
  const r = verdictOf(TT({ 'verification/design-parity.md': 'Design source: none\n', 'sheets/plan.md': 'no design source\n' }), fakes);
  assert.equal(r.verdict, 'PASS WITH NOTES');
  assert.match(r.reasons.map((x) => x.why).join('\n'), /a user-facing change with no design source/);
});

test('verdict: findings, D-rows and the verify block weigh in', T, () => {
  const finding = (judged) => ({ 'verification/design-parity.md': 'User-facing UI: no\n', 'evidence/F1.md': `# F1 Export drops rows\n- Severity: Medium\n- judged: ${judged}\n` });
  assert.equal(verdictOf(TT(finding('High, caused by the change')), fakes).verdict, 'FAIL');
  assert.equal(verdictOf(TT(finding('High, already there before the change')), fakes).verdict, 'PASS WITH NOTES', 'adjacent');
  assert.equal(verdictOf(TT(finding('Medium, caused by the change')), fakes).verdict, 'PASS WITH NOTES');
  assert.equal(verdictOf(TT(finding('not real: the row was filtered by design')), fakes).verdict, 'PASS');
  const drows = (sev, answer) => ({ 'verification/design-parity.md': 'User-facing UI: no\n', 'work/layout/d-rows.md': `| ID | Screen / state | Severity | Answer |\n|---|---|---|---|\n| D-1 | Cart / empty | ${sev} | ${answer} |\n` });
  assert.equal(verdictOf(TT(drows('High', 'rejected')), fakes).verdict, 'FAIL');
  assert.equal(verdictOf(TT(drows('High', 'open')), fakes).verdict, 'PASS WITH NOTES');
  assert.equal(verdictOf(TT(drows('Low', 'accepted')), fakes).verdict, 'PASS');
  const fresh = FINAL(S12, ROWSET().map((l) => (l.startsWith('| Full suite') ? `| Full suite | runner --all | fail | at ${S12}: exit 1, 1 failing | new: src/x.test.ts > y | ${S12} |` : l)));
  assert.equal(verdictOf(TT({ 'verification/design-parity.md': 'User-facing UI: no\n', 'evidence/final.md': fresh }), fakes).verdict, 'FAIL');
});

test('proof: the bars of the run\'s playbook together (verify block in its mode, ac, design, review)', T, () => {
  assert.deepEqual(proofCheck(proofRun(), fakes).problems, []);
  const p = proofCheck(proofRun({ ledger: [], files: { 'evidence/final.md': FINAL(S12, ROWSET().filter((l) => !l.startsWith('| Touched-flow'))) } }), fakes).problems.join('\n');
  assert.match(p, /final\.md: Touched-flow e2e \(fe\) has no row/);
  assert.match(p, /review: no review line/);
  assert.deepEqual(proofCheck(proofRun({ playbook: 'ticket-tester', ledger: [] }), fakes).problems, [], 'ticket-tester reviews no subject diff (pr-review owns it)');
});

// The CLI and the ledger read a real git HEAD.
const gitIn = (cwd, ...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-C', cwd, ...a], { encoding: 'utf8', windowsHide: true });
const WT = tmp();
gitIn(WT, 'init', '-q'); gitIn(WT, 'commit', '-q', '--allow-empty', '-m', 'one');
const REAL = gitIn(WT, 'rev-parse', 'HEAD').stdout.trim();
const realRun = (opts = {}) => {
  const d = proofRun({ wt: WT, ledger: [REVIEW({ head: REAL })], ...opts, files: { 'evidence/final.md': FINAL(REAL.slice(0, 12)), ...(opts.files ?? {}) } });
  return d;
};

test('CLI: ac, design, review and proof exit 1 with each problem, 0 when clean; verdict exits 1 when the stated verdict differs', T, () => {
  const ok = realRun();
  for (const cmd of ['ac', 'design', 'review', 'proof']) {
    const r = cli(cmd, ok);
    assert.equal(r.status, 0, `${cmd}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout, new RegExp(`^${cmd} clean`, 'm'));
  }
  const bad = realRun({ files: { 'verification/ac-matrix.md': MATRIX.replace(/\| AC-3 [^\n]*\n/, '') } });
  const r = cli('ac', bad);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^ac: AC-3: no row in verification\/ac-matrix\.md/m);
  const tt = realRun({ playbook: 'ticket-tester' });
  assert.match(cli('verdict', tt).stdout, /^verdict: PASS WITH NOTES$/m);
  assert.equal(cli('verdict', tt, '--stated', 'PASS WITH NOTES').status, 0);
  const lie = cli('verdict', tt, '--stated', 'PASS');
  assert.equal(lie.status, 1);
  assert.match(lie.stdout, /the stated verdict PASS is not the one the records give \(PASS WITH NOTES\)/);
  assert.equal(cli('ac').status, 2, 'usage');
});

test('ledger: a feature-development proof gate pass is refused while the proof fails, unless the line names what stays open', T, () => {
  const run = realRun({ files: { 'verification/ac-matrix.md': MATRIX.replace(/\| AC-3 [^\n]*\n/, '') } });
  assert.throws(() => append(run, 'gate', { id: 'G3.4', result: 'pass', evidence: 'verification/ac-matrix.md' }),
    /gate G3\.4 pass refused: the proof bars are not met at the shipping SHA \(checks\.mjs proof\)[\s\S]*AC-3: no row/);
  append(run, 'gate', { id: 'G3.4', result: 'pass', evidence: 'verification/ac-matrix.md', open: 'AC-3 has no proof: on the ship sheet' });
  append(run, 'gate', { id: 'G3.4', result: 'fail', evidence: 'verification/ac-matrix.md', summary: 'AC-3 unproved' });
  append(realRun(), 'gate', { id: 'G3.4', result: 'pass', evidence: 'verification/ac-matrix.md' });
  const bug = realRun({ playbook: 'bug-resolution', files: { 'verification/ac-matrix.md': null } });
  append(bug, 'gate', { id: 'G3.4', result: 'pass', evidence: 'evidence/final.md' });
});

test('ledger: a ticket-tester gate line that states a verdict must state the one the records give', T, () => {
  const run = realRun({ playbook: 'ticket-tester' });
  assert.throws(() => append(run, 'gate', { id: 'G-REPORT', result: 'waiting', evidence: 'sheets/final.md', sheet: 'final', verdict: 'PASS' }),
    /verdict PASS refused: the records give PASS WITH NOTES \(checks\.mjs verdict\)/);
  // Final review F6: how p5-verdict.md shows it (provisional while a D-row is open, a partial run's note) is the same verdict.
  append(run, 'gate', { id: 'G-REPORT', result: 'waiting', evidence: 'sheets/final.md', sheet: 'final', verdict: 'PASS WITH NOTES (provisional) (partial: P4)' });
});
