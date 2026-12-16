// Offline tests for tools/run-state/ledger.mjs (run contract §4): append, has, validate, and the real state.yaml template.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { KINDS, checkEntry, entryWarnings, append, has, validateRun, activeMinutes, withBatchFiles } from './ledger.mjs';

const T = { timeout: 20000 };
const SCRIPT = path.join(import.meta.dirname, 'ledger.mjs');
const TEMPLATE = path.resolve(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'state.yaml');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const runDir = (name = '2026-11-06-bug-resolution-x-1-r1') => {
  const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-ledger-')), name);
  made.push(path.dirname(d));
  fs.mkdirSync(d);
  return d;
};
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const lines = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

const STATE = `playbook: bug-resolution
subject: x-1
run: r1
previous: ~
status: active
next: S0.5
route: S
started: 2026-11-06T10:00:00Z
elapsed_min: 3
stop_at_min: ~
repos:
  fe:
    base: abc123
    anchor: abc123
    worktree: "C:/w/fe-x-1"
handoff:
  resume_at: ~
  open: []
`;

test('every kind the contract names is defined with its fields', T, () => {
  assert.deepEqual(Object.keys(KINDS).sort(), ['answer', 'artifact', 'baseline', 'evidence', 'gate', 'learning', 'process', 'review', 'side_effect', 'step'].sort());
  assert.deepEqual(KINDS.artifact.required, ['path', 'sha256']);
  assert.deepEqual(KINDS.side_effect.required, ['action', 'target', 'host_id']);
  assert.deepEqual(KINDS.answer.required, ['sheet', 'verbatim']); // plan 069: one line per owner turn, item or items
  assert.deepEqual(KINDS.answer.anyOf, ['item', 'items']);
  assert.deepEqual(KINDS.gate.required, ['id', 'result', 'evidence']);
});

test('checkEntry names missing fields, bad enums, a caller ts and a credential-shaped value', T, () => {
  assert.deepEqual(checkEntry('side_effect', { action: 'pr-create', target: 'fe@fix/x-1', host_id: 42 }), []);
  assert.match(checkEntry('side_effect', { action: 'push', target: 'fe@fix/x-1@abc123' }).join(), /host_id/);
  assert.match(checkEntry('gate', { id: 'G2.8', result: 'maybe', evidence: 'E-1' }).join(), /result/);
  assert.match(checkEntry('nope', {}).join(), /unknown kind/);
  assert.match(checkEntry('step', { step: 'S1', result: 'done', ts: 'x' }).join(), /ts/);
  assert.match(checkEntry('baseline', { repo: 'fe', sha: 'a', file: 'f', failing: 'x', status: 'done' }).join(), /failing/);
  assert.match(checkEntry('answer', { sheet: 'sheet', item: '1', verbatim: 'Authorization: Bearer abcdefghijklmnop' }).join(), /credential/);
});

test('append adds ts and kind, writes one line per call, and keeps earlier lines', T, () => {
  const run = runDir();
  append(run, 'answer', { sheet: 'G2.8', item: 1, verbatim: 'A, but name it "x"\nsecond line' });
  append(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@abc1234', host_id: 'abc123' });
  const got = lines(run);
  assert.equal(got.length, 2);
  assert.equal(got[0].kind, 'answer');
  assert.match(got[0].ts, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(got[0].verbatim, 'A, but name it "x"\nsecond line', 'verbatim survives quotes and newlines');
  assert.equal(got[1].host_id, 'abc123');
});

test('append stamps the harness session id, so a session links to the run it wrote (plan 010 gap G3)', T, () => {
  const run = runDir();
  append(run, 'step', { step: 'S1', result: 'done' }, { session: 'sess-abcdef12' });
  append(run, 'step', { step: 'S2', result: 'done', session: 'given-by-caller' }, { session: 'sess-abcdef12' });
  append(run, 'step', { step: 'S3', result: 'done' }, { session: '' });
  const got = lines(run);
  assert.equal(got[0].session, 'sess-abcdef12');
  assert.equal(got[1].session, 'given-by-caller', 'a session the caller gives wins');
  assert.ok(!('session' in got[2]), 'no session known: no field');
  assert.deepEqual(checkEntry('step', got[0]).filter((e) => !/\bts\b/.test(e)), [], 'the extra field passes the kind check');
});

test('append refuses an invalid entry, a missing run folder and a ledger with a partial last line', T, () => {
  const run = runDir();
  assert.throws(() => append(run, 'gate', { id: 'G1' }), /result/);
  assert.ok(!fs.existsSync(path.join(run, 'ledger.jsonl')), 'nothing written on refusal');
  assert.throws(() => append(path.join(run, 'missing'), 'step', { step: 'S1', result: 'done' }), /run folder/);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), '{"kind":"step"');
  assert.throws(() => append(run, 'step', { step: 'S1', result: 'done' }), /partial/);
});

test('has finds a side effect by action and target, and fails closed on a corrupt ledger', T, () => {
  const run = runDir();
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@abc1234' }).length, 0, 'no ledger means nothing done');
  append(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@abc1234', host_id: 'abc' });
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@abc1234' }).length, 1);
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'bff@fix/x-1@abc1234' }).length, 0);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), 'not json\n');
  assert.throws(() => has(run, 'side_effect', { action: 'push', target: 'bff@fix/x-1@abc1234' }), /ledger\.jsonl:2/);
});

test('validateRun accepts a good run and names the state key and the ledger line that fail', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'step', { step: 'S0.5', result: 'done' });
  assert.deepEqual(validateRun(run), []);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), JSON.stringify({ ts: new Date().toISOString(), kind: 'gate', id: 'G1' }) + '\n');
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('status: active', 'status: sleeping').replace('next: S0.5\n', ''));
  const errs = validateRun(run).join('\n');
  assert.match(errs, /state\.yaml: missing key next/);
  assert.match(errs, /state\.yaml: status/);
  assert.match(errs, /ledger\.jsonl:2: .*result/);
});

test('validateRun rejects a state outside the subset, a run that does not match the folder and a repo without base', T, () => {
  const run = runDir('2026-11-06-pr-review-pr-fe-7-r2');
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('handoff:\n  resume_at: ~\n  open: []\n', 'handoff:\n  - a\n'));
  assert.match(validateRun(run).join(), /state\.yaml: line \d+/);
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('    base: abc123\n', ''));
  const errs = validateRun(run).join('\n');
  assert.match(errs, /run r1 does not match the folder \(r2\)/);
  assert.match(errs, /repos\.fe: missing base/);
});

test('the shared state.yaml template parses in the subset and passes validation as a run state', T, () => {
  const run = runDir();
  fs.copyFileSync(TEMPLATE, path.join(run, 'state.yaml'));
  assert.deepEqual(validateRun(run), []);
  // Plan 070: a new-style folder takes its own name as `run` (the `new` command writes it).
  const fresh = runDir('bug-resolution-20261202-a1f3');
  fs.writeFileSync(path.join(fresh, 'state.yaml'), fs.readFileSync(TEMPLATE, 'utf8').replace(/^run:[^\n]*$/m, 'run: bug-resolution-20261202-a1f3'));
  assert.deepEqual(validateRun(fresh), []);
});

test('CLI: append, has exit codes, validate exit code with the line number', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  const json = path.join(path.dirname(run), 'entry.json');
  append(run, 'answer', { sheet: 'ship', item: '1', verbatim: '1A', option: 'A' }); // the PR rests on the owner's answer (plan 060)
  fs.writeFileSync(json, JSON.stringify({ action: 'pr-create', target: 'fe@fix/x-1', host_id: 12, answer: 'ship/1' }));
  let r = cli('append', run, 'side_effect', `@${json}`);
  assert.equal(r.status, 0, r.stderr);
  r = cli('append', run, 'step', '{"step":"S1","result":"done"}');
  assert.equal(r.status, 0, r.stderr);
  r = cli('has', run, '--kind', 'side_effect', '--action', 'pr-create', '--target', 'fe@fix/x-1');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /12/, 'prints the host id');
  assert.equal(cli('has', run, '--kind', 'side_effect', '--action', 'pr-create', '--target', 'bff@fix/x-1').status, 1);
  assert.equal(cli('append', run, 'gate', '{"id":"G1"}').status, 2);
  assert.equal(cli('validate', run).status, 0);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), '{"kind":"step"}\n');
  r = cli('validate', run);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ledger\.jsonl:4:/);
  assert.equal(cli('bogus').status, 2);
});

// Plan 003: one repository can have several commits, pushes and PRs in a run, so their target carries a key.
test('commit, push and PR targets carry a key, so a second action on the same repository is not read as done', T, () => {
  assert.match(checkEntry('side_effect', { action: 'push', target: 'fe', host_id: 'a1' }).join(), /target.*<repo>@<branch>@<sha>/);
  assert.match(checkEntry('side_effect', { action: 'commit', target: 'fe', host_id: 'a1' }).join(), /target.*<repo>@<branch>#<change>/);
  assert.match(checkEntry('side_effect', { action: 'pr-create', target: 'fe', host_id: 7 }).join(), /target.*<repo>@<branch>/);
  assert.deepEqual(checkEntry('side_effect', { action: 'reply', target: 'fe#12/889', host_id: 3 }), [], 'thread targets keep their format');
  const run = runDir();
  append(run, 'side_effect', { action: 'commit', target: 'fe@fix/x-1#F1', host_id: 'c1' });
  append(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@c1c1c1c', host_id: 'c1' });
  assert.equal(has(run, 'side_effect', { action: 'commit', target: 'fe@fix/x-1#F2' }).length, 0, 'the second fix commit is not done');
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@c2c2c2c' }).length, 0, 'a push of a new head is not done');
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe@feat/x-1-s2@c2c2c2c' }).length, 0, 'a second slice branch is not done');
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@c1c1c1c' }).length, 1, 'the same push is done');
});

// Plan 003: a finished run must be closed, or the next invocation resumes it instead of starting r<N+1>.
test('validateRun rejects a run that passed G-LEARN but is still open, and a closed run whose next is not END', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'gate', { id: 'G-LEARN', result: 'pass', evidence: 'E-G-LEARN' });
  assert.match(validateRun(run).join(), /G-LEARN passed but status is active/);
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('status: active', 'status: done'));
  assert.match(validateRun(run).join(), /status done needs next: END/);
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('status: active', 'status: partial').replace('next: S0.5', 'next: END'));
  assert.deepEqual(validateRun(run), []);
});

// Plan 002-v0.3 §3: a background task of the harness has a task id, not a PID; both are recorded and stopped.
test('process takes an integer pid or a string task_id, and refuses neither or a wrong type', T, () => {
  assert.deepEqual(checkEntry('process', { pid: 4120, command: 'npm test', event: 'started' }), []);
  assert.deepEqual(checkEntry('process', { task_id: 'bash_7', command: 'npm test', event: 'started' }), []);
  assert.deepEqual(checkEntry('process', { pid: 4120, task_id: 'bash_7', command: 'npm test', event: 'stopped' }), []);
  assert.deepEqual(checkEntry('process', { pid: 29, command: 'Docker Desktop.exe', event: 'kept', reason: 'machine-wide service' }), [], 'plan 050: a kept service');
  assert.match(checkEntry('process', { command: 'npm test', event: 'started' }).join(), /pid or task_id/);
  assert.match(checkEntry('process', { pid: '4120', command: 'npm test', event: 'started' }).join(), /pid must be a non-negative integer/);
  assert.match(checkEntry('process', { task_id: '', command: 'npm test', event: 'started' }).join(), /task_id must be a non-empty string/);
  assert.match(checkEntry('process', { task_id: 'bash_7', command: 'npm test', event: 'paused' }).join(), /event/);
  const run = runDir();
  append(run, 'process', { task_id: 'bash_7', command: 'npm test', event: 'started' });
  assert.equal(has(run, 'process', { task_id: 'bash_7', event: 'started' }).length, 1);
});

// Plan 002-v0.3 §3: the contract's evidence `kind` is accepted; the line keeps `kind: evidence` and stores it as evidence_kind.
test('evidence may carry a kind from the fixed set, stored as evidence_kind; any other value is refused', T, () => {
  const ev = { id: 'E-1', claim: 'the bug reproduces', status: 'confirmed', artifact: 'evidence/repro.txt' };
  for (const k of ['reproduction', 'check', 'read', 'capture', 'measurement', 'review']) assert.deepEqual(checkEntry('evidence', { ...ev, kind: k }), [], k);
  assert.deepEqual(checkEntry('evidence', { ...ev, evidence_kind: 'read' }), []);
  assert.deepEqual(checkEntry('evidence', ev), [], 'the kind stays optional');
  assert.match(checkEntry('evidence', { ...ev, kind: 'hunch' }).join(), /kind must be one of reproduction, check, read, capture, measurement, review/);
  assert.match(checkEntry('evidence', { ...ev, evidence_kind: 'hunch' }).join(), /evidence_kind must be one of/);
  assert.match(checkEntry('evidence', { ...ev, kind: 'read', evidence_kind: 'check' }).join(), /differ/);
  assert.match(checkEntry('step', { step: 'S1', result: 'done', kind: 'read' }).join(), /kind read differs from step/, 'other kinds keep the old rule');
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'evidence', { ...ev, kind: 'reproduction' });
  const [line] = lines(run);
  assert.equal(line.kind, 'evidence');
  assert.equal(line.evidence_kind, 'reproduction');
  assert.equal(has(run, 'evidence', { evidence_kind: 'reproduction' }).length, 1);
  fs.mkdirSync(path.join(run, 'evidence'));
  fs.writeFileSync(path.join(run, 'evidence', 'repro.txt'), 'x');
  assert.deepEqual(validateRun(run), []);
  const r = cli('append', run, 'evidence', JSON.stringify({ ...ev, id: 'E-2', kind: 'capture' }));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(lines(run)[1].evidence_kind, 'capture');
});

