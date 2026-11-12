// Offline tests for tools/run-state/audit.mjs (plan 005 slice 3): one read-only audit over every run folder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { auditRuns } from './audit.mjs';

const T = { timeout: 20000 };
const SCRIPT = path.join(import.meta.dirname, 'audit.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function root() { const r = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-audit-')); made.push(r); return r; }

const STATE = (o = {}) => {
  const s = { playbook: 'bug-resolution', subject: 'x-1', run: 'r1', previous: '~', status: 'done', next: 'END', started: '2026-11-06T10:00:00Z', elapsed_min: 50, stop_at_min: 90, route: 'M', repos: '{}', handoff: '{}', ...o };
  return Object.entries(s).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n';
};
const L = (kind, rest) => ({ ts: '2026-11-06T10:00:00Z', kind, ...rest });

/** A run folder under <root>/<project>/tickets/<subject>/runs/<name> (root is <Vault>/projects); subject null puts it directly
 * under the project (an evaluation's own folder under fixture/, a misplaced run elsewhere), inRuns false directly in
 * the subject folder; state or ledger null leaves that file out. */
function makeRun(r, name, { project = 'p', subject = project === 'fixture' ? null : 'x-1', inRuns = true, state = STATE(), ledger = [L('step', { step: 'S0', result: 'ok' })] } = {}) {
  const run = subject === null ? path.join(r, project, 'tickets', name) : path.join(r, project, 'tickets', subject, ...(inRuns ? ['runs'] : []), name);
  fs.mkdirSync(run, { recursive: true });
  if (state !== null) fs.writeFileSync(path.join(run, 'state.yaml'), state);
  if (ledger !== null) fs.writeFileSync(path.join(run, 'ledger.jsonl'), ledger.map((e) => JSON.stringify(e)).join('\n') + '\n');
  return run;
}
const byRun = (res, rel) => res.runs.find((x) => x.run === rel);

test('a closed run that follows the contract has no problem', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1');
  const res = auditRuns(r);
  assert.equal(res.runs.length, 1);
  const run = byRun(res, 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.equal(run.contract, true);
  assert.deepEqual(run.problems, []);
  assert.equal(res.problems, 0);
});

test('a folder outside the contract is flagged: bad name, no state.yaml, no ledger', T, () => {
  const r = root();
  // The shape of the one real folder outside the contract: no playbook or r<N> in the name, state.md, no ledger.
  const old = path.join(r, 'a', 'tickets', '2026-11-06-abc-5856');
  fs.mkdirSync(path.join(old, 'evidence'), { recursive: true });
  fs.writeFileSync(path.join(old, 'state.md'), '# state\n');
  makeRun(r, 'bug-resolution', {}); // no -r<N>
  makeRun(r, 'feature-development-r1', {}); // name does not carry the state's playbook
  const res = auditRuns(r);
  const o = byRun(res, 'a/tickets/2026-11-06-abc-5856');
  assert.equal(o.contract, false);
  assert.ok(o.problems.some((p) => /outside the contract/.test(p) && /state\.yaml/.test(p) && /ledger\.jsonl/.test(p)), o.problems.join(' | '));
  assert.equal(byRun(res, 'p/tickets/x-1/runs/bug-resolution').contract, false);
  assert.equal(byRun(res, 'p/tickets/x-1/runs/feature-development-r1').contract, false);
  assert.equal(res.problems, 3);
});

test('a run that fails ledger validate carries the validate errors', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { state: STATE({ route: undefined }) });
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.ok(run.problems.some((p) => /validate: .*missing key route/.test(p)), run.problems.join(' | '));
});

test('an open run is listed, not counted as a problem', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { state: STATE({ status: 'waiting-human', next: 'G1.1' }) });
  const res = auditRuns(r);
  const run = byRun(res, 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.equal(run.open, true);
  assert.equal(run.status, 'waiting-human');
  assert.deepEqual(run.problems, []);
  assert.equal(res.problems, 0);
});

test('a gate whose last result is fail is listed as a note; a fail followed by a pass is not', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { ledger: [
    L('gate', { id: 'G1', result: 'fail', evidence: 'E-G1' }),
    L('gate', { id: 'G1', result: 'pass', evidence: 'E-G1' }),
    L('gate', { id: 'G2', result: 'pass', evidence: 'E-G2' }),
    L('gate', { id: 'G2', result: 'fail', evidence: 'E-G2' }),
  ] });
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.deepEqual(run.notes, ['gate G2 failed last']);
  assert.deepEqual(run.problems, []);
});

