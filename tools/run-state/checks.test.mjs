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
  assert.deepEqual(p.map((x) => x.line), [1, 3]); // plan 103 review: `(probable, the log)` is a word label, no ID needed
  assert.match(p[0].why, /E-S99/);
  assert.match(p[1].why, /unverified/);
  assert.doesNotMatch(JSON.stringify(p), /cites no ID/);
});

test('labels: a word label (confirmed) or (probable) needs no ID; an unlabelled line and a mid-line label still fail (plan 103 S2)', T, () => {
  const ok = ['- The spec is green at HEAD (confirmed).', '- The mobile layout was not checked (probable).', '- Pushed to origin (confirmed)', '**Fixed:** the cart keeps its rows (confirmed).'].join('\n');
  assert.deepEqual(labelProblems(ok, known()), []);
  const bad = labelProblems('- The spec is green at HEAD.\n- The spec is green (confirmed) at HEAD.\n- a (probable, E-S99).\n- b (confirmed, E-S99).\n', known());
  assert.deepEqual(bad.map((x) => x.line), [1, 2, 3, 4]);
  assert.match(bad[0].why, /no label/);
  assert.match(bad[1].why, /not last/);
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
import { ledgerKinds } from './checks.mjs';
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
  assert.deepEqual(absence('**Blocked:** none (confirmed)'), [], 'Blocked is no absence field');
  assert.deepEqual(absence('- Deviation: none (probable)'), [1], 'a word label shows no check: an absence still needs one (plan 103 S2)');
  assert.deepEqual(absence('- Defaults taken and deviations: none (confirmed)'), [1]);
  assert.deepEqual(absence('**Blocked:** none (confirmed, evidence/final.md)'), []);
  assert.deepEqual(absence('- Defaults taken and deviations: none (confirmed, E-S14-2).'), [1], 'the field as the sheet templates name it');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-S14-1).'), [], 'a check record');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-S12-snap).'), [], 'a snapshot');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-G4).'), [], 'a gate id');
  assert.deepEqual(absence('- Deviation: none (confirmed, S9).'), [], 'a step id');
  assert.deepEqual(absence('- Deviation: none (confirmed, E-S13-1).'), [1], 'evidence of no kind');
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

test('plan 099: the proof, G1, G4, AC, design, review, verdict and brief subcommands are gone (usage error), the others stay in the usage', T, () => {
  for (const sub of ['g1', 'g4', 'ac', 'design', 'review', 'proof', 'verdict', 'brief']) assert.equal(cli(sub, os.tmpdir()).status, 2, sub);
  const help = cli('--help').stdout;
  for (const sub of ['render', 'labels', 'outward', 'files', 'budget']) assert.match(help, new RegExp(`^  ${sub} `, 'm'), sub);
  assert.doesNotMatch(help, /^  (g1|g4|ac|design|review|proof|verdict|brief) /m);
});
