// Offline tests for tools/run-state/checks.mjs (plan 003 W2.4): checks a playbook used to describe in prose.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderProblems, outsideList, budget } from './checks.mjs';

const T = { timeout: 20000 };
const SCRIPT = path.join(import.meta.dirname, 'checks.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-checks-')); made.push(d); return d; };
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

test('render: a clean body passes; placeholders, undefined, literal \\n, empty labels and secrets are named with their line', T, () => {
  assert.deepEqual(renderProblems('## Fix\n\nThe guard now checks `role` (see `a.ts:12`).\nObject `{ id }` stays in code spans.\n'), []);
  const p = renderProblems('Title: {ticket key}\nvalue undefined here\nline one\\nline two\nOwner:\nnull\nAuthorization: Bearer abcdefghijklmnopqrst\n');
  const text = p.join('\n');
  assert.match(text, /line 1: unfilled placeholder \{ticket key\}/);
  assert.match(text, /line 2: undefined/);
  assert.match(text, /line 3: literal \\n/);
  assert.match(text, /line 4: empty label Owner:/);
  assert.match(text, /line 5: null/);
  assert.match(text, /line 6: credential-shaped value/);
});

test('render: fenced code blocks are not checked for braces', T, () => {
  assert.deepEqual(renderProblems('Steps:\n```ts\nconst x = { a: 1 };\n```\nDone.\n'), []);
});

test('files: lists changed files outside the approved list, globs allowed', T, () => {
  assert.deepEqual(outsideList(['src/a.ts', 'src/b.spec.ts', 'README.md'], ['src/a.ts', 'src/*.spec.ts']), ['README.md']);
  assert.deepEqual(outsideList(['libs/x/y/z.ts'], ['libs/x/**']), []);
  assert.deepEqual(outsideList([], ['a']), []);
});

test('budget: elapsed minutes from started, and X-BUDGET at or past stop_at_min', T, () => {
  const now = new Date('2026-11-06T11:30:00Z');
  assert.deepEqual(budget({ started: '2026-11-06T10:00:00Z', stop_at_min: 120 }, now), { elapsed_min: 90, stop_at_min: 120, exceeded: false });
  assert.deepEqual(budget({ started: '2026-11-06T10:00:00Z', stop_at_min: 90 }, now), { elapsed_min: 90, stop_at_min: 90, exceeded: true });
  assert.deepEqual(budget({ started: '2026-11-06T10:00:00Z', stop_at_min: null }, now), { elapsed_min: 90, stop_at_min: null, exceeded: false });
});

test('budget: a session resumed a day later is not over budget for the time nobody worked', T, () => {
  const state = { started: '2026-11-06T10:00:00Z', stop_at_min: 60 };
  const entries = [{ ts: '2026-11-06T10:30:00Z', kind: 'step', session: 'first' }];
  const nextDay = new Date('2026-11-07T10:00:00Z');
  assert.deepEqual(budget(state, nextDay, { entries, session: 'second' }), { elapsed_min: 30, stop_at_min: 60, exceeded: false });
  assert.equal(budget(state, nextDay, { entries, session: 'first' }).exceeded, false, 'a resume that keeps the session id is no different');
  assert.equal(budget(state, new Date('2026-11-06T11:30:00Z'), { entries, session: 'first' }).exceeded, true, 'a long check in the same session still spends budget');
});