// Plan 002-v0.3 §3 (gate honesty): the pilot passed G-DOD citing a report.md that was never written.
test('validateRun fails a passing gate whose evidence names a run file that does not exist', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.mkdirSync(path.join(run, 'evidence'));
  fs.writeFileSync(path.join(run, 'evidence', 'E-S2.1.md'), 'x');
  fs.writeFileSync(path.join(run, 'plan.md'), 'x');
  append(run, 'gate', { id: 'G-DOD', result: 'pass', evidence: 'E-G-DOD: report.md DoD table; DOD-2 not applicable' });
  append(run, 'gate', { id: 'G2.1', result: 'pass', evidence: 'evidence/E-S2.1.md, `plan.md#slices`, plan.md:12' });
  append(run, 'evidence', { id: 'E-S2.2', claim: 'files read', status: 'confirmed', artifact: 'evidence/E-S2.1.md' });
  append(run, 'gate', { id: 'G2.2', result: 'pass', evidence: 'E-S2.2; fe:src/app/foo.ts and src/app/bar.ts read; see https://x.example/a.md; C:/w/fe/README.md' });
  append(run, 'gate', { id: 'G2.3', result: 'pass', evidence: '<run>/ship/verdict.md' });
  append(run, 'gate', { id: 'G2.4', result: 'pass', evidence: 'evidence/missing.txt' });
  append(run, 'gate', { id: 'G1.9', result: 'waiting', evidence: 'review-sheet.md' });
  append(run, 'gate', { id: 'G1.7', result: 'fail', evidence: 'evidence/never.txt', summary: 'not met' });
  const errs = validateRun(run);
  assert.equal(errs.length, 3, errs.join('\n'));
  assert.match(errs[0], /ledger\.jsonl:1: gate G-DOD passes citing report\.md, which does not exist under the run/);
  assert.match(errs[1], /ledger\.jsonl:5: gate G2\.3 .*ship\/verdict\.md/);
  assert.match(errs[2], /ledger\.jsonl:6: gate G2\.4 .*evidence\/missing\.txt/);
  fs.writeFileSync(path.join(run, 'report.md'), 'x');
  fs.mkdirSync(path.join(run, 'ship'));
  fs.writeFileSync(path.join(run, 'ship', 'verdict.md'), 'x');
  fs.writeFileSync(path.join(run, 'evidence', 'missing.txt'), 'x');
  assert.deepEqual(validateRun(run), []);
  assert.deepEqual(has(run, 'gate', { id: 'G-DOD' }).length, 1, 'has reads the ledger, not the files');
});

test('gate honesty ignores paths that leave the run and globs', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'gate', { id: 'G3', result: 'pass', evidence: '../other/report.md and evidence/*.png' });
  assert.deepEqual(validateRun(run), []);
});

// Plan 003 (fix round 3): only the newest line of a gate counts, and only known run files are cited.
test('gate honesty judges the newest line per gate id', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'report.md'), 'x');
  append(run, 'gate', { id: 'G5', result: 'pass', evidence: 'evidence/gone.txt' });
  append(run, 'gate', { id: 'G5', result: 'fail', evidence: 'evidence/gone.txt was never written', summary: 'not met' });
  append(run, 'gate', { id: 'G6', result: 'pass', evidence: 'evidence/old.txt' });
  append(run, 'gate', { id: 'G6', result: 'pass', evidence: 'report.md' });
  append(run, 'gate', { id: 'G7', result: 'fail', evidence: 'pending', summary: 'not met' });
  append(run, 'gate', { id: 'G7', result: 'pass', evidence: 'evidence/missing.txt' });
  const errs = validateRun(run);
  assert.equal(errs.length, 1, errs.join('\n'));
  assert.match(errs[0], /ledger\.jsonl:6: gate G7 .*evidence\/missing\.txt/);
});

test('gate honesty counts a bare name only when it is a known run artifact, and run folders or <run>/ by prefix', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'gate', { id: 'G8', result: 'pass', evidence: 'README.md, CHANGELOG.md and output.log read; repo/notes.md' });
  assert.deepEqual(validateRun(run), [], 'never by extension alone');
  append(run, 'gate', { id: 'G9', result: 'pass', evidence: 'diagnosis/root-cause.md, <run>/notes.txt, hypotheses.md' });
  const errs = validateRun(run).join('\n');
  assert.match(errs, /gate G9 passes citing diagnosis\/root-cause\.md/);
  assert.match(errs, /gate G9 passes citing notes\.txt/);
  assert.match(errs, /gate G9 passes citing hypotheses\.md/);
});

// Plan 003 (review finding 3): the action is compared in lower case, and a commit target splits on its last '#'.
test('side_effect targets: action in any case, a branch holding # in a commit target', T, () => {
  assert.match(checkEntry('side_effect', { action: 'Push', target: 'fe', host_id: 'a1' }).join(), /target.*<repo>@<branch>@<sha>/);
  assert.match(checkEntry('side_effect', { action: 'COMMIT', target: 'fe', host_id: 'a1' }).join(), /target.*<repo>@<branch>#<change>/);
  assert.deepEqual(checkEntry('side_effect', { action: 'commit', target: 'fe@fix/#12#F1', host_id: 'c1' }), []);
  assert.match(checkEntry('side_effect', { action: 'commit', target: 'fe@fix/#12#', host_id: 'c1' }).join(), /target/);
});

// Plan 003 (review finding 4): next: END closes a run, so it needs a closed status.
test('validateRun rejects next: END on an open run', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('next: S0.5', 'next: END'));
  assert.match(validateRun(run).join(), /next: END needs a closed status/);
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('next: S0.5', 'next: END').replace('status: active', 'status: abandoned'));
  assert.deepEqual(validateRun(run), []);
});

// Plan 002-v0.3 fix round 4 (item 6): a side_effect action is stored in lower case, and has compares it case-insensitively.
test('side_effect action is stored in lower case, and has finds it in any case', T, () => {
  const run = runDir();
  append(run, 'side_effect', { action: 'Push', target: 'fe@fix/x-1@abc1234', host_id: 'p1' });
  assert.equal(lines(run)[0].action, 'push');
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe@fix/x-1@abc1234' }).length, 1);
  assert.equal(has(run, 'side_effect', { action: 'PUSH', target: 'fe@fix/x-1@abc1234' }).length, 1);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), JSON.stringify({ ts: '2026-11-06T10:00:00Z', kind: 'side_effect', action: 'Comment', target: 'fe#12/c1', host_id: 'c9' }) + '\n');
  assert.equal(has(run, 'side_effect', { action: 'comment' }).length, 1, 'an older mixed-case line still matches');
  assert.equal(has(run, 'side_effect', { target: 'FE@FIX/X-1@ABC1234' }).length, 0, 'other fields stay exact');
});

// Plan 002-v0.3 fix round 4 (item 8): subagents/ and approved-files.txt are run artifacts.
test('gate honesty knows subagents/, approved-files.txt and learning-inbox.md', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'gate', { id: 'G10', result: 'pass', evidence: 'subagents/refuter-brief.md, approved-files.txt, learning-inbox.md' });
  const errs = validateRun(run).join('\n');
  assert.match(errs, /gate G10 passes citing subagents\/refuter-brief\.md/);
  assert.match(errs, /gate G10 passes citing approved-files\.txt/);
  assert.match(errs, /gate G10 passes citing learning-inbox\.md/);
  fs.mkdirSync(path.join(run, 'subagents'));
  fs.writeFileSync(path.join(run, 'subagents', 'refuter-brief.md'), 'x');
  fs.writeFileSync(path.join(run, 'approved-files.txt'), 'x');
  fs.writeFileSync(path.join(run, 'learning-inbox.md'), 'x');
  assert.deepEqual(validateRun(run), []);
});

// Plan 004 §7 item 3 (iteration 4): a gate may name a file only to say it is absent; that is no missing-evidence error.
test('gate honesty accepts a file named only as absent ("no X", "X: none", "absent")', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'gate', { id: 'G1.8', result: 'pass', evidence: 'no design-inventory.md: none; evidence/zorkdesign.txt: none; context-map.md absent; without hypotheses.md' });
  assert.deepEqual(validateRun(run), []);
  append(run, 'gate', { id: 'G1.9', result: 'pass', evidence: 'no acceptance.md; evidence/real.txt read' });
  const errs = validateRun(run);
  assert.equal(errs.length, 1, errs.join('\n'));
  assert.match(errs[0], /gate G1\.9 passes citing evidence\/real\.txt, which does not exist/);
});

// Plan 004 §7 (iteration 4): a confirmed label once cited a 0-byte fetch file.
test('gate honesty fails a cited evidence file that exists but is empty', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('playbook: bug-resolution', 'playbook: ticket-tester')); // a bug-resolution G2 pass needs G1's (plan 056)
  fs.mkdirSync(path.join(run, 'evidence', 'repro'), { recursive: true });
  fs.writeFileSync(path.join(run, 'evidence', 'fetch.txt'), '');
  append(run, 'gate', { id: 'G2', result: 'pass', evidence: 'evidence/fetch.txt and evidence/repro/' });
  const errs = validateRun(run);
  assert.equal(errs.length, 1, errs.join('\n'));
  assert.match(errs[0], /gate G2 passes citing evidence\/fetch\.txt, which is empty/);
  fs.writeFileSync(path.join(run, 'evidence', 'fetch.txt'), 'x');
  assert.deepEqual(validateRun(run), []);
});

// Plan 004 §7 (iteration 4, fixture feature grading): a pass cited E-ids that no evidence line had.
test('gate honesty fails a passing gate citing an evidence id with no evidence line', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'gate', { id: 'G3.4', result: 'pass', evidence: 'E-G3.4; E-S17 and E-P1.9 (E-S2.1.md is a file name, not an id); AC-1 to AC-3' });
  append(run, 'gate', { id: 'G3.5', result: 'fail', evidence: 'E-NEVER', summary: 'not met' });
  let errs = validateRun(run).join('\n');
  assert.match(errs, /gate G3\.4 passes citing evidence id E-S17, which no evidence line or gate line has/);
  assert.match(errs, /gate G3\.4 passes citing evidence id E-P1\.9, which no evidence line or gate line has/);
  assert.doesNotMatch(errs, /E-G3\.4,|E-S2\.1|E-NEVER/, 'its own record id, a file name and a failing gate are not judged');
  write(run, 'evidence/E-S17.md', 'red 1/1 at base, green 3/3 at HEAD'); write(run, 'evidence/pin.txt', 'abc123');
  append(run, 'evidence', { id: 'E-S17', claim: 'red at base, green at HEAD', status: 'confirmed', artifact: 'evidence/E-S17.md' });
  append(run, 'evidence', { id: 'E-P1.9-1', claim: 'head pinned', status: 'confirmed', artifact: 'evidence/pin.txt' });
  errs = validateRun(run);
  assert.deepEqual(errs, [], 'an id family E-P1.9 is met by E-P1.9-1');
});

// Plan 004 §8 (iteration 5): E-<gate id> names that gate's line and is a valid citation anywhere; a range E-X..E-Y is met
// when both ends exist; an id that is neither an evidence line nor a gate line (a typo like E-G-HANDOF) still fails.
test('gate honesty accepts E-<gate id> of any gate line and an evidence id range whose ends exist', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('playbook: bug-resolution', 'playbook: ticket-tester')); // a bug-resolution G4 pass is checked against its record (plan 051)
  write(run, 'evidence/E-S20.md', 'all green at HEAD'); write(run, 'evidence/r.txt', 'threads 1 to 9 open');
  append(run, 'evidence', { id: 'E-S20', claim: 'final verification', status: 'confirmed', artifact: 'evidence/E-S20.md' });
  append(run, 'evidence', { id: 'E-S0.4-r1', claim: 'thread 1 open', status: 'confirmed', artifact: 'evidence/r.txt' });
  append(run, 'evidence', { id: 'E-S0.4-r9', claim: 'thread 9 open', status: 'confirmed', artifact: 'evidence/r.txt' });
  append(run, 'gate', { id: 'G4', result: 'pass', evidence: 'E-S20' });
  append(run, 'gate', { id: 'G-HANDOFF', result: 'waiting', evidence: 'E-G-HANDOFF' });
  append(run, 'gate', { id: 'G5', result: 'pass', evidence: 'E-G4, E-G-HANDOFF and E-S0.4-r1..E-S0.4-r9' });
  assert.deepEqual(validateRun(run), []);
  append(run, 'gate', { id: 'G6', result: 'pass', evidence: 'E-G-HANDOF; E-G7; E-S0.4-r1..E-S0.4-r12' });
  const errs = validateRun(run).join('\n');
  assert.match(errs, /gate G6 passes citing evidence id E-G-HANDOF, which no evidence line or gate line has/);
  assert.match(errs, /gate G6 passes citing evidence id E-G7, which no evidence line or gate line has/);
  assert.match(errs, /gate G6 passes citing evidence id E-S0\.4-r12, which no evidence line or gate line has/);
  assert.doesNotMatch(errs, /E-S0\.4-r1[,.]|E-S0\.4-r1\.\./, 'the existing end of a range is not reported');
});