test('a process with no stopped line is a problem, by pid or task id', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { ledger: [
    L('process', { pid: 12, command: 'npm run dev', event: 'started' }),
    L('process', { pid: 12, command: 'npm run dev', event: 'stopped' }),
    L('process', { pid: 34, command: 'npm test', event: 'started' }),
    L('process', { task_id: 'b7', command: 'npx playwright test', event: 'started' }),
  ] });
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.deepEqual(run.problems.filter((p) => /process/.test(p)).sort(), ['process pid 34 (npm test) has no stopped line', 'process task b7 (npx playwright test) has no stopped line']);
});

test('a machine-wide service the run keeps on purpose is not an orphan (plan 050)', T, () => {
  const r = root();
  makeRun(r, 'feature-development-r1', { state: STATE({ playbook: 'feature-development' }), ledger: [
    L('process', { pid: 29, command: 'Docker Desktop.exe', event: 'started' }),
    L('process', { pid: 29, command: 'Docker Desktop.exe', event: 'kept', reason: 'machine-wide service the playbook may not stop' }),
  ] });
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/feature-development-r1');
  assert.deepEqual(run.problems, []);
});

test('a large text file in a run is a note, never a problem (RUN-ART-15)', T, () => {
  const r = root();
  const dir = makeRun(r, 'bug-resolution-r1');
  fs.mkdirSync(path.join(dir, 'evidence'));
  fs.writeFileSync(path.join(dir, 'evidence', 'raw.txt'), 'x'.repeat(70 * 1024));
  fs.writeFileSync(path.join(dir, 'evidence', 'shot.png'), Buffer.alloc(200 * 1024));
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.deepEqual(run.problems, []);
  assert.deepEqual(run.notes.filter((n) => /KB/.test(n)), ['evidence/raw.txt is 70 KB of text: keep the summary, raw output stays in <tmp> (RUN-ART-15)']);
});

test('a large raw JSON or HTML report is a note too; a large core file is not (plan 050 review)', T, () => {
  const r = root();
  const dir = makeRun(r, 'bug-resolution-r1');
  fs.mkdirSync(path.join(dir, 'evidence'));
  fs.writeFileSync(path.join(dir, 'evidence', 'pw.json'), 'x'.repeat(70 * 1024));
  fs.writeFileSync(path.join(dir, 'evidence', 'pw.html'), 'x'.repeat(70 * 1024));
  fs.writeFileSync(path.join(dir, 'report.md'), 'x'.repeat(70 * 1024));
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.deepEqual(run.notes.filter((n) => /KB/.test(n)).sort(), ['evidence/pw.html', 'evidence/pw.json'].map((f) => `${f} is 70 KB of text: keep the summary, raw output stays in <tmp> (RUN-ART-15)`));
});

test('side effects are listed with action, target and host id, not counted as problems', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { ledger: [
    L('side_effect', { action: 'commit', target: 'web@fix/x-1#F1', host_id: 'abc1234' }),
    L('side_effect', { action: 'push', target: 'web@fix/x-1@abc1234', host_id: 'abc1234' }),
  ] });
  const res = auditRuns(r);
  const run = byRun(res, 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.deepEqual(run.side_effects, [
    { action: 'commit', target: 'web@fix/x-1#F1', host_id: 'abc1234' },
    { action: 'push', target: 'web@fix/x-1@abc1234', host_id: 'abc1234' },
  ]);
  assert.equal(res.problems, 0);
});

test('the run folder name must be exactly <playbook>-<run> from state.yaml', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r2'); // state run is r1
  makeRun(r, '2026-11-06-bug-resolution-x-1-r1'); // the old long name
  makeRun(r, 'bug-resolution-r1', { subject: 'ABC-12', state: STATE({ subject: 'ABC-12' }) }); // a ticket key keeps its case
  const res = auditRuns(r);
  assert.equal(byRun(res, 'p/tickets/x-1/runs/bug-resolution-r2').contract, false);
  assert.equal(byRun(res, 'p/tickets/x-1/runs/2026-11-06-bug-resolution-x-1-r1').contract, false);
  assert.ok(byRun(res, 'p/tickets/x-1/runs/bug-resolution-r2').problems.some((p) => /name is not bug-resolution-r1 \(state\.yaml playbook, run\)/.test(p)));
  assert.equal(byRun(res, 'p/tickets/ABC-12/runs/bug-resolution-r1').contract, true);
});