test('CLI: render exits 1 with the problems, files reads a list file, budget reads state.yaml', T, () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'body.md'), 'Fixed in {sha}.\n');
  let r = cli('render', path.join(d, 'body.md'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /body\.md line 1: unfilled placeholder \{sha\}/);
  fs.writeFileSync(path.join(d, 'ok.md'), 'Fixed in abc1234.\n');
  assert.equal(cli('render', path.join(d, 'ok.md')).status, 0);
  fs.writeFileSync(path.join(d, 'approved.txt'), 'src/a.ts\n# comment\nsrc/b.ts\n');
  fs.writeFileSync(path.join(d, 'changed.txt'), 'src/a.ts\nsrc/c.ts\n');
  r = cli('files', '--approved', path.join(d, 'approved.txt'), '--changed', path.join(d, 'changed.txt'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /outside the approved list: src\/c\.ts/);
  // Started 30 minutes ago with no line: work (past two hours it would be a break, ledger.mjs activeMinutes).
  fs.writeFileSync(path.join(d, 'state.yaml'), `started: "${new Date(Date.now() - 30 * 60000).toISOString()}"\nstop_at_min: 1\n`);
  r = cli('budget', d);
  assert.equal(r.status, 1, 'X-BUDGET exits 1');
  assert.match(r.stdout, /X-BUDGET/);
  fs.writeFileSync(path.join(d, 'state.yaml'), 'started: 2026-11-06T10:00:00Z\nstop_at_min: 30\n');
  fs.writeFileSync(path.join(d, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-11-06T10:10:00Z', kind: 'gate', id: 'G1', result: 'waiting', evidence: 'x' })}\n`);
  r = cli('budget', d);
  assert.equal(r.status, 0, 'the CLI reads the ledger: a run waiting on the owner stops its clock');
  assert.match(r.stdout, /elapsed_min 10 /);
  assert.equal(cli('bogus').status, 2);
});

test('render: a credential inside a fenced block is still caught (review round 1)', T, () => {
  assert.match(renderProblems('Repro:\n```\ncurl -H "Authorization: Bearer abcdefghijklmnopqrst"\n```\n').join(), /line 3: credential-shaped value/);
});

test('files --repo --base also sees staged, unstaged and untracked changes (review by 7a)', T, () => {
  const d = tmp();
  const g = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8' });
  g('init', '-q'); fs.writeFileSync(path.join(d, 'a.ts'), 'a\n'); g('add', '.'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'base');
  const base = g('rev-parse', 'HEAD').stdout.trim();
  fs.writeFileSync(path.join(d, 'a.ts'), 'a2\n');
  fs.writeFileSync(path.join(d, 'staged.ts'), 's\n'); g('add', 'staged.ts');
  fs.writeFileSync(path.join(d, 'new.ts'), 'n\n');
  fs.writeFileSync(path.join(d, 'approved.txt'), 'a.ts\n');
  const r = cli('files', '--approved', path.join(d, 'approved.txt'), '--repo', d, '--base', base);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /new\.ts/); assert.match(r.stdout, /staged\.ts/); assert.doesNotMatch(r.stdout, /a\.ts,|: a\.ts$/m);
  // Plan 078 B18: paths dirty before the fixes are subtracted by the tool, not by hand.
  fs.writeFileSync(path.join(d, 'dirty-before.txt'), 'staged.ts\nnew.ts\napproved.txt\ndirty-before.txt\n');
  const r2 = cli('files', '--approved', path.join(d, 'approved.txt'), '--repo', d, '--base', base, '--dirty-before', path.join(d, 'dirty-before.txt'));
  assert.equal(r2.status, 0, r2.stdout);
  assert.match(r2.stdout, /all 1 changed file\(s\) are in the approved list/);
});

// labels (plan 004 §8, final fix pass): every fact line of a sheet or final message ends with its label, citing an ID the ledger holds.
const LEDGER_LINES = [
  { ts: '2026-11-07T10:00:00Z', kind: 'evidence', id: 'E-S13-1', claim: 'c', status: 'confirmed', artifact: 'a' },
  { ts: '2026-11-07T10:00:01Z', kind: 'evidence', id: 'E-S13-2', claim: 'c', status: 'unverified', artifact: 'a' },
  { ts: '2026-11-07T10:00:02Z', kind: 'evidence', id: 'E-P1.9-1', claim: 'c', status: 'confirmed', artifact: 'a' },
  { ts: '2026-11-07T10:00:03Z', kind: 'gate', id: 'G5', result: 'pass', evidence: 'E-S13-1' },
  { ts: '2026-11-07T10:00:04Z', kind: 'step', step: 'S9', result: 'late', deviation: true, id: 'E-S9-dev-1' },
];
const known = () => ids(LEDGER_LINES);
import { labelProblems, ledgerIds as ids } from './checks.mjs';

test('labels: a labelled message passes; headings, fences, introducers, bold headings and choices are exempt', T, () => {
  const msg = [
    '**Bug 12: fixed and verified (confirmed, E-S13-1).**',
    '',
    '## Evidence',
    '**Evidence by layer**',
    '- Not done:',
    '  - the books list has no error handling: about 15 min (probable, E-S13-2);',
    '- Final verification at 14f8c26eb722 (confirmed, E-G5):',
    '  - regression 3/3 (confirmed, E-P1.9);',
    '- A late step (confirmed, E-S9-dev-1).',
    '- Range (confirmed, E-S13-1..E-P1.9-1).',
    '```',
    'npm test',
    '```',
    'Choices (answer by number; the recommended answer is marked)',
    '1. Push the branch. A) push B) edit C) not now. Recommended: A, because it is verified.',
    '2. Ticket comment as drafted:',
    '   The loans panel now shows an error.',
    '3. Open a follow-up for the Low findings. Recommended.',
  ].join('\n');
  assert.deepEqual(labelProblems(msg, known()), []);
});

test('labels: unlabelled fact lines, mid-line labels, fact-bearing parents and bold verdicts are named by line', T, () => {
  const msg = [
    'Reproduced, fixed and verified; not pushed.',
    '- Final verification at 14f8c26eb722:',
    '- **UI (client): ruled out.**',
    '**Service (svc, another team): most likely cause.**',
    '- Status line (confirmed, E-S13-1). The plan is in `plan.md`.',
    '- Not done:',
  ].join('\n');
  const p = labelProblems(msg, known());
  assert.deepEqual(p.map((x) => x.line), [1, 2, 3, 4, 5]);
  assert.match(p[0].why, /no label/);
});

test('labels: an ID the ledger lacks, a label with no ID and confirmed over a probable record fail', T, () => {
  const p = labelProblems('- a (confirmed, E-S99).\n- b (probable, the log).\n- c (confirmed, E-S13-2).\n- d (probable, E-S13-2).\n', known());
  assert.deepEqual(p.map((x) => x.line), [1, 2, 3]);
  assert.match(p[0].why, /E-S99/);
  assert.match(p[2].why, /unverified/);
});

test('labels: a rule citation states no fact, so a line that only introduces sub-lines stays exempt', T, () => {
  const msg = 'Facts\n- Slices (each within one slice of [R-DEL-01]):\n  - S1 x, 10 min (probable, E-S13-2)\n';
  assert.deepEqual(labelProblems(msg, known()), []);
  assert.equal(labelProblems('Facts\n- Slices of [R-DEL-01] take 30 min:\n', known()).length, 1, 'a digit outside the citation is still a fact');
});

test('labels: a line after the choices is checked again (a trailing status note needs its label)', T, () => {
  const p = labelProblems('Choices:\n1. Post it. A) yes C) no\n2. Stop.\n\nThis is a dry run: the run stops here at G4.1, waiting-human.\n', known());
  assert.deepEqual(p.map((x) => x.line), [5]);
});

test('CLI: labels reads the run ledger, prints failing line numbers and exits 1; clean exits 0; no --run is a usage error', T, () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'ledger.jsonl'), LEDGER_LINES.map((l) => JSON.stringify(l)).join('\n') + '\n');
  fs.writeFileSync(path.join(d, 'msg.md'), 'Done and verified.\n- x (confirmed, E-G5).\n');
  let r = cli('labels', path.join(d, 'msg.md'), '--run', d);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /msg\.md line 1: /);
  fs.writeFileSync(path.join(d, 'ok.md'), '- x (confirmed, E-G5).\n');
  r = cli('labels', path.join(d, 'ok.md'), '--run', d);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /labels clean/);
  assert.equal(cli('labels', path.join(d, 'ok.md')).status, 2);
});

