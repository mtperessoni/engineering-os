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
import { g4Problems, ledgerKinds } from './checks.mjs';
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
    '- X-DEP: none (probable, E-S14-2).',
    '- Blocked: none (confirmed, E-S12-snap).',
    '- Side effects: none (confirmed, E-S13-1).',
    '- Outward: none (confirmed, E-S15).',
    '- Deviations: 2, both on the sheet (probable, E-S14-2).',
  ].join('\n');
  const p = labelProblems(msg, ids(ABSENCE_LEDGER), ledgerKinds(ABSENCE_LEDGER));
  assert.deepEqual(p.map((x) => x.line), [2, 4]);
  assert.match(p[0].why, /absence/);
  assert.match(p[0].why, /read/);
});

// g4 (design 2.1 item 1): the record of the final-verification gate, checked by code.
const G1_MD = [
  '# G1 ABC-1',
  '- Method: e2e; earlier methods not run: none',
  '- Test: evidence/repro/loans.spec.ts; in the tree at e2e/loans.spec.ts; command as bound: npx playwright test loans.spec.ts; output with test names: evidence/repro/out.txt',
  '- Result: 3/3 runs red',
  '- Status: red',
].join('\n');
const S17_MD = [
  '# E-S17 web',
  '- Promoted: evidence/repro/loans.spec.ts -> e2e/loans.spec.ts (unchanged)',
  '- Red at the base abc123abc123: E-G1 holds, test unchanged',
  '- Green at HEAD def456def456: 3/3, command npx playwright test loans.spec.ts, output evidence/final/out.txt',
].join('\n');
const finalMd = (rows = {}) => [
  '# Final verification at web@def456def456',
  'Last review round read: def456def456 (review 2/5). Same as HEAD: yes',
  '| Check | Command | Result | Output | vs baseline |',
  '|---|---|---|---|---|',
  `| Regression test | ${rows.regCmd ?? 'npx playwright test e2e/loans.spec.ts'} | ${rows.regResult ?? '3/3 green'} | evidence/final/reg.txt | n/a |`,
  `| Related tests | npm test | ${rows.related ?? '40 pass, 0 fail'} | evidence/final/rel.txt | ${rows.relBase ?? 'n/a'} |`,
  `| e2e of touched flows | ${rows.e2eCmd ?? 'npx playwright test e2e/loans.spec.ts'} | 3/3 green | evidence/final/e2e.txt | n/a |`,
  '| Full suite | not run: small fix, 3 files | | | |',
  '| AC matrix | verification/ac-matrix.md | 1/1 confirmed | | |',
].join('\n');
const g4Run = ({ g1 = G1_MD, s17 = S17_MD, final = finalMd(), extra = {} } = {}) => {
  const d = tmp();
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), text); };
  if (g1 !== null) w('evidence/G1.md', g1);
  if (s17 !== null) w('evidence/E-S17.md', s17);
  if (final !== null) w('evidence/final.md', final);
  for (const [rel, text] of Object.entries(extra)) w(rel, text);
  return d;
};

test('g4: a record that follows evidence-records.md passes, whatever the case and spacing of its cells', T, () => {
  assert.deepEqual(g4Problems(g4Run()), []);
  const loose = finalMd().replace('| Regression test |', '|REGRESSION TEST|').replace('3/3 green', ' 3 / 3  Green ').replace('Last review round read', 'last review round read');
  assert.deepEqual(g4Problems(g4Run({ final: loose })), []);
});

test('g4: a prose final.md (no table) fails, naming the table and the missing review line', T, () => {
  const prose = ['# Final verification', '1. The regression test passes 3/3.', '2. Related tests pass.'].join('\n');
  const p = g4Problems(g4Run({ final: prose }));
  assert.ok(p.some((m) => /table/.test(m)), p.join('\n'));
  assert.ok(p.some((m) => /Last review round read/.test(m)), p.join('\n'));
});

test('g4: the Regression test row is required, N/N green, and names the test of G1 or the Promoted target of E-S17', T, () => {
  const noRow = finalMd().split('\n').filter((l) => !/Regression test/.test(l)).join('\n');
  assert.ok(g4Problems(g4Run({ final: noRow })).some((m) => /Regression test row/.test(m)));
  assert.ok(g4Problems(g4Run({ final: finalMd({ regResult: '2/3 green' }) })).some((m) => /N\/N green/.test(m)));
  const other = g4Problems(g4Run({ final: finalMd({ regCmd: 'npx playwright test e2e/other.spec.ts' }) }));
  assert.ok(other.some((m) => /Regression test row/.test(m) && /other\.spec/.test(m)), other.join('\n'));
  assert.ok(g4Problems(g4Run({ g1: null })).some((m) => /G1\.md/.test(m)));
});

test('g4: E-S17.md needs its Promoted and Red at the base lines', T, () => {
  const p1 = g4Problems(g4Run({ s17: S17_MD.split('\n').filter((l) => !/Promoted/.test(l)).join('\n') }));
  assert.ok(p1.some((m) => /Promoted/.test(m)), p1.join('\n'));
  const p2 = g4Problems(g4Run({ s17: S17_MD.split('\n').filter((l) => !/Red at the base/.test(l)).join('\n') }));
  assert.ok(p2.some((m) => /Red at the base/.test(m)), p2.join('\n'));
  assert.ok(g4Problems(g4Run({ s17: null })).some((m) => /E-S17\.md/.test(m)));
});

test('g4: a red or failed Result cell needs "in baseline" in its vs baseline cell; "0 fail" is not red', T, () => {
  const bad = g4Problems(g4Run({ final: finalMd({ related: '38 pass, 2 fail', relBase: 'new: a.test.ts' }) }));
  assert.ok(bad.some((m) => /Related tests/.test(m) && /baseline/.test(m)), bad.join('\n'));
  assert.ok(g4Problems(g4Run({ final: finalMd({ related: '38 pass, 2 red', relBase: 'n/a' }) })).some((m) => /baseline/.test(m)));
  assert.deepEqual(g4Problems(g4Run({ final: finalMd({ related: '38 pass, 2 fail', relBase: 'all failures in baseline' }) })), []);
});

test('g4: an e2e spec that is not the one of G1 needs a red run at the base on record', T, () => {
  const spec = { e2eCmd: 'npx playwright test e2e/new-oracle.spec.ts' };
  const p = g4Problems(g4Run({ final: finalMd(spec) }));
  assert.ok(p.some((m) => /new-oracle\.spec/.test(m) && /red/.test(m)), p.join('\n'));
  const recorded = g4Run({ final: finalMd(spec), extra: { 'evidence/E-S12.md': '- e2e/new-oracle.spec.ts: red at the base 3/3, failing assertion as E-G1' } });
  assert.deepEqual(g4Problems(recorded), []);
});

test('CLI: g4 prints one message per problem, exits 1, records nothing; a clean record exits 0; no run is a usage error', T, () => {
  const bad = g4Run({ final: '# Final\nprose only' });
  const r = cli('g4', bad);
  assert.equal(r.status, 1);
  assert.ok(r.stdout.trim().split('\n').length >= 2, r.stdout);
  assert.equal(fs.existsSync(path.join(bad, 'ledger.jsonl')), false);
  const ok = cli('g4', g4Run());
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /g4 clean/);
  assert.equal(cli('g4').status, 2);
});