// Plan 004 §8 (iteration 5): the environment can force a hand-back while a reviewer runs; the run resumes at next:.
test('validateRun accepts status waiting-review as an open status', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('status: active', 'status: waiting-review'));
  assert.deepEqual(validateRun(run), []);
});

test('a deviation step carries its own id E-<step>-dev-<n>: append warns on one without it (plan 085 D13), and a gate may cite it (plan 004 §8)', T, () => {
  assert.match(entryWarnings('step', { step: 'S9', result: 'late', deviation: true }).join(), /deviation: true needs id E-<step>-dev-<n>/);
  assert.match(entryWarnings('step', { step: 'S9', result: 'late', deviation: true, id: 'E-S9-1' }).join(), /E-<step>-dev-<n>/);
  assert.deepEqual(entryWarnings('step', { step: 'S9', result: 'late', deviation: true, id: 'E-S9-dev-1' }), []);
  assert.deepEqual(entryWarnings('step', { step: 'P1.8', result: 'late', deviation: true, id: 'E-P1.8-dev-12' }), []);
  assert.deepEqual(entryWarnings('step', { step: 'S9', result: 'ok' }), []);
  assert.deepEqual(checkEntry('step', { step: 'S9', result: 'late', deviation: true }), [], 'no longer an error');
  const run = runDir();
  const warned = [];
  append(run, 'step', { step: 'S9', result: 'late', deviation: true }, { warnings: warned });
  assert.match(warned.join('\n'), /^warning: fields: step: deviation: true needs id/m);
  assert.deepEqual(validateRun(run).filter((e) => !/state.yaml/.test(e)), [], 'the line it wrote is not a validate error');
  append(run, 'step', { step: 'S9', result: 'late', deviation: true, id: 'E-S9-dev-1' });
  append(run, 'gate', { id: 'G5', result: 'pass', evidence: 'deviations since the go-ahead: E-S9-dev-1' });
  assert.deepEqual(validateRun(run).filter((e) => /E-S9-dev-1/.test(e)), []);
});

// Plan 073 slice 1: a line written late is no departure from the playbook. It carries `late: true`, needs no ID and is
// listed on no sheet; the audit tools keep it out of first failures and phase minutes.
test('plan 073: a step or gate written late carries late: true and needs no deviation id', T, () => {
  assert.deepEqual(checkEntry('step', { step: 'S9', result: 'ok', late: true }), []);
  assert.deepEqual(checkEntry('gate', { id: 'G1', result: 'pass', evidence: 'E-G1', summary: 's', late: true }), []);
  assert.match(entryWarnings('step', { step: 'S9', result: 'ok', late: 'yes' }).join(), /late must be true or false/);
  // a line is late or a departure, never both: the audit counts a deviation as a failure and a late line as none (a report since plan 085 D13)
  assert.match(entryWarnings('step', { step: 'S9', result: 'ok', late: true, deviation: true, id: 'E-S9-dev-1' }).join(), /late: true and deviation: true/);
  assert.deepEqual(checkEntry('step', { step: 'S9', result: 'ok', late: 'yes' }), []);
});

// Plan 073 slice 1: the keys a run changes by hand (status, route, estimate, stop, slice) ride on the step or gate line
// that changes them, so `append` writes them and no hand rewrite or separate validate follows.
test('plan 073: a step or gate line carries state keys that append writes into state.yaml', T, () => {
  assert.deepEqual(checkEntry('step', { step: 'S9', result: 'ok', state: { status: 'waiting-human', route: 'M', estimate_min: 90 } }), []);
  assert.match(checkEntry('step', { step: 'S9', result: 'ok', state: { playbook: 'x' } }).join(), /state: playbook/);
  assert.match(checkEntry('step', { step: 'S9', result: 'ok', state: { status: 'paused' } }).join(), /state: status/);
  assert.match(checkEntry('step', { step: 'S9', result: 'ok', state: 'waiting-human' }).join(), /state must be an object/);
  assert.match(checkEntry('step', { step: 'S9', result: 'ok', state: { estimate_min: -1 } }).join(), /state: estimate_min must be a non-negative integer/);
  assert.match(checkEntry('step', { step: 'S9', result: 'ok', state: { estimate_min: '90' } }).join(), /state: estimate_min/);
  // a CRLF state.yaml keeps CRLF when a key is added
  const crlf = runDir();
  fs.writeFileSync(path.join(crlf, 'state.yaml'), STATE.replace(/\n/g, '\r\n'));
  append(crlf, 'step', { step: 'S9', result: 'ok', state: { estimate_min: 45, route: 'say "M" \\ ok' } });
  const ct = fs.readFileSync(path.join(crlf, 'state.yaml'), 'utf8');
  assert.match(ct, /\r\nestimate_min: 45\r\n$/);
  assert.doesNotMatch(ct, /[^\r]\n/, 'no bare LF');
  assert.deepEqual(validateRun(crlf), []);
  // Plan 085 S5: step lines are optional, so any line kind carries state keys, still checked key by key.
  assert.deepEqual(checkEntry('evidence', { id: 'E-S1', claim: 'c', status: 'confirmed', artifact: 'a', state: { status: 'done' } }), []);
  assert.match(checkEntry('answer', { sheet: 'go-ahead', item: '1', verbatim: 'go', state: { playbook: 'x' } }).join(), /state: playbook/);
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'step', { step: 'S9', result: 'ok', next: 'S10', state: { status: 'waiting-human', route: 'M', estimate_min: 90 } });
  const st = fs.readFileSync(path.join(run, 'state.yaml'), 'utf8');
  assert.match(st, /^status: "?waiting-human"?$/m);
  assert.match(st, /^route: "?M"?$/m);
  assert.match(st, /^estimate_min: 90$/m, 'a key the file lacks is added');
  assert.deepEqual(validateRun(run), []);
});

// Plan 073 slice 1: evidence no reader cites is a warning at hand-back (the final message written), never a refusal.
test('plan 073: validate warns on evidence ids nothing cites once the final message exists', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  append(run, 'evidence', { id: 'E-S1', claim: 'a', status: 'confirmed', artifact: 'digest: x' });
  append(run, 'evidence', { id: 'E-S2', claim: 'b', status: 'confirmed', artifact: 'digest: y' });
  let r = cli('validate', run);
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stdout, /uncited/, 'no warning before the final message');
  fs.writeFileSync(path.join(run, 'final-message.md'), 'Fixed (confirmed, E-S1).\n');
  r = cli('validate', run);
  assert.equal(r.status, 0, 'a warning never fails validate');
  assert.match(r.stdout, /uncited evidence: E-S2\b/);
  assert.doesNotMatch(r.stdout, /E-S1\b/);
  // the append that closes the run prints it too: no separate validate follows an append (run contract §4)
  append(run, 'evidence', { id: 'E-S10', claim: 'c', status: 'confirmed', artifact: 'digest: z' });
  r = cli('append', run, 'step', JSON.stringify({ step: 'END', result: 'done' }));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /uncited evidence: E-S2, E-S10\b/, 'E-S1 cited does not cite its prefix E-S10');
});

// Plan 005 slice 3 part B (D7): an artifact line pins a run file's bytes; binaries stay machine-local, their hash here.
const sha = (s) => createHash('sha256').update(s).digest('hex');

test('checkEntry: an artifact path is relative to the run and stays inside it; sha256 is 64 lower-case hex', T, () => {
  const h = sha('x');
  assert.deepEqual(checkEntry('artifact', { path: 'evidence/E-S2-1.png', sha256: h }), []);
  assert.match(checkEntry('artifact', { path: 'evidence/a.png' }).join(), /missing field sha256/);
  for (const p of ['../outside.png', 'evidence/../../x', '/abs/x.png', 'C:/x.png', 'evidence\\a.png', '<run>/evidence/a.png', './b.txt', 'evidence//a.png', 'b.txt/', '.', 'NUL', 'evidence/con.txt', 'a\u0000b', 'ledger.jsonl', 'state.yaml']) {
    assert.match(checkEntry('artifact', { path: p, sha256: h }).join(), /artifact: path/, p);
  }
  for (const s of ['abc', h.toUpperCase(), h + '0']) assert.match(checkEntry('artifact', { path: 'a.txt', sha256: s }).join(), /artifact: sha256/, s);
});

test('append refuses an artifact whose file is missing, not a file, or has other bytes; records a matching one', T, () => {
  const run = runDir();
  fs.mkdirSync(path.join(run, 'evidence'));
  fs.writeFileSync(path.join(run, 'evidence', 'shot.png'), 'png-bytes');
  assert.throws(() => append(run, 'artifact', { path: 'evidence/none.png', sha256: sha('png-bytes') }), /evidence\/none\.png.*does not exist/);
  assert.throws(() => append(run, 'artifact', { path: 'evidence', sha256: sha('png-bytes') }), /evidence.*not a file/);
  assert.throws(() => append(run, 'artifact', { path: 'evidence/shot.png', sha256: sha('other') }), /evidence\/shot\.png.*sha256 differs/);
  const obj = append(run, 'artifact', { path: 'evidence/shot.png', sha256: sha('png-bytes') });
  assert.equal(obj.kind, 'artifact');
  assert.equal(lines(run).length, 1);
});

test('validateRun reports an artifact whose file was later deleted or changed, by ledger line', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'report.md'), 'v1');
  fs.writeFileSync(path.join(run, 'trace.zip'), 'zip');
  append(run, 'artifact', { path: 'report.md', sha256: sha('v1') });
  append(run, 'artifact', { path: 'trace.zip', sha256: sha('zip') });
  assert.deepEqual(validateRun(run), []);
  fs.writeFileSync(path.join(run, 'report.md'), 'v2');
  fs.rmSync(path.join(run, 'trace.zip'));
  const errs = validateRun(run);
  assert.equal(errs.length, 2, errs.join(' | '));
  assert.match(errs[0], /^ledger\.jsonl:1: artifact report\.md: sha256 differs/);
  assert.match(errs[1], /^ledger\.jsonl:2: artifact trace\.zip: does not exist/);
});

test('append computes sha256 when it is left out, and a newer line for the same path replaces the older one', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'report.md'), 'v1');
  assert.equal(append(run, 'artifact', { path: 'report.md' }).sha256, sha('v1'));
  fs.writeFileSync(path.join(run, 'report.md'), 'v2');
  assert.match(validateRun(run).join(), /artifact report\.md: sha256 differs/);
  append(run, 'artifact', { path: 'report.md' }); // the correcting line
  assert.deepEqual(validateRun(run), []);
});

test('a local (machine-local, git-ignored) artifact may be absent on this machine, never different', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'shot.png'), 'png');
  append(run, 'artifact', { path: 'shot.png', local: true });
  fs.rmSync(path.join(run, 'shot.png'));
  assert.deepEqual(validateRun(run), [], 'absent on another machine is not an error');
  fs.writeFileSync(path.join(run, 'shot.png'), 'other');
  assert.match(validateRun(run).join(), /artifact shot\.png: sha256 differs/);
  assert.match(checkEntry('artifact', { path: 'a.png', sha256: sha('x'), local: 'yes' }).join(), /artifact: local must be true or false/);
});

test('a passing gate may cite a local artifact that is absent on this machine; a non-local cited file must exist', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.mkdirSync(path.join(run, 'evidence'));
  fs.writeFileSync(path.join(run, 'evidence', 'shot.png'), 'png');
  fs.writeFileSync(path.join(run, 'evidence', 'notes.md'), 'n');
  append(run, 'artifact', { path: 'evidence/shot.png', local: true });
  append(run, 'evidence', { id: 'E-S2', claim: 'red', status: 'confirmed', artifact: 'evidence/shot.png' });
  append(run, 'gate', { id: 'G-REPRO', result: 'pass', evidence: 'evidence/shot.png E-S2, evidence/notes.md' });
  assert.deepEqual(validateRun(run), []);
  fs.rmSync(path.join(run, 'evidence', 'shot.png'));
  fs.rmSync(path.join(run, 'evidence', 'notes.md'));
  const errs = validateRun(run);
  assert.equal(errs.length, 1, errs.join(' | '));
  assert.match(errs[0], /gate G-REPRO passes citing evidence\/notes\.md, which does not exist/);
});