test('labels: a sheet is checked over its Facts block and its answer lines; items, bodies and choices are not', T, () => {
  const sheet = [
    '# Review: PR 12',
    'Written in English; the owner gets a short summary.',
    '',
    '## Facts',
    '',
    'Every line below ends with its label.',
    '',
    '- PR: open, head 1234abcd (confirmed, E-S13-1).',
    '- Not done: none.',
    '',
    '## Items',
    '- Why it matters: a reader lands on a missing page.',
    '',
    'Choices (A yes, C no)',
    '1. Post it. A) B) C)',
    '',
    'Answers (G5): 1A; pushed abc1234.',
  ].join('\n');
  assert.deepEqual(labelProblems(sheet, known()).map((x) => x.line), [9, 17]);
});

test('labels: a block header opening bullets is exempt; a sentence opening them is not', T, () => {
  const p = labelProblems('Fatos (sem resposta)\n- a (confirmed, E-S13-1).\nThe run stopped here.\n- b (confirmed, E-S13-1).\n', known());
  assert.deepEqual(p.map((x) => x.line), [3]);
});

// Plan 051 slice 1: absence claims cite a snapshot or a check/measurement record (run contract §7; shared/sheets.md §5a).
import { g4Problems, g4Check, ledgerKinds } from './checks.mjs';
const ABSENCE_LEDGER = [
  { ts: '2026-11-14T10:00:00Z', kind: 'evidence', id: 'E-S14-1', claim: 'c', status: 'confirmed', artifact: 'a', evidence_kind: 'check' },
  { ts: '2026-11-14T10:00:01Z', kind: 'evidence', id: 'E-S14-2', claim: 'c', status: 'probable', artifact: 'a', evidence_kind: 'read' },
  { ts: '2026-11-14T10:00:02Z', kind: 'evidence', id: 'E-S12-snap', claim: 'c', status: 'confirmed', artifact: 'a', evidence_kind: 'capture' },
  { ts: '2026-11-14T10:00:03Z', kind: 'evidence', id: 'E-S15', claim: 'c', status: 'confirmed', artifact: 'a', evidence_kind: 'measurement' },
  { ts: '2026-11-14T10:00:04Z', kind: 'evidence', id: 'E-S13-1', claim: 'c', status: 'confirmed', artifact: 'a' },
];

test('labels: a line that states an absence cites a snapshot, a check or a measurement; a read record or no kind is reported', T, () => {
  const msg = [
    '- Deviation: none (confirmed, E-S14-1).',
    '- Deviations: none (probable, E-S14-2).',
    '- Blocked: none (confirmed, E-S12-snap).',
    '- Side effects: none (confirmed, E-S13-1).',
    '- Outward: none (confirmed, E-S15).',
    '- Deviations: 2, both on the sheet (probable, E-S14-2).',
    // Replayed on 42 real sheets: "Blocked (X-DEP): none" citing the bindings read is fair evidence, so the rule
    // holds only the two absences the contract defines a record for: deviations and outward actions.
    '- Blocked (X-DEP): none (probable, E-S14-2).',
  ].join('\n');
  const p = labelProblems(msg, ids(ABSENCE_LEDGER), ledgerKinds(ABSENCE_LEDGER));
  assert.deepEqual(p.map((x) => x.line), [2, 4]);
  assert.match(p[0].why, /absence/);
  assert.match(p[0].why, /read/);
});

test('labels: the absence rule reads the field form only, and only a read or kind-less evidence record is reported', T, () => {
  const kinds = ledgerKinds(ABSENCE_LEDGER);
  const known = ids([...ABSENCE_LEDGER, { ts: '2026-11-14T10:00:05Z', kind: 'gate', id: 'G4', result: 'pass' }, { ts: '2026-11-14T10:00:06Z', kind: 'step', id: 'S9' }]);
  const absence = (msg) => labelProblems(msg, known, kinds).filter((x) => /absence/.test(x.why)).map((x) => x.line);
  assert.deepEqual(absence('The fix is not blocked and touches none of the shared code (confirmed, E-S14-2).'), [], 'prose is no field');
  assert.deepEqual(absence('Nothing is blocked; outward steps: none were needed (probable, E-S14-2).'), []);
  assert.deepEqual(absence('**Deviation (since the go-ahead):** none (confirmed, E-S14-2).'), [1], 'a bold field with a parenthesised suffix');
  assert.deepEqual(absence('**Blocked (X-DEP):** none (confirmed, E-S14-2).'), [], 'a binding read is fair evidence that nothing is blocked');
  assert.deepEqual(absence('**Blocked:** none (confirmed, E-S14-2).'), []);
  assert.deepEqual(absence('**Blocked:** none (confirmed)'), [], 'no ID: the other label rules deal with it');
  assert.deepEqual(absence('**Blocked:** none (confirmed, evidence/final.md)'), []);
  assert.deepEqual(absence('- Defaults taken and deviations: none (confirmed, E-S14-2).'), [1], 'the field as the sheet templates name it');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-S14-1).'), [], 'a check record');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-S12-snap).'), [], 'a snapshot');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-G4).'), [], 'a gate id');
  assert.deepEqual(absence('- Deviation: none (confirmed, S9).'), [], 'a step id');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-S13-1).'), [1], 'evidence of no kind');
});

