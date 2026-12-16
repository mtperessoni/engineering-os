// Tests of plan 097 slice 4 in collect.mjs: test calls and minutes by kind, the repeat multiplier and escape candidates.
// Offline, fixtures in a temp folder, a timeout per test. Neutral command strings only (no machine signatures needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyseSession, collect, testKind, testExecution, testCounts, defectSignals, escapeCandidates, TEST_KINDS, ESCAPE_NOTE } from './collect.mjs';

const T = { timeout: 10000 };
const SIG = { memory: [], runner: [], suite: [/^boundsuite\b/], stack: [] };
const at = (min, sec = 0) => new Date(Date.UTC(2026, 11, 8, 10, min, sec)).toISOString();
const line = (o) => JSON.stringify(o);
let seq = 0;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'eos-tbk-'));

/** A transcript from steps {m, s, dur (s), cmd, agent}: one tool_use line and its result line each. */
function transcript(root, id, steps) {
  const dir = path.join(root, 'tx', 'c--repo');
  fs.mkdirSync(path.join(dir, id, 'subagents'), { recursive: true });
  const files = { main: [], sub: [] };
  for (const st of steps) {
    const tid = `t${++seq}`; const start = at(st.m, st.s ?? 0); const end = at(st.m, (st.s ?? 0) + (st.dur ?? 1));
    const bucket = st.agent ? files.sub : files.main;
    bucket.push(line({ type: 'assistant', timestamp: start, cwd: 'C:/w/tree', message: { id: `m${seq}`, model: 'm-1', content: [{ type: 'tool_use', id: tid, name: 'Bash', input: { command: st.cmd } }] } }));
    bucket.push(line({ type: 'user', timestamp: end, cwd: 'C:/w/tree', message: { content: [{ type: 'tool_result', tool_use_id: tid, is_error: false, content: 'ok' }] } }));
  }
  const main = path.join(dir, `${id}.jsonl`);
  fs.writeFileSync(main, files.main.join('\n') + '\n');
  if (files.sub.length) fs.writeFileSync(path.join(dir, id, 'subagents', 'agent-a1.jsonl'), files.sub.join('\n') + '\n');
  return main;
}
const analyse = (steps) => { const root = tmp(); try { return analyseSession(transcript(root, 's-1', steps), SIG); } finally { fs.rmSync(root, { recursive: true, force: true }); } };

// 1. the classifier
test('testKind: each kind from a command string', T, () => {
  const rows = [
    ['npx playwright test e2e/a.spec.ts --repeat-each 3', 'e2e'],
    ['pwsh -File e2e-one.ps1 -Spec a.spec.ts', 'e2e'],
    ['npx cypress run --spec cypress/a.cy.ts', 'e2e'],
    ['node node_modules/jest/bin/jest.js libs/a/src/x.test.tsx', 'targeted'],
    ['npx jest --testNamePattern "rounds totals" --config libs/a/jest.config.ts', 'targeted'],
    ['npx vitest run -t "rounds totals"', 'targeted'],
    ['npx jest --findRelatedTests src/a.ts src/b.ts', 'targeted'],
    ['npx jest --config libs/a/jest.config.ts --rootDir libs/a', 'module'],
    ['npx nx run a:test', 'module'],
    ['npx jest', 'suite'],
    ['npx nx run-many -t test', 'suite'],
    ['npx nx affected -t test', 'module'], // plan 097 S5 review 10: the projects a change affects
    ['npx nx e2e web-e2e', 'e2e'],
    ['npx nx run web-e2e:e2e', 'e2e'],
    ['npx nx affected -t e2e', 'e2e'],
    ['npx nx run-many --targets=e2e', 'e2e'],
    ['node tools/run-state/verify.mjs suite --base-tree /t/base', 'suite'],
    ['node "$EOS_CORE/tools/run-state/verify.mjs" suite', 'suite'],
    ['boundsuite --all', 'suite'],
    ['node tools/run-state/verify.mjs checks --mode change', 'batch'],
    ['node node_modules/typescript/bin/tsc -p libs/a/tsconfig.lib.json --noEmit', 'typecheck'],
    ['npx eslint --quiet src/a.ts', 'lint'],
    ['npx nx run a:lint', 'lint'],
  ];
  for (const [cmd, kind] of rows) assert.equal(testKind(cmd, SIG), kind, cmd);
  assert.deepEqual([...new Set(rows.map((r) => r[1]))].sort(), [...TEST_KINDS].sort(), 'every kind is covered by a row');
});
test('testKind: reading, listing and a suite record are not test runs', T, () => {
  for (const cmd of ['grep -n jest package.json', 'cat jest.config.ts', 'git log --oneline -- a.test.ts', 'npx playwright test --list', 'echo npx jest', 'node verify.mjs suite record --sha abc', 'npx nx run a:build', 'ls']) assert.equal(testKind(cmd, SIG), null, cmd);
});
test('testExecution: a command with its output redirected to a file still classifies', T, () => {
  assert.deepEqual(testExecution('npx jest --config libs/a/jest.config.ts --rootDir libs/a > "$TMP/out.txt" 2>&1', SIG), { kind: 'module', rep: 1 });
  assert.equal(testExecution('node tools/run-state/verify.mjs suite --base-tree b &> out.txt', SIG).kind, 'suite');
  assert.equal(testExecution('cd C:/w/tree && npx tsc --noEmit -p tsconfig.json > out.txt 2>&1', SIG).kind, 'typecheck');
  assert.equal(testExecution('npx jest src/a.test.ts 2>&1 | tail -20', SIG).kind, 'targeted');
});
test('testExecution: the costliest test statement of a call; a heredoc or a node -e body is data; --repeat-each is read for e2e only', T, () => {
  // Plan 097 S5 review 10: one execution per call, of its costliest kind, so a typecheck before an e2e does not hide it.
  assert.equal(testExecution('npx eslint a.ts && npx jest a.test.ts', SIG).kind, 'targeted');
  assert.deepEqual(testExecution('npx tsc --noEmit && npx playwright test a.spec.ts --repeat-each 5', SIG), { kind: 'e2e', rep: 5 });
  assert.equal(testExecution("cat > note.md <<'EOF'\nnpx playwright test a.spec.ts\nEOF\necho done", SIG), null, 'a heredoc body');
  assert.equal(testExecution('node -e "console.log(`npx jest`)"', SIG), null, 'a node -e body');
  assert.deepEqual(testExecution('npx playwright test a.spec.ts --repeat-each=5 > o.txt', SIG), { kind: 'e2e', rep: 5 });
  assert.deepEqual(testExecution('npx playwright test a.spec.ts', SIG), { kind: 'e2e', rep: 1 });
  assert.deepEqual(testExecution('npx jest a.test.ts --repeat-each 4', SIG), { kind: 'targeted', rep: 1 });
});

