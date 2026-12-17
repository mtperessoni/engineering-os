// Tests of plan 100 slice S2 in collect.mjs: the signals that key on `verify.mjs` also read the equivalent direct command (plan 099
// deletes verify.mjs; a run then calls the project's own test, lint, typecheck and e2e commands). Offline, fixtures in a temp folder,
// a timeout per test. Neutral command strings only. The verify.mjs shapes stay covered by the older collect-*.test.mjs files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyseSession, testKind, testExecution, testCounts, batchCounts, establishedCounts, runCounters, BATCH_NOTE, ESTABLISHED_NOTE, DIRECT_NOTE } from './collect.mjs';

const T = { timeout: 10000 };
const SIG = { memory: [], runner: [], suite: [], stack: [], browser: [], tracker: [] };
const at = (min, sec = 0) => new Date(Date.UTC(2026, 11, 8, 10, min, sec)).toISOString();
const line = (o) => JSON.stringify(o);
let seq = 0;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'eos-dir-'));
const TREE = 'C:/w/tree';

/** A transcript from steps {m, s, dur (s), cmd, cwd, exit}: one tool_use line and its result line each; a non-zero exit is an error result. */
function transcript(root, id, steps) {
  const dir = path.join(root, 'tx', 'c--repo');
  fs.mkdirSync(dir, { recursive: true });
  const rows = [];
  for (const st of steps) {
    const tid = `t${++seq}`; const start = at(st.m, st.s ?? 0); const end = at(st.m, (st.s ?? 0) + (st.dur ?? 1)); const cwd = st.cwd ?? TREE;
    rows.push(line({ type: 'assistant', timestamp: start, cwd, message: { id: `m${seq}`, model: 'm-1', content: [{ type: 'tool_use', id: tid, name: 'Bash', input: { command: st.cmd } }] } }));
    rows.push(line({ type: 'user', timestamp: end, cwd, message: { content: [{ type: 'tool_result', tool_use_id: tid, is_error: !!st.exit, content: st.exit ? `Exit code ${st.exit}\nfailed` : 'ok' }] } }));
  }
  const main = path.join(dir, `${id}.jsonl`);
  fs.writeFileSync(main, rows.join('\n') + '\n');
  return main;
}
const analyse = (steps) => { const root = tmp(); try { return analyseSession(transcript(root, 's-1', steps), SIG); } finally { fs.rmSync(root, { recursive: true, force: true }); } };

// 1. the classifier: the kit's runner is e2e, a whole-repository runner is a suite, the verify.mjs shapes stay
test('testKind: the kit runner and a package script that runs it are e2e; a runner with no scope is a suite; the old shapes stay', T, () => {
  const rows = [
    ['node scripts/run.mjs specs/a.spec.ts', 'e2e'],
    ['node "$KIT/scripts/run.mjs" specs/a.spec.ts specs/b.spec.ts', 'e2e'],
    ['npm run run -- specs/a.spec.ts', 'e2e'],
    ['pnpm run run specs/a.spec.ts', 'e2e'],
    ['npx playwright test', 'e2e'],
    ['npm test', 'suite'],
    ['npm run test', 'suite'],
    ['pnpm test', 'suite'],
    ['npx jest', 'suite'],
    ['npm test -- src/a.test.ts', 'targeted'],
    ['npx jest --findRelatedTests src/a.ts', 'targeted'],
    ['npx jest --config libs/a/jest.config.ts --rootDir libs/a', 'module'],
    ['npx tsc --noEmit', 'typecheck'],
    ['npx eslint src', 'lint'],
    ['node tools/run-state/verify.mjs suite', 'suite'],
    ['node tools/run-state/verify.mjs checks --mode change', 'batch'],
  ];
  for (const [cmd, kind] of rows) assert.equal(testKind(cmd, SIG), kind, cmd);
});
test('testKind: reading the kit runner or listing its specs is not a run', T, () => {
  for (const cmd of ['cat scripts/run.mjs', 'grep -n "npm run run" README.md', 'echo npm run run', 'npx playwright test --list', 'git log -- scripts/run.mjs']) assert.equal(testKind(cmd, SIG), null, cmd);
  assert.deepEqual(testExecution('npm run run -- specs/a.spec.ts > o.txt 2>&1', SIG), { kind: 'e2e', rep: 1 });
});