test('one subject folder holds every run of the subject, whatever its playbook, beside its logs', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1');
  makeRun(r, 'ticket-tester-r1', { state: STATE({ playbook: 'ticket-tester', started: '2026-11-08T10:00:00Z' }) });
  fs.mkdirSync(path.join(r, 'p', 'tickets', 'x-1', 'logs'));
  fs.writeFileSync(path.join(r, 'p', 'tickets', 'x-1', 'logs', '2026-11-06-abcdef12.yaml'), 'v: 2\n');
  fs.writeFileSync(path.join(r, 'p', 'tickets', 'x-1', 'logs', 'notes.yaml'), '# notes\n');
  fs.mkdirSync(path.join(r, 'p', 'tickets', 'y-2', 'logs'), { recursive: true }); // a subject with logs and no run yet
  const res = auditRuns(r);
  assert.deepEqual(res.runs.map((x) => x.run), ['p/tickets/x-1/runs/bug-resolution-r1', 'p/tickets/x-1/runs/ticket-tester-r1']);
  assert.equal(res.problems, 0, res.runs.flatMap((x) => x.problems).join(' | '));
});

test('only a project\'s tickets/ is walked: its knowledge, metrics and archive folders are never runs (plan 011)', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1');
  for (const d of ['learnings/apollo-cache', 'extensions/bug-resolution', 'metrics/runs', 'archive/memory', 'evals/bug-resolution/case-1']) {
    fs.mkdirSync(path.join(r, 'p', d), { recursive: true });
    fs.writeFileSync(path.join(r, 'p', d, 'state.yaml'), 'x: 1\n'); // a run-like file outside tickets/ is not a run
  }
  fs.writeFileSync(path.join(r, 'p', 'project.yaml'), 'id: p\n');
  const res = auditRuns(r);
  assert.deepEqual(res.runs.map((x) => x.run), ['p/tickets/x-1/runs/bug-resolution-r1']);
  assert.equal(res.problems, 0);
});

test('the subject folder must be the subject of state.yaml', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { subject: 'z-9' });
  const run = byRun(auditRuns(r), 'p/tickets/z-9/runs/bug-resolution-r1');
  assert.equal(run.contract, false);
  assert.ok(run.problems.some((p) => /subject folder z-9 is not x-1 \(state\.yaml subject\)/.test(p)), run.problems.join(' | '));
});