test('local: true is only for the binary extensions the Vault ignore template lists', T, () => {
  assert.deepEqual(checkEntry('artifact', { path: 'evidence/a.png', sha256: sha('x'), local: true }), []);
  assert.deepEqual(checkEntry('artifact', { path: 'evidence/t.trace', sha256: sha('x'), local: true }), []);
  assert.match(checkEntry('artifact', { path: 'report.md', sha256: sha('x'), local: true }).join(), /artifact: local: true is only for files the Vault ignores \(\.png/);
  assert.deepEqual(checkEntry('artifact', { path: 'report.md', sha256: sha('x'), local: false }), []);
});

test('a text file over 100 KB may be local: true when the line carries its size (plan 070 D7)', T, () => {
  const big = 100 * 1024 + 1;
  assert.deepEqual(checkEntry('artifact', { path: 'work/dump.json', sha256: sha('x'), local: true, bytes: big }), []);
  assert.match(checkEntry('artifact', { path: 'work/dump.json', sha256: sha('x'), local: true, bytes: 100 * 1024 }).join(), /local: true is only for files the Vault ignores/);
  assert.match(checkEntry('artifact', { path: 'work/dump.json', sha256: sha('x'), local: true }).join(), /local: true is only for files the Vault ignores/);
  assert.match(checkEntry('artifact', { path: 'work/dump.json', sha256: sha('x'), local: true, bytes: 'big' }).join(), /bytes must be/);
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), '');
  fs.mkdirSync(path.join(run, 'work'));
  fs.writeFileSync(path.join(run, 'work', 'dump.json'), 'x'.repeat(big));
  assert.throws(() => append(run, 'artifact', { path: 'work/dump.json', local: true, bytes: 5 }), /bytes/);
  append(run, 'artifact', { path: 'work/dump.json', local: true, bytes: big });
  fs.rmSync(path.join(run, 'work', 'dump.json')); // absent on another machine: not an error
  assert.deepEqual(validateRun(run), []);
});

test('ledger.jsonl and state.yaml cannot be pinned through a link either', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), '');
  fs.mkdirSync(path.join(run, 'evidence'));
  fs.symlinkSync(run, path.join(run, 'evidence', 'j'), 'junction');
  assert.throws(() => append(run, 'artifact', { path: 'evidence/j/ledger.jsonl' }), /changes during the run/);
  assert.throws(() => append(run, 'artifact', { path: 'evidence/j/state.yaml' }), /changes during the run/);
  assert.match(checkEntry('artifact', { path: 'Ledger.jsonl', sha256: sha('x') }).join(), /changes during the run/);
  assert.match(checkEntry('artifact', { path: 'STATE.YAML', sha256: sha('x') }).join(), /changes during the run/);
  // Another spelling of the same file through the link: refused by file identity, whatever the file system's case rule.
  if (fs.existsSync(path.join(run, 'evidence', 'j', 'State.yaml'))) assert.throws(() => append(run, 'artifact', { path: 'evidence/j/State.yaml' }), /changes during the run/);
});

test('local: true matches the template extension case-sensitively, as git does by default', T, () => {
  assert.match(checkEntry('artifact', { path: 'evidence/S.PNG', sha256: sha('x'), local: true }).join(), /local: true is only for files the Vault ignores/);
});

test('an artifact reached through a link that leaves the run is refused', T, () => {
  const run = runDir();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-outside-')); made.push(outside);
  fs.writeFileSync(path.join(outside, 'secret.txt'), 's');
  fs.symlinkSync(outside, path.join(run, 'evidence'), 'junction');
  assert.throws(() => append(run, 'artifact', { path: 'evidence/secret.txt' }), /evidence\/secret\.txt: leaves the run/);
});

test('an unreadable artifact fails its own ledger line, never the whole validate', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'a.txt'), 'a');
  append(run, 'artifact', { path: 'a.txt' });
  fs.rmSync(path.join(run, 'a.txt'));
  fs.mkdirSync(path.join(run, 'a.txt')); // a folder where the file was
  const errs = validateRun(run);
  assert.equal(errs.length, 1, errs.join(' | '));
  assert.match(errs[0], /^ledger\.jsonl:1: artifact a\.txt: not a file/);
});

test('validate skips the file check of an artifact line whose fields are already wrong (reported once)', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), JSON.stringify({ ts: '2026-11-06T10:00:00Z', kind: 'artifact', path: '../x', sha256: sha('x') }) + '\n');
  const errs = validateRun(run);
  assert.equal(errs.length, 1, errs.join(' | '));
  assert.match(errs[0], /artifact: path/);
});

// Plan 012: a run whose state carries `layout: 2` is checked against the layout; one without is not.
test('validateRun checks the layout of a layout: 2 run only', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE + 'layout: 2\n');
  fs.writeFileSync(path.join(run, 'plan.md'), 'sheet');
  append(run, 'gate', { id: 'G2', result: 'waiting', evidence: 'E-S15' });
  const errs = validateRun(run).join('\n');
  assert.match(errs, /plan\.md: not a core file or role entry/);
  assert.match(errs, /gate G2 waits with no sheet/);
  const legacy = runDir();
  fs.writeFileSync(path.join(legacy, 'state.yaml'), STATE);
  fs.writeFileSync(path.join(legacy, 'plan.md'), 'sheet');
  append(legacy, 'gate', { id: 'G2', result: 'waiting', evidence: 'E-S15' });
  assert.deepEqual(validateRun(legacy), []);
});

test('validateRun names a side_effect body outside ship/ on a layout: 2 run', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE + 'layout: 2\n');
  append(run, 'side_effect', { action: 'pr', target: 'fe@fix/x-1', host_id: '7', body: 'sheets/ship.md' });
  assert.match(validateRun(run).join('\n'), /side_effect body sheets\/ship\.md is not under ship\//);
});

test('gate honesty knows the layout folders sheets/ and work/', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('playbook: bug-resolution', 'playbook: ticket-tester') + 'layout: 2\n'); // a bug-resolution G2 pass needs G1's (plan 056)
  append(run, 'gate', { id: 'G2', result: 'pass', evidence: 'sheets/go-ahead.md and work/context-map.md, the answer lines' });
  const errs = validateRun(run).join('\n');
  assert.match(errs, /gate G2 passes citing sheets\/go-ahead\.md, which does not exist/);
  assert.match(errs, /gate G2 passes citing work\/context-map\.md, which does not exist/);
});

// Plan 020 W1: one call per milestone. A batch is all or nothing, so a bad line never leaves half a milestone behind.
test('append --batch writes every line of a batch in order, in one call', T, () => {
  const run = runDir();
  const batch = [
    'step {"step":"S7","result":"context map written"}',
    '',
    'evidence {"id":"E-S7","claim":"map","status":"confirmed","artifact":"work/context-map.md"}',
    'gate {"id":"G1","result":"pass","evidence":"E-S7"}',
  ].join('\n');
  const r = spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-'], { input: batch, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /appended 3 entries/);
  assert.deepEqual(lines(run).map((e) => e.kind), ['step', 'evidence', 'gate']);
  const file = path.join(run, 'b.txt');
  fs.writeFileSync(file, 'step {"step":"S8","result":"ok"}\n');
  assert.equal(cli('append', run, '--batch', `@${file}`).status, 0);
  assert.equal(lines(run).length, 4);
});

// Plan 056 slice 2b: an appended staging file has no reader (its lines are in the ledger), so the append deletes it.
test('append --batch @file deletes a staging file of the run once appended, and keeps it when refused or outside the run', T, () => {
  const run = runDir();
  const staged = path.join(run, 'subagents', 'fix-lines.txt');
  fs.mkdirSync(path.dirname(staged), { recursive: true });
  fs.writeFileSync(staged, 'step {"step":"S17","result":"ok"}\n');
  assert.equal(cli('append', run, '--batch', `@${staged}`).status, 0);
  assert.ok(!fs.existsSync(staged), 'the staging file is gone');
  assert.equal(lines(run).length, 1);
  fs.writeFileSync(staged, 'gate {"id":"G1","result":"maybe","evidence":"E-1"}\n');
  assert.equal(cli('append', run, '--batch', `@${staged}`).status, 2);
  assert.ok(fs.existsSync(staged), 'a refused batch keeps its file');
  const record = path.join(run, 'evidence', 'E-S20-lines.txt');
  fs.mkdirSync(path.dirname(record), { recursive: true });
  fs.writeFileSync(record, 'step {"step":"S20","result":"ok"}\n');
  assert.equal(cli('append', run, '--batch', `@${record}`).status, 0);
  assert.ok(fs.existsSync(record), 'a file kept as a record under evidence/ stays');
  const outside = path.join(path.dirname(run), 'lines.txt');
  fs.writeFileSync(outside, 'step {"step":"S21","result":"ok"}\n');
  assert.equal(cli('append', run, '--batch', `@${outside}`).status, 0);
  assert.ok(fs.existsSync(outside), 'a file outside the run stays');
});

test('append accepts a step line with the old dispatch fields model and minutes', T, () => {
  const run = runDir();
  assert.equal(cli('append', run, 'step', JSON.stringify({ step: 'S9', result: 'ok', agent: 'eos-executor', model: 'claude-opus-5-5', minutes: 12 })).status, 0);
});

test('append --batch writes nothing when one line is refused, and names that line', T, () => {
  const run = runDir();
  append(run, 'step', { step: 'S1', result: 'ok' });
  const before = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8');
  const bad = 'step {"step":"S2","result":"ok"}\ngate {"id":"G1","result":"maybe","evidence":"E-1"}\n';
  const r = spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-'], { input: bad, encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /line 2/);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8'), before);
  const r2 = spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-'], { input: 'step not json\n', encoding: 'utf8' });
  assert.equal(r2.status, 2);
  assert.match(r2.stderr, /line 1/);
});

test('validateRun names a done run whose handoff still points at a step; a partial run may keep one', T, () => {
  const done = runDir();
  fs.writeFileSync(path.join(done, 'state.yaml'), STATE.replace('status: active', 'status: done').replace('next: S0.5', 'next: END').replace('resume_at: ~', 'resume_at: S16'));
  assert.match(validateRun(done).join('\n'), /status done keeps handoff\.resume_at S16/);
  const partial = runDir();
  fs.writeFileSync(path.join(partial, 'state.yaml'), STATE.replace('status: active', 'status: partial').replace('next: S0.5', 'next: END').replace('resume_at: ~', 'resume_at: S16'));
  assert.deepEqual(validateRun(partial), []);
});

test('plan 023 slice 6: a waiting gate may carry a structured ask; a wrong one is refused, the prose stays valid without it', T, () => {
  const gate = (ask, result = 'waiting') => ({ id: 'G-GO', result, evidence: 'E-1', sheet: 'go-ahead', ...(ask === undefined ? {} : { ask }) });
  const ask = { kind: 'decision', question: 'Go ahead with the plan?', items: [
    { n: 1, title: 'Scope', choices: [{ letter: 'A', text: 'as planned' }, { letter: 'B', text: 'stop' }], recommended: 'A' },
    { n: 2, title: 'Push', choices: [{ letter: 'A', text: 'now' }, { letter: 'B', text: 'later' }, { letter: 'C', text: 'never' }] }] };
  assert.deepEqual(checkEntry('gate', gate(undefined)), [], 'no ask: the prose sheet alone, as before');
  assert.deepEqual(checkEntry('gate', gate(ask)), []);
  assert.deepEqual(checkEntry('gate', gate({ kind: 'question', question: 'Which repo?' })), [], 'a question needs no items');
  const bad = (a, re, result) => assert.ok(checkEntry('gate', gate(a, result)).some((e) => re.test(e)), `${JSON.stringify(a)} → ${re}`);
  bad(ask, /ask only on a waiting gate/, 'pass');
  bad('go', /ask must be an object/);
  bad({ kind: 'vote', question: 'x' }, /ask\.kind must be one of decision, question, approval/);
  bad({ kind: 'decision', question: ' ' }, /ask\.question must be a non-empty string/);
  bad({ ...ask, items: {} }, /ask\.items must be a list/);
  bad({ ...ask, items: [{ n: 0, title: 'x', choices: ask.items[0].choices }] }, /ask\.items\[0\]\.n must be a positive integer/);
  bad({ ...ask, items: [ask.items[0], { ...ask.items[1], n: 1 }] }, /ask\.items\[1\]\.n 1 repeats/);
  bad({ ...ask, items: [{ ...ask.items[0], choices: [{ letter: 'A', text: 'only' }] }] }, /ask\.items\[0\]\.choices needs at least 2/);
  bad({ ...ask, items: [{ ...ask.items[0], choices: [{ letter: 'a', text: 'x' }, { letter: 'B', text: 'y' }] }] }, /ask\.items\[0\]\.choices\[0\]\.letter must be one capital letter/);
  bad({ ...ask, items: [{ ...ask.items[0], choices: [{ letter: 'A', text: 'x' }, { letter: 'A', text: 'y' }] }] }, /letter A repeats/);
  bad({ ...ask, items: [{ ...ask.items[0], recommended: 'C' }] }, /ask\.items\[0\]\.recommended C is not one of its letters/);
});

test('activeMinutes: a gap that ends at the owner\'s answer is a wait, even when the stop was not a waiting gate', T, () => {
  // A bug-resolution run, 2026-11-10: a stop to ask written as a step put the owner's 47 min on the run's clock (248 of 227).
  const S = '2026-11-06T10:00:00Z';
  const stamp = (m) => new Date(Date.parse(S) + m * 60000).toISOString();
  const at = (m, o = {}) => ({ ts: stamp(m), kind: 'step', session: 'a', ...o });
  assert.equal(activeMinutes([at(10), at(57, { kind: 'answer' }), at(60)], S, stamp(60)), 13, 'the 47 min before the answer do not count');
  assert.equal(activeMinutes([at(10), at(57, { kind: 'answer' })], S, stamp(57)), 10, 'the answer as the last line');
  assert.equal(activeMinutes([at(10), at(57)], S, stamp(57)), 57, 'without an answer the gap is still work');
  // Review of this fix: a standing answer and a revoke are written without a wait, so the time before them is work.
  assert.equal(activeMinutes([at(10), at(22, { kind: 'answer', standing: true })], S, stamp(22)), 22, 'a standing answer waited on nobody');
  assert.equal(activeMinutes([at(30, { kind: 'answer', standing: true, item: 'mode' })], S, stamp(30)), 30, 'the autonomous mode line after P0 work');
  assert.equal(activeMinutes([at(10), at(31, { kind: 'answer', sheet: 'autonomous', item: 'revoked' })], S, stamp(31)), 31, 'a revoke comes mid-work');
});