// g4: is the reproduction of G1 shown green at HEAD in evidence/final.md? Synthetic records; any form of line counts.
const G1_RED = '# G1 K-1\n- Test: evidence/repro/cart.repro.test.tsx; beside the code at src/cart/__tests__/cart.repro.test.tsx, untracked; command as bound: npx jest; output with test names: evidence/repro/out.txt\n- Status: red\n';
// A clean verify.mjs block (plan 073 slice 3) that names no reproduction, so each test below reads only its own lines.
// G4 compares the block with the real HEAD of each repository's worktree in state.yaml: one local git repository here.
const gitIn = (cwd, ...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-C', cwd, ...a], { encoding: 'utf8', windowsHide: true });
const WT = tmp();
gitIn(WT, 'init', '-q'); gitIn(WT, 'commit', '-q', '--allow-empty', '-m', 'one');
const WT_HEAD = gitIn(WT, 'rev-parse', 'HEAD').stdout.trim().slice(0, 12);
const STATE_FE = `playbook: bug-resolution\nrepos:\n  fe:\n    base: bbbbbbbbbbbb\n    worktree: "${WT.replace(/\\/g, '/')}"\n`;
const VERIFY_BLOCK = ['', `<!-- verify:begin repo=fe head=${WT_HEAD} -->`, '| Check | Command | Status | Result | vs baseline |', '|---|---|---|---|---|',
  "| Regression test | runner | pass | red at the base bbbbbbbbbbbb (1/1, G1's assertion); 3/3 green at HEAD | n/a |", '| Related tests | runner | pass | exit 0 | none |', '| Module tests | none | not run: no test-runner configuration above the changed files |  |  |',
  '| Type check | tsc | pass | exit 0 | none |', '| Lint | lint | pass | exit 0 | none |', '| Build | none | not run: no build_cmd bound and no default found |  |  |',
  `| Full suite | runner --all | pass | at ${WT_HEAD}: exit 0 | none |`, '<!-- verify:end -->', ''].join('\n');
const withBlock = (final) => (final.includes('verify:begin') ? final : final + VERIFY_BLOCK);
const g4Run = ({ g1 = G1_RED, s17 = null, final = null } = {}) => {
  const d = tmp();
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };
  w('state.yaml', STATE_FE);
  if (g1 !== null) w('evidence/G1.md', g1);
  if (s17 !== null) w('evidence/E-S17.md', s17);
  if (final !== null) w('evidence/final.md', withBlock(final));
  return d;
};

test('g4: G1.md and final.md must exist; a G1 that is not red has no reproduction to rerun', T, () => {
  assert.deepEqual(g4Problems(g4Run({ final: null })), ['evidence/final.md is missing']);
  assert.deepEqual(g4Problems(g4Run({ g1: null, final: 'x' })), ['evidence/G1.md is missing']);
  const notRed = g4Run({ g1: G1_RED.replace('Status: red', 'Status: not reproduced (2 methods tried)'), final: 'anything' });
  assert.deepEqual(g4Check(notRed), { problems: [], note: 'no red reproduction to rerun' });
  assert.match(cli('g4', notRed).stdout, /g4 clean: no red reproduction to rerun/);
});

test('g4: a table row or a prose line naming the reproduction, or its promoted test, that reads green passes', T, () => {
  const row = '| Regression test | npx jest src/cart/__tests__/cart.test.tsx | 3/3 runs green (2 of 2 tests each) | evidence/final/reg.txt | n/a (red at the base: E-G1) |';
  assert.deepEqual(g4Problems(g4Run({ s17: '- Promoted: evidence/repro/cart.repro.test.tsx -> src/cart/__tests__/cart.test.tsx (unchanged)\n', final: `# Final\n${row}\n` })), [], 'a promoted name, matched through the arrow');
  assert.deepEqual(g4Problems(g4Run({ final: row })), [], 'the name without its .repro part');
  assert.deepEqual(g4Problems(g4Run({ final: '1. The reproduction cart.repro.test.tsx passed 3/3 at HEAD.\n' })), [], 'numbered prose');
  assert.deepEqual(g4Problems(g4Run({ final: 'cart.repro.test.tsx: 0 failures, 3 passed; the failed run of the base is in E-G1.' })), []);
});

test('g4: final.md that never names the reproduction, or only its result as red or not stated, fails', T, () => {
  const none = g4Problems(g4Run({ final: '| Regression test | npx jest | 3/3 green | x | n/a |\nAll green.\n' }));
  assert.equal(none.length, 1);
  assert.match(none[0], /does not show the reproduction of G1 \(.*cart\.repro\.test\.tsx.*\) at HEAD; add its result/);
  const red = g4Problems(g4Run({ final: '3. cart.repro.test.tsx against the fix build: it stays red on that oracle by design.\n' }));
  assert.equal(red.length, 1);
  assert.match(red[0], /reads red at HEAD: 3\. cart\.repro\.test\.tsx/);
  assert.equal(g4Problems(g4Run({ final: '| Regression test | cart.repro.test.tsx | 1/3 failed, timed out | x | n/a |' })).length, 1);
  const silent = g4Problems(g4Run({ final: 'See cart.repro.test.tsx in evidence/repro for the rerun.\n' }));
  assert.match(silent.join(), /not stated/);
});

test('g4: words about the base, the baseline or an earlier run do not make a green line red', T, () => {
  assert.deepEqual(g4Problems(g4Run({ final: '| Regression test | cart.repro.test.tsx | 3/3 green | x | red at the base: E-G1; baseline failures unchanged |' })), []);
  assert.deepEqual(g4Problems(g4Run({ final: 'cart.repro.test.tsx is green at HEAD (it failed at the base, as in E-G1).' })), []);
});

test('g4: a line that mixes a red and a green word reads red; a test name containing fail or pass is not a word', T, () => {
  const red = (final) => g4Problems(g4Run({ final })).length;
  assert.equal(red('| Regression test | cart.repro.test.tsx | 0/3 green, 3 failed | x | n/a |'), 1);
  assert.equal(red('cart.repro.test.tsx: 2/3 passed, 1 failed'), 1);
  assert.equal(red('cart.repro.test.tsx: still red at HEAD (3/3 failed); the new spec passes'), 1);
  assert.equal(red('cart.repro.test.tsx: 2/3 passed'), 1, 'k/N passed with k < N');
  assert.equal(red('cart.repro.test.tsx: 3/3 green'), 0);
  assert.equal(red('cart.repro.test.tsx: 3/3 passed, 0 failed'), 0);
  const failName = g4Run({ g1: G1_RED.replace(/cart\.repro\.test\.tsx/g, 'fail-fast.repro.test.tsx') });
  const withFinal = (final) => { fs.writeFileSync(path.join(failName, 'evidence', 'final.md'), withBlock(final)); return g4Problems(failName); };
  assert.deepEqual(withFinal('fail-fast.repro.test.tsx: 3/3 green'), [], 'the name holds "fail"');
  assert.deepEqual(withFinal('pass-through.repro.test.tsx is not named; fail-fast.repro.test.tsx: 3/3 green'), []);
});