test('a run outside its subject\'s runs/ folder is one problem, and its inner folders are not runs', T, () => {
  const r = root();
  const under = makeRun(r, 'bug-resolution-r1', { subject: null }); // directly under the project
  fs.mkdirSync(path.join(under, 'evidence'));
  makeRun(r, 'bug-resolution-r1', { subject: 'x-1', inRuns: false }); // directly in the subject folder
  const res = auditRuns(r);
  assert.deepEqual(res.runs.map((x) => x.run), ['p/tickets/bug-resolution-r1', 'p/tickets/x-1/bug-resolution-r1']);
  for (const run of res.runs) assert.ok(run.problems.some((p) => /outside the contract: not in its subject's runs folder \(x-1\/runs\/\)/.test(p)), run.problems.join(' | '));
  assert.equal(res.problems, 2);
});

test('a null playbook, subject or run in state.yaml cannot vouch for the folder name', T, () => {
  const r = root();
  makeRun(r, 'whatever-r1', { state: STATE({ subject: '~' }) });
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/whatever-r1');
  assert.equal(run.contract, false);
  assert.ok(run.problems.some((p) => /state\.yaml has no subject/.test(p)), run.problems.join(' | '));
});

test('an evaluation run under projects/fixture/tickets/ may have any folder name and place (contract §4 evaluation override)', T, () => {
  const r = root();
  makeRun(r, 'eval-bug-loans-arm-with', { project: 'fixture' });
  makeRun(r, 'anything', { project: 'fixture', subject: 'x-1' });
  const res = auditRuns(r);
  assert.deepEqual(res.runs.map((x) => x.run), ['fixture/tickets/eval-bug-loans-arm-with', 'fixture/tickets/x-1/runs/anything']);
  assert.ok(res.runs.every((x) => x.contract), res.runs.flatMap((x) => x.problems).join(' | '));
  const run = res.runs[0];
  assert.deepEqual(run.problems, []);
});

test('an evaluation subject that holds only logs is not a run (review M1)', T, () => {
  const r = root();
  fs.mkdirSync(path.join(r, 'fixture', 'tickets', 'EVAL-1', 'logs'), { recursive: true });
  fs.writeFileSync(path.join(r, 'fixture', 'tickets', 'EVAL-1', 'logs', '2026-11-07-abcdef12.yaml'), 'v: 2\n');
  const res = auditRuns(r);
  assert.deepEqual(res.runs, []);
  assert.equal(res.problems, 0);
});

test('a stop matches its start by pid or by task id, whichever both lines carry', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { ledger: [
    L('process', { pid: 12, task_id: 'b7', command: 'npm run dev', event: 'started' }),
    L('process', { task_id: 'b7', command: 'npm run dev', event: 'stopped' }),
    L('process', { task_id: 'c8', command: 'npm test', event: 'started' }),
    L('process', { pid: 56, task_id: 'c8', command: 'npm test', event: 'stopped' }),
  ] });
  assert.deepEqual(byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1').problems, []);
});

test('an open run lists its running processes and failed gates without counting them; a closed run counts the process', T, () => {
  const r = root();
  const ledger = [L('process', { pid: 5, command: 'npm test', event: 'started' }), L('gate', { id: 'G1', result: 'fail', evidence: 'E-G1' })];
  makeRun(r, 'bug-resolution-r1', { state: STATE({ status: 'active', next: 'S3' }), ledger });
  makeRun(r, 'bug-resolution-r1', { subject: 'y-1', state: STATE({ subject: 'y-1' }), ledger });
  const res = auditRuns(r);
  const open = byRun(res, 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.deepEqual(open.problems, []);
  assert.deepEqual(open.notes.sort(), ['gate G1 failed last', 'process pid 5 (npm test) has no stopped line']);
  const closed = byRun(res, 'p/tickets/y-1/runs/bug-resolution-r1');
  assert.deepEqual(closed.problems, ['process pid 5 (npm test) has no stopped line']);
  assert.deepEqual(closed.notes, ['gate G1 failed last']);
  assert.equal(res.problems, 1);
});

test('state.yaml without a ledger is still validated, and an unknown status is not open', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { state: STATE({ status: 'finished', route: undefined }), ledger: null });
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.ok(run.problems.some((p) => /validate: .*missing key route/.test(p)), run.problems.join(' | '));
  assert.equal(run.open, false);
});

test('stray files and malformed ledger lines do not stop the audit; an unreadable run is a problem naming its path', T, () => {
  const r = root();
  fs.mkdirSync(path.join(r, 'p'), { recursive: true });
  fs.writeFileSync(path.join(r, 'p', 'notes.txt'), 'x\n');
  fs.writeFileSync(path.join(r, 'README.md'), 'x\n');
  const bad = makeRun(r, 'bug-resolution-r1');
  fs.appendFileSync(path.join(bad, 'ledger.jsonl'), '{not json\n');
  const broken = makeRun(r, 'bug-resolution-r1', { subject: 'y-1', state: STATE({ subject: 'y-1' }), ledger: null });
  fs.mkdirSync(path.join(broken, 'ledger.jsonl')); // a folder where the ledger file belongs
  const res = auditRuns(r);
  assert.equal(res.runs.length, 2);
  assert.ok(byRun(res, 'p/tickets/x-1/runs/bug-resolution-r1').problems.some((p) => /^validate: /.test(p)));
  const b = byRun(res, 'p/tickets/y-1/runs/bug-resolution-r1');
  assert.ok(b.problems.some((p) => /unreadable/.test(p) && p.includes('ledger.jsonl')), b.problems.join(' | '));
});

test('a local artifact absent on this machine is a note, not a problem', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { ledger: [L('artifact', { path: 'evidence/shot.png', sha256: createHash('sha256').update('png').digest('hex'), local: true })] });
  const run = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.deepEqual(run.problems, []);
  assert.deepEqual(run.notes, ['artifact evidence/shot.png is local and not on this machine']);
});

