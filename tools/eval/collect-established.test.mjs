// Tests of plan 098 in collect.mjs: `established_reruns` (a base test run again after its red, repeats at one HEAD of a test red
// at the base) and `runner_starts_per_batch` (specs against runner starts of each batch call). Offline, fixtures in a temp
// folder, a timeout per test. Neutral command strings only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyseSession, establishedCounts, batchCounts, readBatchRecords, ESTABLISHED_NOTE, BATCH_NOTE } from './collect.mjs';

const T = { timeout: 10000 };
const SIG = { memory: [], runner: [], suite: [], stack: [] };
const at = (min, sec = 0) => new Date(Date.UTC(2026, 11, 8, 10, min, sec)).toISOString();
const line = (o) => JSON.stringify(o);
let seq = 0;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'eos-est-'));
const BASE = 'C:/w/tree-base-2d07e012a6dd';
const HEAD = 'C:/w/tree';

/** A transcript from steps {m, s, dur (s), cmd, cwd, exit}: one tool_use line and its result line each; a non-zero exit is an error result. */
function transcript(root, id, steps) {
  const dir = path.join(root, 'tx', 'c--repo');
  fs.mkdirSync(dir, { recursive: true });
  const rows = [];
  for (const st of steps) {
    const tid = `t${++seq}`; const start = at(st.m, st.s ?? 0); const end = at(st.m, (st.s ?? 0) + (st.dur ?? 1)); const cwd = st.cwd ?? HEAD;
    rows.push(line({ type: 'assistant', timestamp: start, cwd, message: { id: `m${seq}`, model: 'm-1', content: [{ type: 'tool_use', id: tid, name: 'Bash', input: { command: st.cmd } }] } }));
    rows.push(line({ type: 'user', timestamp: end, cwd, message: { content: [{ type: 'tool_result', tool_use_id: tid, is_error: !!st.exit, content: st.exit ? `Exit code ${st.exit}\nfailed` : 'ok' }] } }));
  }
  const main = path.join(dir, `${id}.jsonl`);
  fs.writeFileSync(main, rows.join('\n') + '\n');
  return main;
}
const analyse = (steps) => { const root = tmp(); try { return analyseSession(transcript(root, 's-1', steps), SIG); } finally { fs.rmSync(root, { recursive: true, force: true }); } };
const counts = (steps, seeds = []) => establishedCounts([{ a: analyse(steps), weigh: () => 1 }], seeds);

const PW = 'npx playwright test e2e/a.spec.ts';