// Review 2 of plan 051: correct records the red reading refused, and a red one it let through.
test('g4: a baseline-covered failure beside a green row, a red-to-green line and a word about G1 are not red; red at HEAD and at the base is', T, () => {
  const ok = (final) => assert.deepEqual(g4Problems(g4Run({ final })), [], final);
  const many = '| Related tests | npx jest cart.repro.test.tsx totals.test.tsx | 41 passed, 1 failed | b.txt | all failures in baseline |\n';
  ok(`| Regression test | cart.repro.test.tsx | 3/3 green | a.txt | n/a |\n${many}`);
  ok('cart.repro.test.tsx: red -> green, 3/3 passed at HEAD');
  ok('the failing assertion of G1 in cart.repro.test.tsx now passes, 3/3 green');
  ok('cart.repro.test.tsx (the reproduction that failed in G1): 3/3 green at HEAD');
  const bad = (final) => assert.equal(g4Problems(g4Run({ final })).length, 1, final);
  bad('- cart.repro.test.tsx: 3/3 failed at HEAD and at the base; checkout.test.tsx passes');
  bad(many); // with no other line showing the reproduction green, a failure in that row may be the reproduction's
  const rb = '# G1 K-1\n- Test: spec/cart_spec.rb\n- Status: red\n';
  assert.equal(g4Problems(g4Run({ g1: rb, final: 'cart_spec.rb: 1/3 failed' })).length, 1, 'an rspec name is recognised');
});

test('g4: more test file shapes are recognised; a G1 with no test file name is clean with a note, exit 0', T, () => {
  for (const [name, file] of [['test_cart.py', 'tests/test_cart.py'], ['cart_test.go', 'pkg/cart_test.go'], ['cart.cy.ts', 'cypress/e2e/cart.cy.ts'], ['CartTest.java', 'src/CartTest.java'], ['CartTests.cs', 'T/CartTests.cs'], ['cart.feature', 'features/cart.feature'], ['cart.spec.py', 'a/cart.spec.py']]) {
    const g1 = G1_RED.replace(/evidence\/repro\/cart\.repro\.test\.tsx; beside the code at src\/cart\/__tests__\/cart\.repro\.test\.tsx/, file);
    assert.deepEqual(g4Problems(g4Run({ g1, final: `${name}: 3/3 green` })), [], name);
    assert.equal(g4Problems(g4Run({ g1, final: `${name}: 1/3 failed` })).length, 1, `${name} red`);
  }
  const none = g4Run({ g1: '# G1 K-1\n- Test: scripted reproduction, node scripts/repro.mjs\n- Status: red\n', final: 'All green.\n' });
  assert.deepEqual(g4Check(none), { problems: [], note: 'no test file name in G1.md' });
  const r = cli('g4', none);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /g4 clean: no test file name in G1\.md/);
});

test('g4: a final.md without the verify.mjs block, or with a failing row, fails; G4 reads the tool, not prose', T, () => {
  const d = g4Run({ final: 'x' });
  fs.writeFileSync(path.join(d, 'evidence', 'final.md'), 'cart.repro.test.tsx: 3/3 green\n');
  assert.deepEqual(g4Problems(d), ['final.md has no block written by verify.mjs: run `verify.mjs checks`']);
  assert.deepEqual(g4Problems(g4Run({ final: 'cart.repro.test.tsx: 3/3 green\n' + VERIFY_BLOCK.replace('| Lint | lint | pass |', '| Lint | lint | fail |') })),
    ['final.md: Lint (fe) failed: exit 0']);
});

test('g4: each repository of state.yaml has its block, at the real HEAD of its worktree', T, () => {
  const d = g4Run({ final: 'cart.repro.test.tsx: 3/3 green\n' });
  assert.deepEqual(g4Problems(d), []);
  const moved = tmp();
  gitIn(moved, 'init', '-q'); gitIn(moved, 'commit', '-q', '--allow-empty', '-m', 'one'); gitIn(moved, 'commit', '-q', '--allow-empty', '-m', 'two');
  fs.writeFileSync(path.join(d, 'state.yaml'), STATE_FE.replace(WT.replace(/\\/g, '/'), moved.replace(/\\/g, '/')));
  assert.match(g4Problems(d).join('\n'), new RegExp(`the block of fe is at ${WT_HEAD}, the tree's HEAD is \\w{12}: rerun`), 'a commit after checks and suite');
  fs.writeFileSync(path.join(d, 'state.yaml'), `${STATE_FE}  be:\n    base: bbbbbbbbbbbb\n    worktree: "/nowhere"\n`);
  assert.match(g4Problems(d).join('\n'), /final\.md has no verify block for be/);
  fs.writeFileSync(path.join(d, 'state.yaml'), 'playbook: bug-resolution\n');
  assert.match(g4Problems(d).join('\n'), /state\.yaml names no repository/);
});

test('CLI: g4 prints one line per problem, exits 1, records nothing; clean exits 0; no run is a usage error', T, () => {
  const bad = g4Run({ final: 'prose only\n' });
  const r = cli('g4', bad);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^g4: final\.md does not show/);
  assert.equal(fs.existsSync(path.join(bad, 'ledger.jsonl')), false);
  const ok = cli('g4', g4Run({ final: 'cart.repro.test.tsx passes 3/3\n' }));
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /g4 clean/);
  assert.equal(cli('g4').status, 2);
});

// Plan 056 slice 1a: G1 covers every PRE, STEP and OBS item of the ticket as written. The fixtures are run folders built from
// the audit with neutral names (evals/bug-resolution/fixtures/fidelity/README.md).
import { g1Check, briefProblems } from './checks.mjs';
const FIDELITY = path.resolve(import.meta.dirname, '..', '..', 'evals', 'bug-resolution', 'fixtures', 'fidelity');
const fixtureRun = (name, edit = {}) => {
  const d = tmp();
  fs.cpSync(path.join(FIDELITY, name), d, { recursive: true });
  for (const [rel, fn] of Object.entries(edit)) { const f = path.join(d, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, fn(fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '')); }
  return d;
};
// The judge's verdict file: every STEP and OBS item of the fixture performed, unless a test says otherwise.
const performed = (name) => () => fs.readFileSync(path.join(FIDELITY, name, 'intake.md'), 'utf8').split('\n').map((l) => l.match(/^\| ((?:STEP|OBS)-\d+) \|/)?.[1]).filter(Boolean).map((id) => `- ${id}: performed; ticket "q"; spec "s"`).join('\n') + '\n';
const judgedRun = (name, edit = {}) => fixtureRun(name, { 'subagents/fidelity-judge.md': performed(name), ...edit });
const g1Of = (name, edit) => g1Check(judgedRun(name, edit)).problems;
const exactG1 = (fn) => ({ 'evidence/G1.md': fn });
const answerLine = (o) => `${JSON.stringify({ ts: '2026-11-12T09:35:00Z', kind: 'answer', ...o })}\n`;