// 2. a session's executions and a run's counts
test('analyseSession and testCounts: calls and minutes by kind, main and subagents, and the repeat multiplier', T, () => {
  const a = analyse([
    { m: 0, cmd: 'npx playwright test a.spec.ts > o.txt', dur: 60 },
    { m: 2, cmd: 'npx playwright test a.spec.ts --repeat-each 5 > o.txt', dur: 120 },
    { m: 5, cmd: 'npx playwright test b.spec.ts --repeat-each 3', dur: 30, agent: true },
    { m: 6, cmd: 'npx jest libs/a/src/x.test.ts', dur: 30 },
    { m: 7, cmd: 'node tools/run-state/verify.mjs suite', dur: 300 },
    { m: 13, cmd: 'npx tsc --noEmit', dur: 60 },
    { m: 15, cmd: 'grep -n jest package.json', dur: 1 },
  ]);
  assert.deepEqual(a.tests.map((x) => x.kind), ['e2e', 'e2e', 'e2e', 'targeted', 'suite', 'typecheck']);
  const c = testCounts([{ a, weigh: () => 1 }]);
  assert.deepEqual(c.tests_by_kind.e2e, { calls: 3, minutes: 3.5 });
  assert.deepEqual(c.tests_by_kind.targeted, { calls: 1, minutes: 0.5 });
  assert.deepEqual(c.tests_by_kind.suite, { calls: 1, minutes: 5 });
  assert.deepEqual(c.tests_by_kind.typecheck, { calls: 1, minutes: 1 });
  assert.deepEqual(c.tests_by_kind.module, { calls: 0, minutes: 0 });
  assert.deepEqual(c.tests_by_kind.total, { calls: 6, minutes: 10 });
  assert.deepEqual(c.tests_repeat, { e2e_calls: 3, e2e_executions: 9, repeat_calls: 2, repeat_executions: 8, repeat_minutes: 2.5, repeat_each: [3, 5] });
});
test('testCounts: a call outside the run window is not counted, a shared session is apportioned', T, () => {
  const a = analyse([{ m: 0, cmd: 'npx jest a.test.ts', dur: 60 }, { m: 30, cmd: 'npx jest a.test.ts', dur: 60 }]);
  const half = testCounts([{ a, weigh: (t) => (t < Date.parse(at(10)) ? 0.5 : 0) }]);
  assert.deepEqual(half.tests_by_kind.targeted, { calls: 0.5, minutes: 0.5 });
  assert.equal(testCounts([{ a: { tests: undefined }, weigh: () => 1 }]).tests_by_kind.total.calls, 0, 'a session with no tests field');
});