test('activeMinutes: the clock skips a wait on the owner and the break between two sessions, and nothing else', T, () => {
  const S = '2026-11-06T10:00:00Z';
  const stamp = (m) => new Date(Date.parse(S) + m * 60000).toISOString();
  const at = (m, o = {}) => ({ ts: stamp(m), kind: 'step', session: 'a', ...o });
  const wait = { kind: 'gate', id: 'G1', result: 'waiting' };
  assert.equal(activeMinutes([], S, stamp(45)), 45, 'no lines: all of it counts');
  assert.equal(activeMinutes([at(10), at(30)], S, stamp(30)), 30, 'one session: all of it counts');
  assert.equal(activeMinutes([at(10), at(20), at(1460, { session: 'b' }), at(1470, { session: 'b' })], S, stamp(1470)), 30, 'a session break does not count');
  assert.equal(activeMinutes([at(10, wait), at(500, { kind: 'answer' }), at(510)], S, stamp(510)), 20, 'a wait on the owner does not count');
  assert.equal(activeMinutes([at(10)], S, stamp(2000), 'b'), 10, 'a new session checking before its first line');
  assert.equal(activeMinutes([at(10, wait)], S, stamp(2000), 'a'), 10, 'still waiting');
  assert.equal(activeMinutes([at(10)], S, stamp(100), 'a'), 100, 'a long check in one session still spends budget');
  assert.equal(activeMinutes([at(10)], S, stamp(130), 'a'), 130, 'two hours of silence is still work');
  assert.equal(activeMinutes([at(10)], S, stamp(131), 'a'), 10, 'past two hours it is a break, even under the same session id (a resume may keep it)');
  assert.equal(activeMinutes([at(10), at(1450), at(1460)], S, stamp(1460)), 20, 'the same, between two lines');
  assert.equal(activeMinutes([at(10, { session: undefined }), at(60, { session: 'b' })], S, stamp(60)), 60, 'a line with no session is never a break');
  assert.equal(activeMinutes([at(10), at(15, { session: undefined }), at(35, { session: 'b' })], S, stamp(35)), 15, 'a line with no session does not hide the break around it');
  assert.equal(activeMinutes([at(10), at(40, { session: 'b' }), at(70), at(100, { session: 'b' })], S, stamp(100)), 70, 'only a session new to the run is a break: two sessions taking turns keep the clock running');
  assert.equal(activeMinutes([at(30), at(10, { session: 'b' })], S, stamp(30)), 30, 'time running backwards never adds to the clock');
  assert.equal(activeMinutes([at(1460), at(1470)], S, stamp(1470)), 10, 'a run stopped before its first line and resumed the next day: the night is a break');
  assert.equal(activeMinutes([], S, stamp(1460), 'b'), 0, 'the same, checked before the first line');
  assert.equal(activeMinutes([at(120)], S, stamp(130)), 130, 'up to two hours before the first line is still work');
});

// State sync (a 2026-11-07 bug-resolution run: hand rewrites of state.yaml lagged the ledger by an hour, so the cockpit and a resumed session
// read "G2 waiting, next S20" while the run was at G5): every append keeps state.yaml current from the lines it writes.
const SYNCED = STATE.replace('started: 2026-11-06T10:00:00Z\n', 'started: 2026-11-06T10:00:00Z\nupdated: 2026-11-06T10:00:00Z\nprogress: ~\n');
const stateOf = (run) => fs.readFileSync(path.join(run, 'state.yaml'), 'utf8');

test('a previous run\'s record copied under work/ passes validate, though its citations point at files of that run', T, () => {
  const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED);
  fs.mkdirSync(path.join(run, 'work', 'previous'), { recursive: true });
  fs.writeFileSync(path.join(run, 'work', 'previous', 'checks.md'), 'Build green: see evidence/checks/build.txt\n');
  append(run, 'evidence', { id: 'E-P2.14', claim: 'reused: ticket-tester-r1 green, same commit', status: 'confirmed', artifact: 'work/previous/checks.md' }, { session: 'a' });
  assert.deepEqual(validateRun(run), []);
});

test('append writes the active clock: elapsed_min skips the break before a resumed session', T, () => {
  const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-11-06T10:10:00Z', kind: 'step', step: 'S1', result: 'done', session: 'first' })}\n`);
  append(run, 'step', { step: 'S2', result: 'done' }, { session: 'second' });
  assert.match(stateOf(run), /^elapsed_min: 10$/m);
});

test('a gate line without progress is appended and warned about, so the cockpit is not left blind', T, () => {
  const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED.replace('playbook: bug-resolution', 'playbook: ticket-tester')); // a bug-resolution G1 pass is checked against its coverage (plan 056)
  const script = path.join(import.meta.dirname, 'ledger.mjs');
  const entry = (extra) => JSON.stringify({ id: 'G1', result: 'pass', evidence: 'E-1', next: 'S12', ...extra });
  const bare = spawnSync(process.execPath, [script, 'append', run, 'gate', entry({})], { encoding: 'utf8', windowsHide: true });
  assert.equal(bare.status, 0, bare.stderr);
  assert.match(bare.stderr, /gate G1 has no progress/);
  const full = spawnSync(process.execPath, [script, 'append', run, 'gate', entry({ progress: 'x-1 · P1 · done 1/8' })], { encoding: 'utf8', windowsHide: true });
  assert.equal(full.status, 0, full.stderr);
  assert.doesNotMatch(full.stderr, /no progress/);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').length, 2);
  const batch = spawnSync(process.execPath, [script, 'append', run, '--batch', '-'], { encoding: 'utf8', windowsHide: true, input: `gate ${entry({})}\nstep ${JSON.stringify({ step: 'S12', result: 'started', next: 'S13', progress: 'x-1 · P2 · done 2/8' })}\n` });
  assert.equal(batch.status, 0, batch.stderr);
  assert.doesNotMatch(batch.stderr, /no progress/, 'a later line of the batch carries it');
});

test('append writes a step line\'s next and progress, updated and elapsed_min into state.yaml, nothing else', T, () => {
  // Started 30 minutes ago: a start further back than two hours with no line since is a break (activeMinutes).
  const started = new Date(Date.now() - 30 * 60000).toISOString();
  const before = SYNCED.replace('started: 2026-11-06T10:00:00Z', `started: "${started}"`);
  const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), before);
  const obj = append(run, 'step', { step: 'S17', result: 'fixed', next: 'S18', progress: 'x-1 · P4 · done 4/8 · "fix" committed' });
  const after = stateOf(run);
  assert.match(after, /^next: "S18"$/m);
  assert.match(after, /^progress: "x-1 · P4 · done 4\/8 · \\"fix\\" committed"$/m);
  assert.match(after, new RegExp(`^updated: "${obj.ts}"$`, 'm'));
  const mins = Math.floor((Date.parse(obj.ts) - Date.parse(started)) / 60000);
  assert.ok(mins >= 29, 'the half hour since the start counts as work');
  assert.match(after, new RegExp(`^elapsed_min: ${mins}$`, 'm'));
  const keep = (t) => t.split('\n').filter((l) => !/^(next|progress|updated|elapsed_min|actor):/.test(l)).join('\n');
  assert.equal(keep(after), keep(before));
  // The actor is the one other line the tool adds (once, from git), never a model-written field.
  assert.ok((after.match(/^actor: /gm) || []).length <= 1, 'at most one actor line (none when git has no e-mail)');
  assert.deepEqual(validateRun(run), []);
});

test('append stamps updated on any kind and takes next from any line that carries it (plan 085 S5: step lines are optional)', T, () => {
  const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED);
  const ev = append(run, 'evidence', { id: 'E-1', claim: 'c', status: 'confirmed', artifact: 'intake.md' });
  assert.match(stateOf(run), /^next: S0\.5$/m, 'a line with no next leaves it');
  assert.match(stateOf(run), new RegExp(`^updated: "${ev.ts}"$`, 'm'));
  append(run, 'evidence', { id: 'E-2', claim: 'c', status: 'confirmed', artifact: 'intake.md', next: 'S99', progress: 'x-1 · repro' });
  assert.match(stateOf(run), /^next: "S99"$/m, 'a run with no step lines keeps state.yaml current');
  assert.match(stateOf(run), /^progress: "x-1 · repro"$/m);
  append(run, 'gate', { id: 'G5', result: 'waiting', evidence: 'E-1', next: 'G5', progress: 'line\nbreak' });
  assert.match(stateOf(run), /^next: "G5"$/m);
  assert.match(stateOf(run), /^progress: "line break"$/m);
});

test('a batch writes the run files its lines cite in the same call, checked as --check files (plan 085 S5)', T, () => {
  const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED);
  const batch = 'file evidence/E-S8.md <<<END\n# E-S8\n\n| a | b |\n|---|---|\n| 1 | 2 |\nEND\nevidence {"id":"E-S8","claim":"c","status":"confirmed","artifact":"evidence/E-S8.md","next":"S9"}\n';
  const r = spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-'], { input: batch, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(path.join(run, 'evidence', 'E-S8.md'), 'utf8'), '# E-S8\n\n| a | b |\n|---|---|\n| 1 | 2 |\n');
  assert.deepEqual(lines(run).map((l) => l.id), ['E-S8']);
  assert.match(stateOf(run), /^next: "S9"$/m);
  assert.match(cli('--help').stdout, /a block "file <path under the run> <<<END"/, '--help prints the file block format');
});

test('--help names the state keys a line may set, the ones append refuses others for (plan 086 S7: --help is their home)', T, () => {
  const help = cli('--help').stdout;
  const line = help.split('\n').find((l) => /state is an object of the keys a line may set/.test(l)) ?? '';
  for (const k of ['status', 'route', 'estimate_min', 'fix_estimate_min', 'stop_at_min', 'slice']) assert.match(line, new RegExp(`\\b${k}\\b`), `--help names the state key ${k}`);
  assert.match(line, /active\|waiting-human/, '--help names the status values');
  assert.match(line, /any other key is refused/);
  assert.match(checkEntry('step', { step: 'S1', result: 'r', state: { owner: 'x' } }).join('\n'), /state: owner is not a key a line may set/, 'the tool refuses what --help says it refuses');
});

test('a batch file block outside the run, on a tool-owned file or with a credential refuses the call, nothing written', T, () => {
  for (const [rel, body] of [['../out.md', 'x'], ['ledger.jsonl', 'x'], ['state.yaml', 'x'], ['sheets/s.md', 'Authorization: Bearer abcdefghijklmnop1234']]) {
    const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED);
    const batch = `file ${rel} <<<END\n${body}\nEND\nstep {"step":"S1","result":"r"}\n`;
    const r = spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-'], { input: batch, encoding: 'utf8' });
    assert.equal(r.status, 2, `${rel}: ${r.stdout}`);
    assert.ok(!fs.existsSync(path.join(run, 'ledger.jsonl')), `${rel}: no line written`);
    assert.ok(!fs.existsSync(path.join(run, 'sheets', 's.md')) && !fs.existsSync(path.join(path.dirname(run), 'out.md')), `${rel}: no file written`);
  }
});

const S0_LINE = '{"kind":"step","step":"S0","result":"ok","ts":"2026-12-11T00:00:00.000Z"}\n';
const batchRun = () => { const run = runDir(); fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED); fs.writeFileSync(path.join(run, 'ledger.jsonl'), S0_LINE); return run; };
const batchCall = (run, batch) => spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-'], { input: batch, encoding: 'utf8', cwd: run });

test('a file block refuses a tool-owned file in any spelling, a Windows-only path and a link out of the run (plan 085 S5 review)', T, () => {
  for (const rel of ['LEDGER.JSONL', 'State.yaml', 'state.yaml::$DATA', 'ledger.jsonl.', 'Refusals.jsonl', 'C:out.md', 'sub\\..\\..\\outbs.md', 'a /b.md']) {
    const run = batchRun();
    const r = batchCall(run, `file ${rel} <<<END\nclobbered\nEND\nstep {"step":"S1","result":"r"}\n`);
    assert.equal(r.status, 2, `${rel}: ${r.stdout}`);
    assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8'), S0_LINE, `${rel}: the ledger is untouched`);
    assert.equal(stateOf(run), SYNCED, `${rel}: state.yaml is untouched`);
    assert.deepEqual(fs.readdirSync(run).sort(), ['ledger.jsonl', 'refusals.jsonl', 'state.yaml'].filter((f) => fs.existsSync(path.join(run, f))).sort(), `${rel}: no other file`);
    assert.ok(!fs.existsSync(path.join(path.dirname(run), 'outbs.md')) && !fs.existsSync(path.join(path.dirname(run), 'out.md')));
  }
  const run = batchRun(); const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-out-')); made.push(outside);
  fs.symlinkSync(outside, path.join(run, 'link'), 'junction');
  assert.equal(batchCall(run, 'file link/x.md <<<END\nx\nEND\nstep {"step":"S1","result":"r"}\n').status, 2, 'a junction out of the run');
  assert.ok(!fs.existsSync(path.join(outside, 'x.md')));
});