test('g1: a faithful record passes; a missing row, a missing spec line or a blank one fails', T, () => {
  assert.deepEqual(g1Of('faithful-exact'), []);
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace(/^\| STEP-2 .*\n/m, ''))).join('\n'), /STEP-2 .*no row/);
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace('task-list.repro.spec.ts:9', 'task-list.repro.spec.ts:99'))).join('\n'), /STEP-1 .*line 99/);
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace('task-list.repro.spec.ts:9', 'task-list.repro.spec.ts:2'))).join('\n'), /STEP-1 .*line 2/);
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace('evidence/repro/task-list.repro.spec.ts:13', 'the reload, seen in the browser'))).join('\n'), /STEP-3 .*cites no spec line/);
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace('task-list.repro.spec.ts:12', 'other.spec.ts:12'))).join('\n'), /STEP-2 .*other\.spec\.ts.*not in evidence\/repro/);
});

test('g1: an OBS row that does not say yes, and an intake with no Items table, fail', T, () => {
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace(/(\| OBS-1 .*\| )yes \|/, '$1no: the list shows 1 |'))).join('\n'), /OBS-1 .*yes/);
  assert.match(g1Of('faithful-exact', { 'intake.md': (t) => t.replace(/## Items[\s\S]*/, '') }).join('\n'), /intake\.md has no Items table/);
});

test('g1: a PRE value that differs from the quote needs an owner answer; an assumed answer is not one, a standing one is', T, () => {
  const swapped = exactG1((t) => t.replace('| PRE-2 | PRE | tenant T2 | yes |', '| PRE-2 | PRE | tenant T9 | no: answer preflight/2 |'));
  assert.match(g1Of('faithful-exact', swapped).join('\n'), /PRE-2 .*tenant T9.*no owner answer/);
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace('| PRE-2 | PRE | tenant T2 | yes |', '| PRE-2 | PRE | tenant T9 | yes |'))).join('\n'), /PRE-2 /, 'a yes is not read: the value is compared');
  assert.deepEqual(g1Of('faithful-exact', { ...swapped, 'ledger.jsonl': () => answerLine({ sheet: 'preflight', item: '2', verbatim: 'standing paragraph: T9', standing: true }) }), [], 'an evaluation run\'s standing answer is the owner\'s');
  assert.match(g1Of('faithful-exact', { ...swapped, 'ledger.jsonl': () => answerLine({ sheet: 'preflight', item: '2', verbatim: '--hyper', standing: true, assumed: true, option: 'T9' }) }).join('\n'), /PRE-2 .*no owner answer/);
  assert.deepEqual(g1Of('faithful-exact', { ...swapped, 'ledger.jsonl': () => answerLine({ sheet: 'preflight', item: '2', verbatim: 'use T9' }) }), []);
  assert.deepEqual(g1Of('faithful-exact', exactG1((t) => t.replace('| PRE-2 | PRE | tenant T2 | yes |', '| PRE-2 | PRE | tenant T2, as E2E_USER | yes |'))), [], 'the value holds every word of the quote');
});

test('g1: a forced condition passes only as a PRE item (D4)', T, () => {
  assert.deepEqual(g1Of('faithful-forced-pre'), []);
  assert.match(g1Of('faithful-forced-pre', exactG1((t) => t.replace(' (PRE-2)', ''))).join('\n'), /forced condition .*not a PRE item/i);
  assert.match(g1Of('faithful-forced-pre', exactG1((t) => t.replace('(PRE-2)', '(STEP-1)'))).join('\n'), /forced condition .*not a PRE item/i);
  assert.match(g1Of('faithful-exact', exactG1((t) => t.replace('- Method: e2e;', '- Method: e2e with interception;'))).join('\n'), /forced condition/i, 'an intercepting method with no forced condition named');
});

test('g1 replay: the wrong-screen record fails, the three faithful records pass', T, () => {
  const bad = g1Of('wrong-screen').join('\n');
  assert.match(bad, /STEP-3 .*no row/);
  assert.match(bad, /PRE-1 .*no owner answer/, 'its assumed hyper answer is not the owner\'s');
  assert.match(bad, /PRE-2 .*members drawer/);
  assert.match(bad, /forced condition .*not a PRE item/i);
  for (const name of ['faithful-exact', 'faithful-owner-answer', 'faithful-forced-pre']) assert.deepEqual(g1Of(name), [], name);
});

test('CLI: g1 prints one line per problem and exits 1; clean exits 0; no run is a usage error', T, () => {
  const r = cli('g1', fixtureRun('wrong-screen'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^g1: /m);
  const ok = cli('g1', judgedRun('faithful-owner-answer'));
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /g1 clean/);
  assert.equal(cli('g1').status, 2);
});

// The investigation brief carries only the template and its slots: no hypothesis, no assertion, no ban the map lacks.
const TEMPLATE = fs.readFileSync(path.resolve(import.meta.dirname, '..', '..', 'playbooks', 'bug-resolution', 'assets', 'investigate-brief.md'), 'utf8');
const rendered = TEMPLATE.replace(/\{[^{}\n]*\}/g, 'value');