// 3. escape candidates
const run = (root, rel, files) => { const d = path.join(root, rel); for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), text); } return d; };
test('defectSignals: a FAIL verdict and a finding caused by the change; not a pass, a pre-existing finding or a fixed FAIL', T, () => {
  const root = tmp();
  try {
    const fail = run(root, 'fail', { 'sheets/final.md': 'Can the ticket move on: no. Verdict (`checks.mjs verdict`): FAIL, provisional. Run: x.\n', 'evidence/F1.md': 'Row: AC-2. Severity: Medium. Cause class: caused by this change (a.ts:1).\n', 'evidence/F2.md': 'Cause class: pre-existing, probable.\n' });
    assert.deepEqual(defectSignals(fail), [{ signal: 'verdict_fail', file: 'sheets/final.md' }, { signal: 'introduced_finding', file: 'evidence/F1.md' }]);
    const old = run(root, 'old', { 'sheets/final.md': 'Run: x. Verdict: FAIL. (confirmed)\n' });
    assert.equal(defectSignals(old)[0].signal, 'verdict_fail', 'the older sheet spelling');
    const pass = run(root, 'pass', { 'sheets/final.md': 'Verdict: PASS WITH NOTES (FAIL before the fix).\n', 'evidence/F1.md': 'Cause class: already there.\n' });
    assert.deepEqual(defectSignals(pass), []);
    assert.deepEqual(defectSignals(path.join(root, 'none')), [], 'a run with no sheets');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('escapeCandidates: a later run on the same subject that names a defect; never an earlier run, another subject or a re-test; the blind spot is said', T, () => {
  const all = [
    { subject: 'T-1', rel: 'p/tickets/T-1/runs/bug-1', dir: 'bug-1', start: 1, playbook: 'bug-resolution' },
    { subject: 'T-1', rel: 'p/tickets/T-1/runs/tt-1', dir: 'tt-1', start: 2, playbook: 'ticket-tester' },
    { subject: 'T-1', rel: 'p/tickets/T-1/runs/tt-2', dir: 'tt-2', start: 3, playbook: 'ticket-tester' },
    { subject: 'T-2', rel: 'p/tickets/T-2/runs/tt-1', dir: 't2', start: 4, playbook: 'ticket-tester' },
  ];
  const signals = { 'bug-1': [{ signal: 'verdict_fail', file: 'x' }], 'tt-1': [{ signal: 'verdict_fail', file: 'sheets/final.md' }], 'tt-2': [], t2: [{ signal: 'verdict_fail', file: 'y' }] };
  const of = (d) => signals[d] ?? [];
  const bug = escapeCandidates(all[0], all, of);
  assert.equal(bug.later_runs, 2);
  assert.deepEqual(bug.candidates, [{ run: 'p/tickets/T-1/runs/tt-1', playbook: 'ticket-tester', signal: 'verdict_fail', file: 'sheets/final.md' }]);
  assert.equal(bug.note, ESCAPE_NOTE);
  assert.match(bug.note, /cross-module breakage/);
  assert.match(bug.note, /not a verdict/);
  const tester = escapeCandidates(all[1], all, of);
  assert.equal(tester.later_runs, 0, 'a later ticket-tester run is a re-test, not a later defect');
  assert.deepEqual(escapeCandidates(all[2], all, of).candidates, [], 'the last run has no later one');
});

// 4. in the output of collect()
test('collect: each run carries tests_by_kind, tests_repeat and escape_candidates; with no transcript the first two are null', T, () => {
  const root = tmp();
  try {
    const state = (playbook, started) => `playbook: "${playbook}"\nsubject: "T-1"\nrun: x\nstatus: done\nstarted: "${started}"\nupdated: "${started}"\n`;
    run(root, 'p1/tickets/T-1/runs/bug-resolution-r1', { 'state.yaml': state('bug-resolution', '2026-11-02T10:00:00Z') });
    run(root, 'p1/tickets/T-1/runs/ticket-tester-r1', { 'state.yaml': state('ticket-tester', '2026-11-04T10:00:00Z'), 'sheets/final.md': 'Verdict: FAIL.\n' });
    const out = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    const [bug, tt] = out.runs;
    assert.equal(bug.tests_by_kind, null);
    assert.equal(bug.tests_repeat, null);
    assert.deepEqual(bug.escape_candidates.candidates, [{ run: 'p1/tickets/T-1/runs/ticket-tester-r1', playbook: 'ticket-tester', signal: 'verdict_fail', file: 'sheets/final.md' }]);
    assert.equal(tt.escape_candidates.later_runs, 0);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