test('a file block refuses a ~<digit> short-name segment, and a tool-owned file by its real name through a junction (plan 085 S5 review 2)', T, () => {
  for (const rel of ['LEDGER~1.JSO', 'STATE~1.YAM', 'work/PROGRA~1/x.md']) {
    const run = batchRun();
    assert.equal(batchCall(run, `file ${rel} <<<END\nclobbered\nEND\nstep {"step":"S1","result":"r"}\n`).status, 2, rel);
    assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8'), S0_LINE, rel);
    assert.equal(stateOf(run), SYNCED, rel);
  }
  const run = batchRun();
  fs.symlinkSync(run, path.join(run, 'self'), 'junction'); // a junction back to the run: self/ledger.jsonl is the ledger
  for (const rel of ['self/ledger.jsonl', 'self/State.yaml']) {
    assert.equal(batchCall(run, `file ${rel} <<<END\nclobbered\nEND\nstep {"step":"S1","result":"r"}\n`).status, 2, rel);
    assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8'), S0_LINE, rel);
    assert.equal(stateOf(run), SYNCED, rel);
  }
});

test('a real 8.3 short name of the ledger is refused (skips where the volume makes no short names)', T, (t) => {
  const run = batchRun();
  const short = fs.readdirSync(run).length && fs.existsSync(path.join(run, 'LEDGER~1.JSO')) ? 'LEDGER~1.JSO' : null;
  if (!short) { t.skip('no 8.3 short names on this volume'); return; }
  assert.equal(batchCall(run, `file ${short} <<<END\nclobbered\nEND\nstep {"step":"S1","result":"r"}\n`).status, 2);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8'), S0_LINE);
});

test('every file under ship/ or sheets/ but JSON or code is render-checked, with or without an extension (plan 085 S5 review 2)', T, () => {
  const run = batchRun();
  assert.equal(batchCall(run, 'file ship/pr-body <<<END\nFixes {the cause}.\nEND\nstep {"step":"S1","result":"r"}\n').status, 1);
  assert.ok(!fs.existsSync(path.join(run, 'ship')));
  assert.equal(batchCall(batchRun(), 'file ship/host-pr.json <<<END\n{"body": "{x}"}\nEND\nstep {"step":"S1","result":"r"}\n').status, 0);
});

test('a file the refusal cannot put back is named in the error (plan 085 S5 review 2)', T, () => {
  const run = batchRun();
  fs.mkdirSync(path.join(run, 'verification')); const f = path.join(run, 'verification', 'ac-matrix.md'); fs.writeFileSync(f, 'OLD\n');
  try {
    assert.throws(() => withBatchFiles(run, [{ rel: 'verification/ac-matrix.md', text: 'NEW\n' }], () => { fs.chmodSync(f, 0o444); throw new Error('refused'); }),
      /refused; NOT restored, holds this batch's text, fix by hand: verification\/ac-matrix\.md/);
  } finally { fs.chmodSync(f, 0o644); }
});

test('a refused line leaves every file of its batch as it was: an old one restored, a new one and its folder removed (plan 085 S5 review)', T, () => {
  const run = batchRun();
  fs.mkdirSync(path.join(run, 'verification')); fs.writeFileSync(path.join(run, 'verification', 'ac-matrix.md'), 'OLD\n');
  const r = batchCall(run, 'file verification/ac-matrix.md <<<END\nNEW\nEND\nfile work/new/x.md <<<END\nx\nEND\nevidence {"id":"E-1","claim":"c","status":"bogus","artifact":"x"}\n');
  assert.equal(r.status, 2);
  assert.equal(fs.readFileSync(path.join(run, 'verification', 'ac-matrix.md'), 'utf8'), 'OLD\n');
  assert.ok(!fs.existsSync(path.join(run, 'work')), 'the new file and the folders made for it are gone');
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8'), S0_LINE);
});

test('a file block render-checks only prose a person reads, never JSON or code (plan 085 S5 review)', T, () => {
  const run = batchRun();
  const ok = batchCall(run, 'file work/data.json <<<END\n{"slot": "{value}", "n": {"a": 1}}\nEND\nfile work/x.ts <<<END\nconst s = `{name}`;\nEND\nstep {"step":"S1","result":"r"}\n');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  const mdRun = batchRun();
  const md = batchCall(mdRun, 'file sheets/s.md <<<END\n- The cause is {the cause}.\nEND\nstep {"step":"S1","result":"r"}\n');
  assert.equal(md.status, 1, 'a sheet keeps its render check (exit 1, nothing appended)');
  assert.ok(!fs.existsSync(path.join(mdRun, 'sheets')), 'and the sheet it refused is not left behind');
});

test('append keeps a trailing comment on a rewritten key and never moves a closed run off next: END', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), SYNCED.replace('next: S0.5\n', 'next: S0.5          # the step a resumed session starts at\n'));
  append(run, 'step', { step: 'S1', result: 'r', next: 'S2' });
  assert.match(stateOf(run), /^next: "S2"          # the step a resumed session starts at$/m);
  const closed = runDir();
  fs.writeFileSync(path.join(closed, 'state.yaml'), SYNCED.replace('status: active', 'status: done').replace('next: S0.5', 'next: END'));
  append(closed, 'step', { step: 'G-LEARN', result: 'r', next: 'S3' });
  assert.match(stateOf(closed), /^next: END$/m);
  assert.deepEqual(validateRun(closed), []);
  assert.deepEqual(fs.readdirSync(closed).filter((f) => f.endsWith('.tmp')), []);
});

test('append without a state.yaml writes no state, and a state.yaml it cannot parse is left as it was', T, () => {
  const bare = runDir();
  append(bare, 'step', { step: 'S1', result: 'r', next: 'S2' });
  assert.equal(fs.existsSync(path.join(bare, 'state.yaml')), false);
  const run = runDir(); const broken = 'playbook: [unclosed\n'; fs.writeFileSync(path.join(run, 'state.yaml'), broken);
  const r = cli('append', run, 'step', JSON.stringify({ step: 'S1', result: 'r', next: 'S2' }));
  assert.equal(r.status, 0);
  assert.match(r.stderr, /state\.yaml not updated/);
  assert.equal(stateOf(run), broken);
  assert.equal(lines(run).length, 1);
});

// Complete and current artifacts (run contract §4): a 2026-11-07 run passed validate while evidence/final.md cited a
// verification/ac-matrix.md that was never written, and its state and handoff lagged the ledger by an hour.
const write = (run, rel, text) => { fs.mkdirSync(path.dirname(path.join(run, rel)), { recursive: true }); fs.writeFileSync(path.join(run, rel), text); };

test('validateRun reports an evidence line whose artifact is missing or empty', T, () => {
  const run = runDir(); write(run, 'state.yaml', STATE);
  write(run, 'evidence/empty.md', '');
  append(run, 'evidence', { id: 'E-1', claim: 'c', status: 'confirmed', artifact: 'evidence/gone.md' });
  append(run, 'evidence', { id: 'E-2', claim: 'c', status: 'confirmed', artifact: 'evidence/empty.md' });
  const errs = validateRun(run).join('\n');
  assert.match(errs, /evidence E-1 cites evidence\/gone\.md, which does not exist/);
  assert.match(errs, /evidence E-2 cites evidence\/empty\.md, which is empty/);
});

test('validateRun reports a run file a record cites that does not exist; a sheet or a negated citation is not a record', T, () => {
  const run = runDir(); write(run, 'state.yaml', STATE);
  write(run, 'evidence/final.md', '| AC matrix | verification/ac-matrix.md | 3/3 confirmed |\n- e2e: no verification/e2e.md\n- regression: evidence/r.txt, runs evidence/run-1..3.txt and evidence/run-{1,2}.txt\n- Not run: verification/visual.md\n- Left: write verification/later.md, verification/later2.md; see report.md\n');
  write(run, 'evidence/r.txt', 'green 3/3');
  write(run, 'sheets/go-ahead.md', 'The matrix will be in verification/later.md.\n');
  append(run, 'evidence', { id: 'E-S20', claim: 'c', status: 'confirmed', artifact: 'evidence/final.md' });
  const errs = validateRun(run);
  assert.deepEqual(errs, ['evidence/final.md:1: cites verification/ac-matrix.md, which does not exist under the run; write it or correct the record']);
});

test('validateRun reports an open run whose state.yaml is older than its newest ledger line; a closed run is not checked', T, () => {
  const run = runDir(); write(run, 'state.yaml', SYNCED);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), JSON.stringify({ ts: '2026-11-06T11:00:00.000Z', kind: 'step', step: 'S1', result: 'r' }) + '\n');
  assert.match(validateRun(run).join('\n'), /state\.yaml: updated 2026-11-06T10:00:00Z is older than the newest ledger line \(2026-11-06T11:00:00\.000Z\)/);
  write(run, 'state.yaml', SYNCED.replace('status: active', 'status: done').replace('next: S0.5', 'next: END'));
  assert.deepEqual(validateRun(run), []);
});