test('brief: a brief rendered from the template is clean; an added cause, assertion or unmapped ban fails', T, () => {
  assert.deepEqual(briefProblems(rendered, TEMPLATE), []);
  const add = (line) => rendered.replace('**Ledger lines**', `${line}\n\n**Ledger lines**`);
  assert.match(briefProblems(add('Leading hypothesis: the drawer omits the job list from its save.'), TEMPLATE).join('\n'), /cause/);
  assert.match(briefProblems(add('Assert: `variables.unassignJobs` includes 101.'), TEMPLATE).join('\n'), /assertion/);
  assert.match(briefProblems(add('Do NOT write to the test environment (intercept and abort mutations).'), TEMPLATE).join('\n'), /ban/);
  assert.deepEqual(briefProblems(add('Do not delete records you did not create.'), TEMPLATE, '## Test data\n- Do not delete records you did not create.\n'), [], 'a ban the map states');
  assert.deepEqual(briefProblems(add('Exploration reached the list in an earlier session.'), TEMPLATE), [], 'an added line that names none of them');
  const slot = rendered.replace('defaults value', 'defaults the likely cause is a missing guard in the save');
  assert.match(briefProblems(slot, TEMPLATE).join('\n'), /cause/);
});

test('CLI: brief exits 1 on a problem, 0 when clean, 2 without a file', T, () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'ok.md'), rendered);
  fs.writeFileSync(path.join(d, 'bad.md'), rendered.replace('**Ledger lines**', 'Expected cause: the save omits the job list.\n\n**Ledger lines**'));
  assert.equal(cli('brief', path.join(d, 'ok.md')).status, 0);
  const r = cli('brief', path.join(d, 'bad.md'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^brief: line \d+: /m);
  assert.equal(cli('brief').status, 2);
});

// Plan 076 slice 6 (GE-01): G1 is graded on coverage, every ticket item mapped to a spec line; the fidelity judge is an
// option the playbook may use, so its file and verdict lines are never required, and what it says comes back as notes for
// the owner, never as problems that refuse the gate (its field TNR was 0.0: every owner acceptance flagged).
const notesOf = (name, edit) => g1Check(judgedRun(name, edit)).notes;
test('g1: a judge verdict not performed or unclear is a note until the owner accepts that item, never a problem', T, () => {
  const judged = (verdict, ledger = '') => ({ 'subagents/fidelity-judge.md': () => `# Fidelity judge\n- STEP-1: performed; ticket "open Tasks > List"; spec "tab List"\n- STEP-2: performed; ticket "q"; spec "s"\n- STEP-3: performed; ticket "q"; spec "s"\n- OBS-1: ${verdict}; ticket "the list shows no tasks"; spec "toHaveCount(3)"\n`, 'ledger.jsonl': () => ledger });
  assert.deepEqual(g1Of('faithful-exact', judged('performed')), []);
  assert.deepEqual(notesOf('faithful-exact', judged('performed')), []);
  assert.deepEqual(g1Of('faithful-exact', judged('not performed')), [], 'coverage holds: the gate is not refused');
  assert.match(notesOf('faithful-exact', judged('not performed')).join('\n'), /fidelity judge: OBS-1 not performed/);
  assert.match(notesOf('faithful-exact', judged('unclear', answerLine({ sheet: 'fidelity', item: 'OBS-1', verbatim: '--hyper', standing: true, assumed: true, option: 'pass' }))).join('\n'), /fidelity judge: OBS-1 unclear/);
  assert.deepEqual(notesOf('faithful-exact', judged('unclear', answerLine({ sheet: 'fidelity', item: 'OBS-1', verbatim: 'the count is the ticket\'s result; accept', option: 'A' }))), []);
  assert.match(notesOf('faithful-exact', judged('not performed', answerLine({ sheet: 'fidelity', item: 'OBS-1', verbatim: 'no, wrong screen', option: 'B' }))).join('\n'), /fidelity judge: OBS-1 not performed/);
});

test('g1: the judge\'s reason line no or unclear is a note; yes, an older file without it, or no judge file at all is none', T, () => {
  const withReason = (r) => ({ 'subagents/fidelity-judge.md': () => `- STEP-1: performed; ticket "q"; spec "s"\n- STEP-2: performed; ticket "q"; spec "s"\n- STEP-3: performed; ticket "q"; spec "s"\n- OBS-1: performed; ticket "q"; spec "s"\n${r}` });
  assert.deepEqual(notesOf('faithful-exact', withReason('- reason: yes; "expected 0, got 3"\n')), []);
  assert.deepEqual(notesOf('faithful-exact', withReason('')), [], 'an older judge file with neither verdict line');
  for (const r of ['- reason: no; "login timed out"\n', '- reason: unclear; "?"\n']) {
    assert.deepEqual(g1Of('faithful-exact', withReason(r)), [], r);
    assert.match(notesOf('faithful-exact', withReason(r)).join('\n'), /reported reason: (no|unclear)/, r);
  }
});

test('g1: the fidelity judge is optional: no verdict file, or no line for an item, leaves coverage to decide', T, () => {
  const bare = g1Check(fixtureRun('faithful-exact'));
  assert.deepEqual(bare.problems, [], 'coverage alone passes');
  assert.deepEqual(bare.notes, []);
  const partial = { 'subagents/fidelity-judge.md': () => '- STEP-1: performed; ticket "q"; spec "s"\n' };
  assert.deepEqual(g1Of('faithful-exact', partial), []);
  // coverage still refuses without a judge: a ticket item with no spec line is a fidelity gap
  const gap = fixtureRun('faithful-exact', exactG1((t) => t.replace(/^\| STEP-2 .*\n/m, '')));
  assert.match(g1Check(gap).problems.join('\n'), /STEP-2 .*no row/);
});