test('established_reruns: a test run again at the base after its red, with nothing changed there', T, () => {
  const c = counts([
    { m: 0, cmd: `${PW} > o.txt`, cwd: BASE, exit: 1, dur: 60 },
    { m: 2, cmd: `${PW} > o2.txt`, cwd: BASE, exit: 1, dur: 60 }, // same command, output path aside: a rerun
    { m: 4, cmd: 'npx playwright test e2e/a.spec.ts --reporter=line', cwd: BASE, exit: 1, dur: 30 }, // same file, other command: a rerun
    { m: 6, cmd: 'npx playwright test e2e/b.spec.ts', cwd: BASE, exit: 1, dur: 30 }, // another test: its own first red
  ]);
  assert.deepEqual(c.base_rerun, { calls: 2, executions: 2, minutes: 1.5 });
  assert.deepEqual(c.head_repeat, { calls: 0, executions: 0, minutes: 0 });
  assert.equal(c.executions, 2);
  assert.equal(c.note, ESTABLISHED_NOTE);
});
test('established_reruns: not a rerun after an edit in the base tree, in another tree, or for a first run', T, () => {
  const c = counts([
    { m: 0, cmd: PW, cwd: BASE, exit: 1 },
    { m: 1, cmd: `echo fix > ${BASE}/e2e/a.spec.ts` }, // the base tree changed: a new state
    { m: 2, cmd: PW, cwd: BASE, exit: 1 },
    { m: 3, cmd: PW, cwd: 'C:/w/other-base-2d07e012a6dd', exit: 1 }, // another base tree: its own first red
  ]);
  assert.equal(c.executions, 0);
  assert.equal(counts([{ m: 0, cmd: PW, cwd: BASE, exit: 1 }]).calls, 0);
  assert.equal(counts([{ m: 0, cmd: PW, cwd: BASE, exit: 0 }, { m: 1, cmd: PW, cwd: BASE, exit: 0 }]).calls, 0, 'a green base run is not a red on record');
});
test('established_reruns: repeats at one HEAD of a test red at the base and never green there', T, () => {
  const c = counts([
    { m: 0, cmd: PW, cwd: BASE, exit: 1 },
    { m: 2, cmd: `${PW} --repeat-each 3`, exit: 0, dur: 90 }, // first green at HEAD: the two executions beyond the first are repeats
    { m: 5, cmd: PW, exit: 0, dur: 30 }, // the same state again: a repeat
  ]);
  assert.deepEqual(c.head_repeat, { calls: 2, executions: 3, minutes: 1.5 });
  assert.deepEqual(c.base_rerun, { calls: 0, executions: 0, minutes: 0 });
  assert.equal(c.executions, 3);
  // a test that was green at the base too, or never red there, is not deterministic: its repeats are not counted
  assert.equal(counts([{ m: 0, cmd: PW, cwd: BASE, exit: 1 }, { m: 1, cmd: PW, cwd: BASE, exit: 0 }, { m: 2, cmd: `${PW} --repeat-each 3`, exit: 0 }, { m: 3, cmd: PW, exit: 0 }]).head_repeat.executions, 0, 'intermittent at the base');
  assert.equal(counts([{ m: 0, cmd: `${PW} --repeat-each 3`, exit: 0 }, { m: 3, cmd: PW, exit: 0 }]).executions, 0, 'no base red on record');
  // a change at HEAD between the runs is a new state
  assert.equal(counts([{ m: 0, cmd: PW, cwd: BASE, exit: 1 }, { m: 2, cmd: PW, exit: 0 }, { m: 3, cmd: `echo fix > ${HEAD}/src/a.ts` }, { m: 4, cmd: PW, exit: 0 }]).executions, 0);
});
test('established_reruns: a call outside the run window is not counted, a shared session is apportioned', T, () => {
  const a = analyse([{ m: 0, cmd: PW, cwd: BASE, exit: 1 }, { m: 2, cmd: PW, cwd: BASE, exit: 1 }, { m: 40, cmd: PW, cwd: BASE, exit: 1 }]);
  assert.equal(a.execs.length, 3);
  assert.equal(establishedCounts([{ a, weigh: () => 1 }]).base_rerun.calls, 2);
  assert.equal(establishedCounts([{ a, weigh: (t) => (t < Date.parse(at(10)) ? 0.5 : 0) }]).base_rerun.calls, 0.5);
  assert.equal(establishedCounts([{ a: { execs: undefined }, weigh: () => 1 }]).executions, 0, 'a session with no field');
});