test('append derives handoff.do_not_redo from the ledger: steps and passing gates, never the step next names', T, () => {
  const run = runDir();
  write(run, 'state.yaml', SYNCED.replace('playbook: bug-resolution', 'playbook: ticket-tester').replace('handoff:\n  resume_at: ~\n', 'handoff:\n  resume_at: ~\n  do_not_redo: [S1]          # step and gate IDs done\n')); // a bug-resolution G2 pass needs G1's (plan 056)
  append(run, 'step', { step: 'S1', result: 'r', next: 'S2' });
  write(run, 'evidence/E-1.md', 'probe green');
  append(run, 'evidence', { id: 'E-1', claim: 'c', status: 'confirmed', artifact: 'evidence/E-1.md' });
  append(run, 'gate', { id: 'G-PRE', result: 'pass', evidence: 'E-1' });
  append(run, 'gate', { id: 'G2', result: 'waiting', evidence: 'E-1' });
  append(run, 'step', { step: 'S2', result: 'partial', next: 'S2' });
  append(run, 'step', { step: 'S3, odd', result: 'r', next: 'S4' });
  assert.match(stateOf(run), /^ {2}do_not_redo: \[S1, G-PRE, S2, "S3, odd"\]          # step and gate IDs done$/m);
  append(run, 'gate', { id: 'G2', result: 'pass', evidence: 'E-1', next: 'S4' });
  append(run, 'step', { step: 'S2', result: 'done', next: 'S4' });
  assert.match(stateOf(run), /^ {2}do_not_redo: \[S1, G-PRE, G2, S2, "S3, odd"\]/m, 'waiting to pass and a step logged twice cut nothing');
  append(run, 'step', { step: 'S1', result: 'attempt 2', loop: 'repro 2/9', next: 'S4' });
  assert.match(stateOf(run), /^ {2}do_not_redo: \[S1, G-PRE, G2, S2, "S3, odd"\]/m, 'a loop count is attempts within a step, not a way back');
  append(run, 'step', { step: 'S2', result: 'back to S2 after a failed gate', back: true, loop: 'fix 1/2', next: 'S3, odd' });
  assert.match(stateOf(run), /^ {2}do_not_redo: \[S1, G-PRE, G2, S2\]/m, 'a loop back to S2 makes what ran after it to do again; G2, first seen before S2, stays');
  append(run, 'step', { step: '31', result: 'r', next: 'S\tx' });
  assert.match(stateOf(run), /^ {2}do_not_redo: \[S1, G-PRE, G2, S2, "31"\]/m, 'a numeric id is quoted, a control character in next does not stop the sync');
  append(run, 'step', { step: 'a]b', result: 'r', next: 'S9' });
  append(run, 'step', { step: 'S9x', result: 'r', next: 'S9' });
  assert.match(stateOf(run), /^ {2}do_not_redo: \[S1, G-PRE, G2, S2, "31", "a\]b", S9x\]/m, 'a quoted id holding ] still lets the list update');
  assert.deepEqual(validateRun(run).filter((e) => !/does not exist|is empty/.test(e)), []);
  assert.deepEqual(checkEntry('step', { step: 'S9', result: 'r', loop: 'repro 9/9' }), [], 'the contract\'s loop form stays valid');
  assert.match(entryWarnings('step', { step: 'S2', result: 'r', back: 'yes' }).join(), /back must be true or false/);
  assert.deepEqual(checkEntry('step', { step: 'S2', result: 'r', back: 'yes' }), [], 'a report since plan 085 D13, not an error');
});

test('a record line with "pending", "skipped" or "left" in another cell still cites its file', T, () => {
  const run = runDir(); write(run, 'state.yaml', STATE);
  write(run, 'evidence/final.md', '| AC matrix | verification/ac-matrix.md | 3/4 confirmed, 1 probable: manual check pending |\n| Full suite | evidence/suite.txt | 700 passed, 1 skipped |\n- the left panel: evidence/panel.png\n- e2e: not run (no env); regression: evidence/r2.txt green\n');
  append(run, 'evidence', { id: 'E-S20', claim: 'c', status: 'confirmed', artifact: 'evidence/final.md' });
  const errs = validateRun(run).join('\n');
  for (const f of ['verification/ac-matrix.md', 'evidence/suite.txt', 'evidence/panel.png', 'evidence/r2.txt']) assert.match(errs, new RegExp(`cites ${f.replace('.', '\\.')}, which does not exist`));
});

// Plan 039: a run reduced after its ticket merged (state `pruned`) no longer holds the files its evidence cites.
test('validateRun skips the cited-file checks of evidence and gates on a pruned run', T, () => {
  const run = runDir(); write(run, 'state.yaml', STATE);
  append(run, 'evidence', { id: 'E-1', claim: 'c', status: 'confirmed', artifact: 'evidence/gone.md' });
  append(run, 'gate', { id: 'G3', result: 'pass', evidence: 'E-1, evidence/review/round-1.md' });
  assert.match(validateRun(run).join('\n'), /evidence E-1 cites evidence\/gone\.md, which does not exist/);
  assert.match(validateRun(run).join('\n'), /gate G3 passes citing evidence\/review\/round-1\.md, which does not exist/);
  write(run, 'state.yaml', `${stateOf(run).trimEnd()}\npruned: "2026-11-10"\n`);
  assert.doesNotMatch(validateRun(run).join('\n'), /does not exist/);
});

// Plan 051 slice 1: a G4 pass on a bug-resolution run is refused while final.md does not show G1's reproduction green at HEAD,
// unless the gate line carries repro_open (the item the owner must decide).
// G4 compares the block with the real HEAD of each repository's worktree in state.yaml: one local git repository here.
const gitIn = (cwd, ...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-C', cwd, ...a], { encoding: 'utf8', windowsHide: true });
const G4_WT = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-ledger-wt-'));
after(() => fs.rmSync(G4_WT, { recursive: true, force: true }));
gitIn(G4_WT, 'init', '-q'); gitIn(G4_WT, 'commit', '-q', '--allow-empty', '-m', 'one');
const G4_HEAD = gitIn(G4_WT, 'rev-parse', 'HEAD').stdout.trim().slice(0, 12);
const G4_STATE = STATE.replace('"C:/w/fe-x-1"', `"${G4_WT.replace(/\\/g, '/')}"`);
const VERIFY_ROWS = (regression = "| Regression test | npx jest src/cart/cart.test.tsx | pass | red at the base bbbbbbbbbbbb (1/1, G1's assertion); 3/3 green at HEAD | n/a |", lint = '| Lint | lint | pass | exit 0 | none |') => [
  `<!-- verify:begin repo=fe head=${G4_HEAD} -->`, '| Check | Command | Status | Result | vs baseline |', '|---|---|---|---|---|', regression,
  '| Related tests | npx jest | pass | exit 0 | none |', '| Module tests | none | not run: no test-runner configuration above the changed files |  |  |', '| Type check | tsc | pass | exit 0 | none |', lint, '| Build | none | not run: no build_cmd bound and no default found |  |  |',
  `| Full suite | npx jest | pass | at ${G4_HEAD}: exit 0 | none |`, '<!-- verify:end -->', ''].join('\n');
const G4_FILES = {
  'evidence/G1.md': '# G1 K-1\n- Test: evidence/repro/cart.repro.test.tsx; beside the code at src/cart/cart.repro.test.tsx; command as bound: npx jest\n- Status: red\n',
  // The block verify.mjs writes (plan 073 slice 3): G4 reads its rows, then the reproduction's line.
  'evidence/final.md': VERIFY_ROWS(),
};
const G4_BATCH = [
  'evidence {"id":"E-S20","claim":"final verification","status":"confirmed","artifact":"evidence/final.md","kind":"check"}',
  'gate {"id":"G4","result":"pass","evidence":"E-S20","progress":"G4 passed"}',
].join('\n');
const g4Run = (state, files) => {
  const run = runDir(); write(run, 'state.yaml', state);
  for (const [rel, text] of Object.entries(files)) write(run, rel, text);
  return run;
};
const batchCli = (run, text) => spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-'], { input: text, encoding: 'utf8' });
// A red reproduction: its Regression row fails, every other row of the block is clean.
const RED_FINAL = { ...G4_FILES, 'evidence/final.md': `${VERIFY_ROWS('| Regression test | npx jest src/cart/cart.test.tsx | fail | red at the base bbbbbbbbbbbb (1/1); 0/3 green at HEAD | n/a |')}The reproduction cart.repro.test.tsx stays red at HEAD.\n` };

test('append refuses a G4 pass on a bug-resolution run whose final.md shows G1 red or not at all, names both ways out and writes nothing', T, () => {
  const run = g4Run(STATE, RED_FINAL);
  const r = batchCli(run, G4_BATCH);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /G4 pass refused/);
  assert.match(r.stderr, /reads red at HEAD/);
  assert.match(r.stderr, /fix the record, or add repro_open/);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false, 'the evidence line of the same batch is not written either');
  const silent = batchCli(g4Run(STATE, { ...G4_FILES, 'evidence/final.md': 'All green.\n' }), G4_BATCH);
  assert.equal(silent.status, 2);
  assert.match(silent.stderr, /does not show the reproduction of G1/);
});

test('append accepts a G4 pass with a non-empty repro_open, but not an empty one', T, () => {
  const withOpen = G4_BATCH.replace('"progress"', '"repro_open":"G1 stays red on an oracle the fix does not meet; owner decides","progress"');
  const run = g4Run(G4_STATE, { ...RED_FINAL, ...G4_PROOF }); // a reviewed run: repro_open never covers the review (plan 076)
  assert.equal(batchCli(run, G4_REVIEW()).status, 0);
  const ok = batchCli(run, withOpen);
  assert.equal(ok.status, 0, ok.stderr);
  const empty = G4_BATCH.replace('"progress"', '"repro_open":"  ","progress"');
  assert.equal(batchCli(g4Run(G4_STATE, RED_FINAL), empty).status, 2);
});

test('repro_open covers the reproduction only: a failing tool row, a missing block or a moved HEAD still refuses the G4 pass', T, () => {
  const withOpen = G4_BATCH.replace('"progress"', '"repro_open":"G1 stays red; owner decides","progress"');
  const lint = batchCli(g4Run(G4_STATE, { ...RED_FINAL, 'evidence/final.md': VERIFY_ROWS(undefined, '| Lint | lint | fail | exit 1, 1 failing | new: lint: src/a.ts: no-var |') }), withOpen);
  assert.equal(lint.status, 2);
  assert.match(lint.stderr, /Lint \(fe\) failed/);
  const prose = batchCli(g4Run(G4_STATE, { ...G4_FILES, 'evidence/final.md': 'The reproduction stays red.\n' }), withOpen);
  assert.equal(prose.status, 2);
  assert.match(prose.stderr, /no block written by verify\.mjs/);
  const moved = batchCli(g4Run(STATE, RED_FINAL), withOpen);
  assert.equal(moved.status, 2);
  assert.match(moved.stderr, /cannot read HEAD in C:\/w\/fe-x-1/);
});

// Plan 076: G4 is also a proof gate. The proof records of a clean bug run: its criterion maps to the regression row,
// no user-facing UI, and an independent review of the HEAD that ships.
const G4_PROOF = {
  'intake.md': '# K-1\n\n| ID | Kind | Quote | Source |\n|---|---|---|---|\n| AC-1 | AC | "the cart shows 4" | description |\n',
  'verification/ac-matrix.md': '| ID | Expected | Method | Evidence | Status |\n|---|---|---|---|---|\n| AC-1 | the cart shows 4 | regression 3/3 (src/cart/cart.test.tsx) | E-AC-1 | confirmed |\n',
  'verification/design-parity.md': '# Design parity: K-1\nUser-facing UI: no (a pricing rule)\n',
};
const G4_REVIEW = () => `review {"round":1,"critical":0,"high":0,"medium":0,"low":0,"result":"clean","head":"${gitIn(G4_WT, 'rev-parse', 'HEAD').stdout.trim()}"}`;

test('a G4 pass on a bug-resolution run is refused while the proof bars fail, unless the line carries open or repro_open', T, () => {
  const r = batchCli(g4Run(G4_STATE, G4_FILES), G4_BATCH);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /gate G4 pass refused: the proof bars are not met at the shipping SHA \(checks\.mjs proof\)/);
  assert.match(r.stderr, /ac: /);
  // open covers what the owner decides at ship (an unmet criterion, a design row), never a missing review (final review F1).
  const withOpen = G4_BATCH.replace('"progress"', '"open":"AC-1 has no matrix row; owner decides at ship","progress"');
  const unreviewed = batchCli(g4Run(G4_STATE, G4_FILES), withOpen);
  assert.equal(unreviewed.status, 2, 'open does not cover the review');
  assert.match(unreviewed.stderr, /review: no review line/);
  const noMatrix = { 'intake.md': G4_PROOF['intake.md'], 'verification/design-parity.md': G4_PROOF['verification/design-parity.md'] };
  const reviewed = (files) => { const run = g4Run(G4_STATE, files); assert.equal(batchCli(run, G4_REVIEW()).status, 0); return run; };
  const ok = batchCli(reviewed({ ...G4_FILES, ...noMatrix }), withOpen);
  assert.equal(ok.status, 0, `open names the unmet criterion: ${ok.stderr}`);
  const repro = G4_BATCH.replace('"progress"', '"repro_open":"G1 stays red; owner decides","progress"');
  const red = batchCli(reviewed({ ...RED_FINAL, ...G4_PROOF }), repro);
  assert.equal(red.status, 0, `repro_open names the open reproduction, which also leaves its criterion unproven: ${red.stderr}`);
});

test('a ticket-tester G-AC pass is refused while ac or design fails, unless the line names what stays open', T, () => {
  const TT_STATE = G4_STATE.replace('playbook: bug-resolution', 'playbook: ticket-tester');
  const line = 'gate {"id":"G-AC","result":"pass","evidence":"E-G-AC"}';
  const r = batchCli(g4Run(TT_STATE, {}), line);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /gate G-AC pass refused: the proof bars are not met/);
  assert.equal(batchCli(g4Run(TT_STATE, {}), line.replace('}', ',"open":"AC-1 not run: no UI runner; on the final sheet"}')).status, 0);
  assert.equal(batchCli(g4Run(TT_STATE, {}), 'gate {"id":"G-AC","result":"fail","evidence":"E-G-AC","summary":"not met"}').status, 0, 'a fail result');
});

test('append accepts the G4 pass of a record that shows G1 green, and other gates, results and playbooks are untouched', T, () => {
  const proved = g4Run(G4_STATE, { ...G4_FILES, ...G4_PROOF });
  assert.equal(batchCli(proved, G4_REVIEW()).status, 0);
  const clean = batchCli(proved, G4_BATCH);
  assert.equal(clean.status, 0, clean.stderr);
  const bare = g4Run(STATE, {}); // no record at all
  assert.equal(batchCli(bare, 'gate {"id":"G3","result":"pass","evidence":"E-S1"}').status, 0, 'another gate');
  assert.equal(batchCli(bare, 'gate {"id":"G4","result":"fail","evidence":"E-S1","summary":"not met"}').status, 0, 'a fail result');
  assert.equal(batchCli(bare, 'gate {"id":"G4","result":"waiting","evidence":"E-S1"}').status, 0, 'a waiting result');
  assert.equal(batchCli(g4Run(STATE.replace('playbook: bug-resolution', 'playbook: ticket-tester'), RED_FINAL), G4_BATCH).status, 0, 'another playbook');
  assert.equal(batchCli(runDir(), 'gate {"id":"G4","result":"pass","evidence":"E-S1"}').status, 0, 'no state.yaml');
});

// Plan 056 slice 1a: a G1 pass on a bug-resolution run is refused while `checks.mjs g1` fails, and a G2 pass without a G1
// pass or the owner's own answer on G-REPRO. The fixtures are evals/bug-resolution/fixtures/fidelity/.
const FIDELITY = path.resolve(import.meta.dirname, '..', '..', 'evals', 'bug-resolution', 'fixtures', 'fidelity');
const fidelityRun = (name, state = STATE) => {
  const run = runDir(); fs.cpSync(path.join(FIDELITY, name), run, { recursive: true }); write(run, 'state.yaml', state);
  // The fidelity judge's verdicts (step 10): every STEP and OBS item of the fixture performed.
  const ids = fs.readFileSync(path.join(run, 'intake.md'), 'utf8').split('\n').map((l) => l.match(/^\| ((?:STEP|OBS)-\d+) \|/)?.[1]).filter(Boolean);
  fs.mkdirSync(path.join(run, 'subagents'), { recursive: true });
  write(run, 'subagents/fidelity-judge.md', ids.map((id) => `- ${id}: performed; ticket "q"; spec "s"\n`).join(''));
  return run;
};
const G1_BATCH = [
  'evidence {"id":"E-G1","claim":"repro red 3/3","status":"confirmed","artifact":"evidence/G1.md","kind":"reproduction"}',
  'gate {"id":"G1","result":"pass","evidence":"E-G1","progress":"G1 passed"}',
].join('\n');
const G2_PASS = 'gate {"id":"G2","result":"pass","evidence":"E-G1","progress":"G2 passed"}';