test('g1: hyper\'s standing pass is never the owner\'s answer, assumed or not; an evaluation\'s standing answer is', T, () => {
  const swapped = exactG1((t) => t.replace('| PRE-2 | PRE | tenant T2 | yes |', '| PRE-2 | PRE | tenant T9 | no: answer preflight/2 |'));
  const mode = answerLine({ sheet: 'hyper', item: 'mode', verbatim: 'fix it, modo hyper', standing: true });
  const pass = answerLine({ sheet: 'preflight', item: '2', verbatim: 'fix it, modo hyper', standing: true });
  assert.match(g1Of('faithful-exact', { ...swapped, 'ledger.jsonl': () => mode + pass }).join('\n'), /PRE-2 .*no owner answer/, 'the mode line\'s words');
  assert.match(g1Of('faithful-exact', { ...swapped, 'ledger.jsonl': () => answerLine({ sheet: 'preflight', item: '2', verbatim: '--hyper', standing: true }) }).join('\n'), /PRE-2 .*no owner answer/, 'the flag with no mode line');
  assert.deepEqual(g1Of('faithful-exact', { ...swapped, 'ledger.jsonl': () => mode + answerLine({ sheet: 'preflight', item: '2', verbatim: 'use T9' }) }), [], 'the owner\'s own reply in a hyper run');
  // Review round 2: other words on a standing line of a hyper run are still the mode's.
  assert.match(g1Of('faithful-exact', { ...swapped, 'ledger.jsonl': () => mode + answerLine({ sheet: 'preflight', item: '2', verbatim: 'hyper: recommended', standing: true }) }).join('\n'), /PRE-2 .*no owner answer/, 'any standing line once the mode is on');
});

// Plan 083 S4 (audit case 4): a record that still cites an evidence ID whose newest ledger line is `refuted`, unchanged since
// the refutation, states a cause that was shown false (run contract §4, R-ART-01).
test('refutedCitations: a record citing a refuted ID unchanged since the refutation is named; a corrected one is not', T, async () => {
  const { refutedCitations } = await import('./checks.mjs');
  const run = tmp();
  for (const d of ['verification', 'sheets', 'evidence']) fs.mkdirSync(path.join(run, d));
  const write = (rel, text, at) => { const f = path.join(run, rel); fs.writeFileSync(f, text); fs.utimesSync(f, at, at); };
  const before = new Date('2026-12-08T10:00:00Z'); const after_ = new Date('2026-12-08T12:00:00Z');
  write('verification/ac-matrix.md', '| AC-2 | the race between save and reload | E-S7 |\n', before);
  write('sheets/final.md', 'AC-2 holds: the save races the reload (confirmed, E-S7)\n', before);
  write('sheets/plan.md', 'AC-1 holds (confirmed, E-S3)\n', before);
  write('evidence/S7-recheck.md', 'The race did not reproduce in 10 runs; E-S7 is refuted.\n', after_);
  write('report.md', 'The race was ruled out (confirmed, E-S7).\n', after_);
  const entries = [
    { kind: 'evidence', id: 'E-S3', claim: 'AC-1', status: 'confirmed', artifact: 'evidence/S3.md', ts: '2026-12-08T09:00:00Z' },
    { kind: 'evidence', id: 'E-S7', claim: 'a race', status: 'probable', artifact: 'evidence/S7.md', ts: '2026-12-08T09:30:00Z' },
    { kind: 'evidence', id: 'E-S7', claim: 'no race', status: 'refuted', artifact: 'evidence/S7-recheck.md', ts: '2026-12-08T11:00:00Z' },
  ];
  const found = refutedCitations(run, entries);
  assert.deepEqual(found.map((x) => x.file).sort(), ['sheets/final.md', 'verification/ac-matrix.md']);
  assert.ok(found.every((x) => x.id === 'E-S7' && x.refutedAt === '2026-12-08T11:00:00Z'));
  // An ID refuted and then confirmed again by a newer line is not refuted.
  assert.deepEqual(refutedCitations(run, [...entries, { kind: 'evidence', id: 'E-S7', claim: 'race again', status: 'confirmed', artifact: 'evidence/S7b.md', ts: '2026-12-08T13:00:00Z' }]), []);
});

test('labels: a confirmed label resting only on refuted records is flagged unless the line states the refutation', T, async () => {
  const { labelProblems, ledgerIds } = await import('./checks.mjs');
  const known = ledgerIds([{ kind: 'evidence', id: 'E-S7', claim: 'no race', status: 'refuted', artifact: 'evidence/S7-recheck.md' }]);
  const bad = labelProblems('AC-2 holds: the save races the reload (confirmed, E-S7)\n', known);
  assert.match(bad.map((x) => x.why).join('\n'), /confirmed over records that are refuted/);
  assert.deepEqual(labelProblems('The race was ruled out (confirmed, E-S7)\n', known), []);
  assert.deepEqual(labelProblems('The race claim was refuted by ten green runs (confirmed, E-S7)\n', known), []);
  // Review round 1: ordinary words are no refutation, and a refuted record mixed with a probable one backs nothing.
  for (const line of ['The fix holds: the error no longer appears (confirmed, E-S7)', 'The flag returns false on expiry (confirmed, E-S7)', 'After the fix the bug did not reproduce in 10 runs (confirmed, E-S7)']) {
    assert.match(labelProblems(`${line}\n`, known).map((x) => x.why).join('\n'), /confirmed over records that are refuted/, line);
  }
  const mixed = ledgerIds([{ kind: 'evidence', id: 'E-S7', status: 'refuted' }, { kind: 'evidence', id: 'E-S8', status: 'probable' }]);
  assert.match(labelProblems('The cause is the cache (confirmed, E-S7, E-S8)\n', mixed).map((x) => x.why).join('\n'), /confirmed over records that are refuted, probable/);
});

test('plan 096 F7: a brief that fills a nested template slot ({... `{skill}` ...}) as a whole is clean, and its slots are still read', T, () => {
  // The 2026-12-16 run: the kit-worktree slot nests `{skill}`, so the rendered line matched no template line and fell to the
  // cause test against the template's own fixed words ("hypothesis", "expected cause"): refused twice, then worked around.
  let whole = TEMPLATE;
  while (/\{[^{}\n]*\}/.test(whole)) whole = whole.replace(/\{[^{}\n]*\}/g, 'value');
  assert.deepEqual(briefProblems(whole, TEMPLATE), []);
  const slot = whole.replace('defaults value', 'defaults the likely cause is a missing guard in the save');
  assert.match(briefProblems(slot, TEMPLATE).join('\n'), /a slot names a cause/);
});