// --- runner starts per batch -------------------------------------------------------------------------------------------
const CHECKS = 'node "$EOS_CORE/tools/run-state/verify.mjs" checks "$R" --repo fe --mode change';
const rec = (id, ts, specs, extra = {}) => ({ id, repo: 'fe', kind: 'batch', ts, specs: Object.fromEntries(specs.map(([p, via]) => [p, { status: 'pass', via }])), ...extra });
test('batchCounts: specs and starts of each batch call, the record joined by time, and null with a reason where the starts are not recorded', T, () => {
  const a = analyse([
    { m: 0, cmd: `${CHECKS} --e2e "$T/e2e.txt" --specs "$T/s.txt" --spec-runs 2 > out.txt 2>&1`, dur: 60 },
    { m: 5, cmd: `nohup ${CHECKS} --final --e2e "$T/e2e.txt" > l.txt 2>&1 &`, dur: 1 }, // returns at once, the record comes later
    { m: 30, cmd: `${CHECKS} --only-failed > out.txt`, dur: 2 }, // wrote no record
    { m: 31, cmd: `${CHECKS} --mode change` }, // not a batch call: no list, not final
  ]);
  assert.deepEqual(a.batches.map((b) => [b.mode, b.spec_runs, b.repo]), [['batch', 2, 'fe'], ['final', 1, 'fe'], ['only-failed', 1, 'fe']]);
  const r = batchCounts([{ a, weigh: () => 1 }], [
    rec('fe-batch-1', at(0, 30), [['e2e/a.spec.ts', 'e2e'], ['kit/b.spec.ts', 'kit'], ['src/a.test.ts', 'test']]),
    rec('fe-batch-2', at(20), [['e2e/a.spec.ts', 'e2e'], ['e2e/c.spec.ts', 'e2e'], ['kit/b.spec.ts', 'kit']], { runner_starts: { e2e: 1, test: 0 } }),
  ]);
  assert.equal(r.calls, 3);
  assert.equal(r.with_record, 2);
  assert.equal(r.with_recorded_starts, 1);
  assert.deepEqual(r.specs, { e2e: 5, test: 1 });
  assert.deepEqual(r.per_spec_starts, { e2e: 7, test: 2 }, 'one start per spec run: 2 e2e specs x 2, then 3 x 1');
  assert.deepEqual(r.runner_starts, { e2e: 1, test: 0 });
  const [one, two, three] = r.batches;
  assert.equal(one.record, 'fe-batch-1');
  assert.deepEqual(one.specs, { e2e: 2, test: 1 });
  assert.deepEqual(one.per_spec_starts, { e2e: 4, test: 2 });
  assert.equal(one.runner_starts, null);
  assert.match(one.runner_starts_why, /holds no runner_starts/);
  assert.equal(two.record, 'fe-batch-2');
  assert.deepEqual(two.runner_starts, { e2e: 1, test: 0 });
  assert.equal(three.record, null);
  assert.equal(three.specs, null);
  assert.equal(three.runner_starts, null);
  assert.match(three.runner_starts_why, /no batch record matched/);
  assert.equal(r.note, BATCH_NOTE);
});
test('batchCounts: no batch call, no record, or a record with no starts', T, () => {
  const none = analyse([{ m: 0, cmd: 'npx playwright test a.spec.ts' }]);
  const empty = batchCounts([{ a: none, weigh: () => 1 }], []);
  assert.equal(empty.calls, 0);
  assert.equal(empty.runner_starts, null);
  assert.match(empty.runner_starts_why, /no batch call matched/);
  const a = analyse([{ m: 0, cmd: `${CHECKS} --specs "$T/s.txt"`, dur: 10 }]);
  const noRec = batchCounts([{ a, weigh: () => 1 }], []);
  assert.deepEqual([noRec.calls, noRec.with_record, noRec.runner_starts], [1, 0, null]);
  assert.equal(batchCounts([{ a: { batches: undefined }, weigh: () => 1 }], []).calls, 0, 'a session with no field');
  assert.equal(batchCounts([{ a, weigh: () => 0 }], [rec('fe-batch-1', at(0, 5), [['a.test.ts', 'test']])]).calls, 0, 'outside the run window');
});
test('readBatchRecords: the run\'s proof-batches lines; a missing file or a broken line gives none', T, () => {
  const root = tmp();
  try {
    assert.deepEqual(readBatchRecords(root), []);
    fs.mkdirSync(path.join(root, 'evidence'));
    fs.writeFileSync(path.join(root, 'evidence', 'proof-batches.jsonl'), `${line(rec('fe-batch-1', at(0), []))}\nnot json\n\n${line({ id: 'x' })}\n`);
    assert.deepEqual(readBatchRecords(root).map((r) => r.id), ['fe-batch-1', 'x']);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('collect: each run carries established_reruns and runner_starts_per_batch, null with no transcript', T, async () => {
  const { collect } = await import('./collect.mjs');
  const root = tmp();
  try {
    const d = path.join(root, 'p1', 'tickets', 'T-1', 'runs', 'bug-resolution-r1');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'state.yaml'), 'playbook: "bug-resolution"\nsubject: "T-1"\nrun: x\nstatus: done\nstarted: "2026-11-02T10:00:00Z"\nupdated: "2026-11-02T10:00:00Z"\n');
    const out = collect({ projects: root, project: 'p1', since: '2026-11-01', until: '2026-11-10', transcripts: path.join(root, 'none') });
    assert.equal(out.runs[0].established_reruns, null);
    assert.equal(out.runs[0].runner_starts_per_batch, null);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('established_reruns: a base red on record in G1 makes the later repeats of that test at one HEAD established', T, () => {
  const seeds = [{ ts: Date.parse(at(1)), name: 'a.spec.ts' }];
  const steps = [
    { m: 0, cmd: `${PW} --repeat-each 3`, exit: 0 }, // before G1 was on record: a reproduction attempt, not a repeat
    { m: 2, cmd: PW, exit: 0 }, // the first green after the red on record
    { m: 3, cmd: PW, exit: 0 }, // the same state again: a repeat
    { m: 4, cmd: 'npx playwright test e2e/b.spec.ts', exit: 0 },
    { m: 5, cmd: 'npx playwright test e2e/b.spec.ts', exit: 0 }, // no base red on record for b
  ];
  const c = counts(steps, seeds);
  assert.deepEqual([c.head_repeat.calls, c.head_repeat.executions], [1, 1]);
  assert.equal(counts(steps).executions, 0, 'with no seed nothing is on record');
});
test('g1Seeds: the test file of G1 when every run was red; nothing for a partial red, a missing G1 or no test line', T, async () => {
  const { g1Seeds } = await import('./collect.mjs');
  const root = tmp();
  try {
    const g1 = (body) => { fs.mkdirSync(path.join(root, 'evidence'), { recursive: true }); fs.writeFileSync(path.join(root, 'evidence', 'G1.md'), body); return g1Seeds(root); };
    assert.deepEqual(g1Seeds(root), [], 'no G1');
    const s = g1('# G1\n- Test: evidence/repro/Some-Flow.spec.ts; in the tree at e2e/x.spec.ts\n- Result: 2/2 runs red\n');
    assert.equal(s.length, 1);
    assert.equal(s[0].name, 'some-flow.spec.ts');
    assert.ok(s[0].ts > 0);
    assert.deepEqual(g1('- Test: evidence/repro/a.test.tsx\n- Result: 1/3 runs red\n'), [], 'intermittent');
    assert.deepEqual(g1('- Method: e2e\n- Result: 1/1 red\n'), [], 'no test line');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('batchCounts: a kit start is an e2e start; a reused spec is counted apart and not in specs or per_spec_starts', T, () => {
  const a = analyse([{ m: 0, cmd: `${CHECKS} --final --e2e "$T/e2e.txt" --spec-runs 2`, dur: 30 }]);
  const r = batchCounts([{ a, weigh: () => 1 }], [{
    ...rec('fe-batch-1', at(0, 20), [['e2e/a.spec.ts', 'e2e'], ['kit/b.spec.ts', 'kit'], ['e2e/c.spec.ts', 'e2e'], ['src/a.test.ts', 'test']]),
    runner_starts: { e2e: 1, test: 1, kit: 1 },
    reused: [{ spec: 'e2e/c.spec.ts', from: 'fe-batch-0' }],
  }]);
  assert.deepEqual(r.runner_starts, { e2e: 2, test: 1 }, 'the kit start joins the e2e starts');
  assert.deepEqual(r.specs, { e2e: 2, test: 1 }, 'the reused spec did not run');
  assert.deepEqual(r.reused, { e2e: 1, test: 0 });
  assert.deepEqual(r.per_spec_starts, { e2e: 4, test: 2 }, '2 specs x 2 runs, 1 test x 2 runs; the reused one makes none');
  assert.deepEqual(r.batches[0].reused, { e2e: 1, test: 0 });
  // a spec marked reused in its own row counts the same
  const b = batchCounts([{ a, weigh: () => 1 }], [{ ...rec('fe-batch-1', at(0, 20), [['e2e/a.spec.ts', 'e2e']]), specs: { 'e2e/a.spec.ts': { status: 'pass', via: 'e2e', reused: 'fe-batch-0' } } }]);
  assert.deepEqual([b.specs.e2e, b.reused.e2e, b.per_spec_starts.e2e], [0, 1, 0]);
  assert.match(ESTABLISHED_NOTE, /batch records or evidence\/final\.md/);
});