test('an artifact whose file was deleted or changed after its ledger line is a problem (through validate)', T, () => {
  const r = root();
  const hash = createHash('sha256').update('png').digest('hex');
  const run = makeRun(r, 'bug-resolution-r1', { ledger: [L('artifact', { path: 'evidence/shot.png', sha256: hash })] });
  fs.mkdirSync(path.join(run, 'evidence'));
  fs.writeFileSync(path.join(run, 'evidence', 'shot.png'), 'png');
  assert.deepEqual(byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1').problems, []);
  fs.writeFileSync(path.join(run, 'evidence', 'shot.png'), 'other');
  const run2 = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.ok(run2.problems.some((p) => /^validate: .*artifact evidence\/shot\.png: sha256 differs/.test(p)), run2.problems.join(' | '));
  fs.rmSync(path.join(run, 'evidence', 'shot.png'));
  const run3 = byRun(auditRuns(r), 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.ok(run3.problems.some((p) => /^validate: .*artifact evidence\/shot\.png: does not exist/.test(p)), run3.problems.join(' | '));
});

test('CLI: exit 0 when clean, 1 with a problem, 2 on a usage error; --json prints the result', T, () => {
  const clean = root();
  makeRun(clean, 'bug-resolution-r1');
  const ok = spawnSync(process.execPath, [SCRIPT, '--projects', clean], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /1 run\(s\)/);

  const bad = root();
  makeRun(bad, 'bug-resolution-r1', { ledger: [L('process', { pid: 9, command: 'npm test', event: 'started' })] });
  const one = spawnSync(process.execPath, [SCRIPT, '--projects', bad, '--json'], { encoding: 'utf8' });
  assert.equal(one.status, 1, one.stderr);
  assert.equal(JSON.parse(one.stdout).problems, 1);

  assert.equal(spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT, '--projects', path.join(clean, 'missing')], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT, '--projects', clean, '--jsno'], { encoding: 'utf8' }).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT, '--projects', clean, 'extra'], { encoding: 'utf8' }).status, 2);
});

test('CLI text names open runs, notes, problems and side effects', T, () => {
  const r = root();
  makeRun(r, 'bug-resolution-r1', { state: STATE({ status: 'active', next: 'S3' }), ledger: [
    L('gate', { id: 'G1', result: 'fail', evidence: 'E-G1' }),
    L('side_effect', { action: 'commit', target: 'web@fix/x-1#F1', host_id: 'abc1234' }),
  ] });
  makeRun(r, 'not-a-run', {});
  const out = spawnSync(process.execPath, [SCRIPT, '--projects', r], { encoding: 'utf8' });
  assert.equal(out.status, 1, out.stderr);
  assert.match(out.stdout, /2 run\(s\) · 1 problem\(s\) · 1 open/);
  assert.match(out.stdout, /p\/tickets\/x-1\/runs\/bug-resolution-r1: active \(open\) · 1 side effect\(s\): commit web@fix\/x-1#F1/);
  assert.match(out.stdout, /note: gate G1 failed last/);
  assert.match(out.stdout, /p\/tickets\/x-1\/runs\/not-a-run:.*\n {2}problem: outside the contract/);
});

// Plan 012 (RUN-ART-02): a closed layout: 2 run holds every core file; a pre-contract run is not held to it.
test('a closed layout run without a core file is a problem; an open one or a pre-contract one is not', T, () => {
  const r = root();
  const closed = makeRun(r, 'bug-resolution-r1', { state: STATE({ layout: 2 }) });
  fs.writeFileSync(path.join(closed, 'intake.md'), 'x');
  makeRun(r, 'bug-resolution-r2', { state: STATE({ run: 'r2', layout: 2, status: 'active', next: 'S3' }) });
  makeRun(r, 'bug-resolution-r3', { state: STATE({ run: 'r3' }) });
  const res = auditRuns(r);
  const c = byRun(res, 'p/tickets/x-1/runs/bug-resolution-r1');
  assert.ok(c.problems.some((p) => p === 'missing core files: report.md, final-message.md (RUN-ART-02)'), c.problems.join(' | '));
  assert.ok(!c.problems.some((p) => p.includes('a closed run holds every core file')), 'reported once, not again through validate');
  assert.deepEqual(byRun(res, 'p/tickets/x-1/runs/bug-resolution-r2').problems, []);
  assert.deepEqual(byRun(res, 'p/tickets/x-1/runs/bug-resolution-r3').problems, []);
});