// 2. direct e2e invocations: one batch each, the specs it names, one runner start
test('analyseSession: each e2e invocation is a direct batch with the specs it names, its repeat count and one runner start', T, () => {
  const a = analyse([
    { m: 0, cmd: 'npx playwright test e2e/a.spec.ts e2e/b.spec.ts --repeat-each 3 > o.txt 2>&1', dur: 60 },
    { m: 3, cmd: 'node scripts/run.mjs specs/c.spec.ts', dur: 30 },
    { m: 5, cmd: 'npm run run -- specs/c.spec.ts specs/c.spec.ts', dur: 30 }, // the same spec twice is one spec
    { m: 7, cmd: 'npx playwright test --grep "totals"', dur: 30 }, // names no file: a start, no specs
    { m: 9, cmd: 'npx playwright test e2e/a.spec.ts --list', dur: 1 }, // a listing starts no runner
    { m: 10, cmd: 'cat specs/c.spec.ts', dur: 1 },
    { m: 11, cmd: 'npx jest src/a.test.ts', dur: 5 }, // a unit run is not an e2e batch
    { m: 12, cmd: 'npx playwright test e2e/a.spec.ts && npx playwright test e2e/b.spec.ts', dur: 40 }, // two invocations: two starts
  ]);
  assert.deepEqual(a.batches, [], 'no verify.mjs batch call');
  assert.deepEqual(a.direct.map((d) => [d.specs, d.spec_runs]), [[['a.spec.ts', 'b.spec.ts'], 3], [['c.spec.ts'], 1], [['c.spec.ts'], 1], [[], 1], [['a.spec.ts'], 1], [['b.spec.ts'], 1]]);
});
test('batchCounts: direct e2e invocations are counted apart in `direct`, one start each; the verify.mjs fields are untouched; the note says what is gone', T, () => {
  const a = analyse([
    { m: 0, cmd: 'npx playwright test e2e/a.spec.ts e2e/b.spec.ts --repeat-each 3', dur: 60 },
    { m: 3, cmd: 'node scripts/run.mjs specs/c.spec.ts', dur: 30 },
    { m: 5, cmd: 'npx playwright test e2e/a.spec.ts && npx playwright test e2e/b.spec.ts', dur: 30 },
    { m: 50, cmd: 'npx playwright test e2e/z.spec.ts', dur: 30 }, // outside the run's window
  ]);
  const win = (t) => (t < Date.parse(at(20)) ? 1 : 0);
  const r = batchCounts([{ a, weigh: win }], []);
  assert.equal(r.calls, 0, 'the record-based fields count verify.mjs batch calls only');
  assert.equal(r.with_record, 0);
  assert.equal(r.runner_starts, null);
  assert.deepEqual(r.direct.calls, 4);
  assert.deepEqual(r.direct.specs, { e2e: 5, test: 0 });
  assert.deepEqual(r.direct.runner_starts, { e2e: 4, test: 0 }, 'one start per invocation');
  assert.deepEqual(r.direct.per_spec_starts, { e2e: 9, test: 0 }, 'a tool that starts once per spec and repeat: 2 x 3, then 1, 1, 1');
  assert.equal(r.direct.batches.length, 4);
  assert.deepEqual(r.direct.batches[0], { at: at(0), specs: { e2e: 2, test: 0 }, spec_runs: 3, runner_starts: { e2e: 1, test: 0 } });
  // apportioned like every counter
  assert.equal(batchCounts([{ a, weigh: (t) => win(t) / 2 }], []).direct.calls, 2);
  assert.equal(batchCounts([{ a: { direct: undefined }, weigh: () => 1 }], []).direct.calls, 0, 'a session with no field');
  assert.equal(r.note, BATCH_NOTE);
  assert.match(BATCH_NOTE, /after plan 099/);
  assert.match(BATCH_NOTE, /not available/);
  assert.equal(DIRECT_NOTE.length > 0, true);
});

// 3. suite runs and same proof keep their base recognition, so historical runs count as before (plan 100 review, finding 4)
test('suite_runs_per_head and same_proof_same_head count a mixed transcript as at base 7b8302ae', T, () => {
  const a = analyse([
    { m: 0, cmd: 'npm test > o.txt 2>&1', dur: 120 },
    { m: 3, cmd: 'npm test > o2.txt 2>&1', dur: 120 },
    { m: 6, cmd: 'npx jest src/a.test.ts', dur: 10 },
    { m: 7, cmd: 'npx jest src/a.test.ts', dur: 10 },
    { m: 8, cmd: 'npx tsc --noEmit', dur: 20 },
    { m: 9, cmd: 'npx tsc --noEmit', dur: 20 },
    { m: 10, cmd: 'node "$EOS_CORE/tools/run-state/verify.mjs" checks "$RUN" --final', dur: 60 },
    { m: 12, cmd: 'node "$EOS_CORE/tools/run-state/verify.mjs" checks "$RUN" --final', dur: 60 },
  ]);
  // the base module gave exactly these values for this transcript (checked against git show 7b8302ae:tools/eval/collect.mjs)
  assert.deepEqual(a.same.map((s) => s.class), ['check']);
  assert.equal(a.suites.length, 0);
  const c = runCounters([{ a, weigh: () => 1 }]);
  assert.equal(c.same_proof_same_head.count, 1);
  assert.equal(c.suite_runs_per_head.runs, 0);
});
test('testKind: a file command, a syntax check, a generic repo runner or a quoted mention is no e2e run; a backslash kit path is', T, () => {
  for (const cmd of ['Remove-Item scripts/run.mjs', 'node --check scripts/run.mjs', 'bash scripts/run.sh dev', 'node log.mjs append "ran npm run run -- a.spec.ts"']) assert.equal(testKind(cmd, SIG), null, cmd);
  assert.equal(testKind(String.raw`node .\scripts\run.mjs a.spec.ts`, SIG), 'e2e');
  assert.equal(testKind(String.raw`node "C:\kit\scripts\run.mjs" specs\a.spec.ts`, SIG), 'e2e');
});

// 4. what only a verify record gave is said to be gone
test('the notes of the record-based signals say they are not available for runs after plan 099', T, () => {
  assert.match(ESTABLISHED_NOTE, /after plan 099/);
  const c = testCounts([{ a: analyse([{ m: 0, cmd: 'npm test' }]), weigh: () => 1 }]);
  assert.match(c.tests_by_kind.note, /after plan 099/);
  assert.match(c.tests_by_kind.note, /batch/);
  assert.equal(c.tests_by_kind.suite.calls, 1);
  assert.equal(establishedCounts([{ a: { execs: [] }, weigh: () => 1 }]).note, ESTABLISHED_NOTE);
});