test('append refuses a G1 pass on a bug-resolution run whose coverage fails checks.mjs g1, and writes nothing', T, () => {
  const run = fidelityRun('wrong-screen');
  const before = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8');
  const r = batchCli(run, G1_BATCH);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /G1 pass refused/);
  assert.match(r.stderr, /STEP-3 .*no row/);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8'), before, 'the evidence line of the same batch is not written either');
  assert.equal(batchCli(fidelityRun('faithful-exact'), G1_BATCH).status, 0);
  assert.equal(batchCli(fidelityRun('wrong-screen', STATE.replace('playbook: bug-resolution', 'playbook: ticket-tester')), G1_BATCH).status, 0, 'another playbook');
  assert.equal(batchCli(fidelityRun('wrong-screen'), 'gate {"id":"G1","result":"fail","evidence":"E-S1","summary":"not met"}').status, 0, 'a fail result');
});

test('append takes a G1 pass with coverage and no fidelity-judge file, and prints a judge\'s open verdict as a note (plan 076)', T, () => {
  const bare = fidelityRun('faithful-exact');
  fs.rmSync(path.join(bare, 'subagents', 'fidelity-judge.md'));
  assert.equal(batchCli(bare, G1_BATCH).status, 0, 'the judge is optional');
  const flagged = fidelityRun('faithful-exact');
  write(flagged, 'subagents/fidelity-judge.md', fs.readFileSync(path.join(flagged, 'subagents', 'fidelity-judge.md'), 'utf8').replace('- OBS-1: performed', '- OBS-1: not performed'));
  const r = batchCli(flagged, G1_BATCH);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^note: g1: fidelity judge: OBS-1 not performed/m);
});

test('append refuses a G2 pass without a G1 pass or the owner\'s own answer on G-REPRO; an assumed answer is not one, a standing one is', T, () => {
  const run = fidelityRun('faithful-exact');
  const bare = batchCli(run, G2_PASS);
  assert.equal(bare.status, 2);
  assert.match(bare.stderr, /G2 pass refused/);
  assert.equal(batchCli(run, `${G1_BATCH}\n${G2_PASS}`).status, 0, 'the G1 pass of the same batch');
  const later = fidelityRun('faithful-exact');
  assert.equal(batchCli(later, G1_BATCH).status, 0);
  assert.equal(batchCli(later, G2_PASS).status, 0, 'a G1 pass already in the ledger');
  const standing = fidelityRun('wrong-screen');
  assert.equal(batchCli(standing, `answer {"sheet":"repro","item":"1","verbatim":"--hyper","standing":true,"assumed":true,"option":"B"}\n${G2_PASS}`).status, 2);
  const owner = fidelityRun('wrong-screen');
  assert.equal(batchCli(owner, `answer {"sheet":"repro","item":"1","verbatim":"B, accept the static diagnosis"}\n${G2_PASS}`).status, 0);
  // An evaluation's standing paragraph answers in a run without hyper (faithful-exact has no hyper line, and no G1 pass yet);
  // in a hyper run (wrong-screen holds the mode line) every standing line is the mode's (review round 2).
  assert.equal(batchCli(fidelityRun('faithful-exact'), `answer {"sheet":"repro","item":"1","verbatim":"standing paragraph: B","standing":true}\n${G2_PASS}`).status, 0, 'an evaluation run\'s standing answer');
  assert.equal(batchCli(fidelityRun('wrong-screen'), `answer {"sheet":"repro","item":"1","verbatim":"standing paragraph: B","standing":true}\n${G2_PASS}`).status, 2, 'a standing line in a hyper run');
  // Review of plan 056: hyper's own pass of G-REPRO (standing, the mode's words, not assumed) is not the owner's either.
  const hyper = 'answer {"sheet":"hyper","item":"mode","verbatim":"fix it, modo hyper","standing":true}';
  assert.equal(batchCli(fidelityRun('wrong-screen'), `${hyper}\nanswer {"sheet":"repro","item":"1","verbatim":"fix it, modo hyper","standing":true}\n${G2_PASS}`).status, 2, 'the mode line\'s words');
  assert.equal(batchCli(fidelityRun('wrong-screen'), `answer {"sheet":"repro","item":"1","verbatim":"--hyper","standing":true}\n${G2_PASS}`).status, 2, 'the flag');
  assert.equal(batchCli(fidelityRun('wrong-screen', STATE.replace('playbook: bug-resolution', 'playbook: ticket-tester')), G2_PASS).status, 0, 'another playbook');
});

// Plan 051 slice 3: append keeps the books it used to leave to calls of their own.
const EV = 'evidence {"id":"E-S1","claim":"a read","status":"confirmed","artifact":"evidence/E-S1.md"}\n';
const run3 = (state = STATE) => g4Run(state, { 'evidence/E-S1.md': 'a read\n' });
const checkCli = (run, file, ...more) => spawnSync(process.execPath, [SCRIPT, 'append', run, '--batch', '-', '--check', file, ...more], { input: EV, encoding: 'utf8' });

test('append prints a validate line and a budget line, and exits 0 (plan 051)', T, () => {
  const run = run3();
  const r = batchCli(run, EV);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^appended 1 entries \(evidence\)/m);
  assert.match(r.stdout, /^validate: valid$/m);
  assert.match(r.stdout, /^budget: elapsed_min \d+ · stop_at_min ~$/m);
  const one = cli('append', run, 'step', '{"step":"S2","result":"ok"}');
  assert.equal(one.status, 0);
  assert.match(one.stdout, /^appended step at /m);
  assert.match(one.stdout, /^validate: valid$/m);
  assert.match(one.stdout, /^budget: elapsed_min \d+ · stop_at_min ~$/m);
});

test('append exits 0 with the validate problems printed when the lines were written, so a retry never duplicates them (plan 051)', T, () => {
  const run = run3();
  const r = batchCli(run, EV.replace('E-S1.md', 'missing.md'));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^validate: [1-9]\d* problem\(s\)$/m);
  assert.match(r.stdout, /ledger\.jsonl:1: evidence E-S1 cites evidence\/missing\.md, which does not exist under the run/);
  assert.equal(lines(run).length, 1);
});

test('the budget line says when the stop is reached, still with exit 0 (plan 051)', T, () => {
  const run = run3(STATE.replace('stop_at_min: ~', 'stop_at_min: 0'));
  const r = batchCli(run, EV);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^budget: elapsed_min \d+ · stop_at_min 0 · over the stop \(X-BUDGET\)$/m);
});

test('a refused append prints no validate or budget line (plan 051)', T, () => {
  const run = run3();
  const r = batchCli(run, 'evidence {"id":"E-S1"}\n');
  assert.equal(r.status, 2);
  assert.doesNotMatch(r.stdout, /validate:|budget:/);
});

// Plan 076 slice 6 (GE-01): the label check grades a line's form, not an outcome, so it reports and never refuses the
// batch; the render check (a placeholder, a credential) still refuses, since what the owner reads must be rendered.
test('append --check on a file with an unlabelled fact line appends and reports the line (plan 076)', T, () => {
  const run = run3();
  const f = path.join(path.dirname(run), 'sheet.md');
  fs.writeFileSync(f, '# Sheet\n\nThe fix is pushed to origin.\n');
  const r = checkCli(run, f);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^label: sheet\.md line 3: .*The fix is pushed to origin\./m);
  assert.equal(lines(run).length, 1);
});

test('append --check on a file that fails the render check appends nothing and exits 1 (plan 051, kept by plan 076)', T, () => {
  const run = run3();
  const f = path.join(path.dirname(run), 'sheet.md');
  fs.writeFileSync(f, '# Sheet\n\n- Result: {fill in the result} (confirmed, E-S1)\n');
  const r = checkCli(run, f);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /sheet\.md line 3: unfilled placeholder/);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false);
});

test('append --check on a clean file appends with no label line, and a label may cite a line of the same append; a second file with an unlabelled line is reported, not refused (plan 076)', T, () => {
  const run = run3();
  const dir = path.dirname(run);
  const good = path.join(dir, 'good.md'); const bad = path.join(dir, 'bad.md');
  fs.writeFileSync(good, '# Sheet\n\nThe read is on file (confirmed, E-S1).\n');
  fs.writeFileSync(bad, '# Sheet\n\nThe fix is pushed to origin.\n');
  const r = checkCli(run, good);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^validate: valid$/m);
  assert.doesNotMatch(r.stdout, /^label:/m);
  assert.equal(lines(run).length, 1);
  const both = checkCli(run, good, '--check', bad);
  assert.equal(both.status, 0, both.stderr);
  assert.match(both.stdout, /^label: bad\.md line 3:/m);
  assert.doesNotMatch(both.stdout, /^label: good\.md/m);
  assert.equal(lines(run).length, 2);
});

// Run lock as a warning (plan 052 slice 3, D3 relaxed): two sessions driving one run collide (8 runs in the 2026-11 audit).
// The lines are always written and the exit code is unchanged; append only says so, once, on stdout.
const WARN = /^warning: another session \(([^)]*)\) wrote to this run (\d+) min ago; two sessions driving one run collide \(plan 052\)\. Continue only if that session stopped, and add takeover: true to your next line\.$/m;
const seed = (run, minutesAgo, session) => fs.writeFileSync(path.join(run, 'ledger.jsonl'),
  `${JSON.stringify({ ts: new Date(Date.now() - minutesAgo * 60000).toISOString(), kind: 'step', step: 'S1', result: 'done', session })}\n`);
const envCli = (session, args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', windowsHide: true, input, env: { ...process.env, CLAUDE_CODE_SESSION_ID: session } });

test('append warns, and still writes, when another session wrote to the run less than 30 minutes ago', T, () => {
  const run = runDir();
  seed(run, 12, 'aaaaaaaa-1111-2222');
  const r = envCli('bbbbbbbb-3333', ['append', run, 'step', '{"step":"S2","result":"done"}']);
  assert.equal(r.status, 0, r.stderr);
  const m = r.stdout.match(WARN);
  assert.ok(m, r.stdout);
  assert.equal(m[1], 'aaaaaaaa');
  assert.equal(m[2], '12');
  assert.equal(r.stdout.match(new RegExp(WARN.source, 'gm')).length, 1, 'one line');
  assert.equal(lines(run).length, 2, 'the line is written');
});

test('append --batch warns the same way', T, () => {
  const run = runDir();
  seed(run, 5, 'aaaaaaaa-1111');
  const r = envCli('bbbbbbbb-3333', ['append', run, '--batch', '-'], 'step {"step":"S2","result":"done"}\nstep {"step":"S3","result":"done"}\n');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, WARN);
  assert.equal(lines(run).length, 3);
});

test('no warning: same session, an older line, takeover: true, or no session known', T, () => {
  const quiet = (minutesAgo, prior, session, args, input) => {
    const run = runDir(); seed(run, minutesAgo, prior);
    const r = envCli(session, args(run), input);
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /^warning: another session/m);
  };
  const one = (json) => (run) => ['append', run, 'step', json];
  quiet(5, 'aaaaaaaa', 'aaaaaaaa', one('{"step":"S2","result":"done"}'));
  quiet(31, 'aaaaaaaa', 'bbbbbbbb', one('{"step":"S2","result":"done"}'));
  quiet(5, 'aaaaaaaa', 'bbbbbbbb', one('{"step":"S2","result":"taken over","takeover":true}'));
  quiet(5, 'aaaaaaaa', 'bbbbbbbb', (run) => ['append', run, '--batch', '-'], 'step {"step":"S2","result":"taken over","takeover":true}\nstep {"step":"S3","result":"done"}\n');
  quiet(5, 'aaaaaaaa', '', one('{"step":"S2","result":"done"}'));
});

// Plan 083 S4: a record still citing a refuted evidence ID is a warning on validate and on every append, never a refusal.
test('plan 083 S4: validate and append warn on a record citing a refuted ID, unchanged since', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  fs.mkdirSync(path.join(run, 'verification'));
  const matrix = path.join(run, 'verification', 'ac-matrix.md');
  fs.writeFileSync(matrix, '| AC-2 | the save races the reload | E-S7 |\n');
  const old = new Date(Date.now() - 3600e3); fs.utimesSync(matrix, old, old);
  append(run, 'evidence', { id: 'E-S7', claim: 'a race', status: 'probable', artifact: 'digest: race' });
  let r = cli('validate', run);
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stdout, /refuted at/, 'no warning while the ID stands');
  append(run, 'evidence', { id: 'E-S7', claim: 'no race in 10 runs', status: 'refuted', artifact: 'digest: ten green runs' });
  r = cli('validate', run);
  assert.equal(r.status, 0, 'a warning never fails validate');
  assert.match(r.stdout, /verification\/ac-matrix\.md cites E-S7, refuted at .* unchanged since/);
  r = cli('append', run, 'step', JSON.stringify({ step: 'S8', result: 'ok' }));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /ac-matrix\.md cites E-S7, refuted at/);
  fs.writeFileSync(matrix, '| AC-2 | the race was refuted by ten green runs | E-S7 |\n'); // the correction line
  r = cli('validate', run);
  assert.doesNotMatch(r.stdout, /refuted at/, 'a record changed since the refutation is not stale');
});

test('a long name with ~<digit> that is no 8.3 short name is written (plan 085 S5 review 3)', T, () => {
  const run = batchRun();
  assert.equal(batchCall(run, 'file work/v~2-notes.md <<<END\nnotes\nEND\nstep {"step":"S1","result":"r"}\n').status, 0);
  assert.equal(fs.readFileSync(path.join(run, 'work', 'v~2-notes.md'), 'utf8').trim(), 'notes');
});
