// Offline tests for tools/run-state/ledger.mjs (run contract §4): append, has, validate, and the real state.yaml template.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KINDS, checkEntry, append, has, validateRun } from './ledger.mjs';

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
  assert.deepEqual(Object.keys(KINDS).sort(), ['answer', 'baseline', 'evidence', 'gate', 'learning', 'process', 'review', 'side_effect', 'step'].sort());
  assert.deepEqual(KINDS.side_effect.required, ['action', 'target', 'host_id']);
  assert.deepEqual(KINDS.answer.required, ['sheet', 'item', 'verbatim']);
  assert.deepEqual(KINDS.gate.required, ['id', 'result', 'evidence']);
});

test('checkEntry names missing fields, bad enums, a caller ts and a credential-shaped value', T, () => {
  assert.deepEqual(checkEntry('side_effect', { action: 'pr-create', target: 'fe', host_id: 42 }), []);
  assert.match(checkEntry('side_effect', { action: 'push', target: 'fe' }).join(), /host_id/);
  assert.match(checkEntry('gate', { id: 'G2.8', result: 'maybe', evidence: 'E-1' }).join(), /result/);
  assert.match(checkEntry('nope', {}).join(), /unknown kind/);
  assert.match(checkEntry('step', { step: 'S1', result: 'done', ts: 'x' }).join(), /ts/);
  assert.match(checkEntry('baseline', { repo: 'fe', sha: 'a', file: 'f', failing: 'x', status: 'done' }).join(), /failing/);
  assert.match(checkEntry('answer', { sheet: 'sheet', item: '1', verbatim: 'Authorization: Bearer abcdefghijklmnop' }).join(), /credential/);
});

test('append adds ts and kind, writes one line per call, and keeps earlier lines', T, () => {
  const run = runDir();
  append(run, 'answer', { sheet: 'G2.8', item: 1, verbatim: 'A, but name it "x"\nsecond line' });
  append(run, 'side_effect', { action: 'push', target: 'fe', host_id: 'abc123' });
  const got = lines(run);
  assert.equal(got.length, 2);
  assert.equal(got[0].kind, 'answer');
  assert.match(got[0].ts, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(got[0].verbatim, 'A, but name it "x"\nsecond line', 'verbatim survives quotes and newlines');
  assert.equal(got[1].host_id, 'abc123');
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
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe' }).length, 0, 'no ledger means nothing done');
  append(run, 'side_effect', { action: 'push', target: 'fe', host_id: 'abc' });
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'fe' }).length, 1);
  assert.equal(has(run, 'side_effect', { action: 'push', target: 'bff' }).length, 0);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), 'not json\n');
  assert.throws(() => has(run, 'side_effect', { action: 'push', target: 'bff' }), /ledger\.jsonl:2/);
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
});

test('CLI: append, has exit codes, validate exit code with the line number', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE);
  const json = path.join(path.dirname(run), 'entry.json');
  fs.writeFileSync(json, JSON.stringify({ action: 'pr-create', target: 'fe', host_id: 12 }));
  let r = cli('append', run, 'side_effect', `@${json}`);
  assert.equal(r.status, 0, r.stderr);
  r = cli('append', run, 'step', '{"step":"S1","result":"done"}');
  assert.equal(r.status, 0, r.stderr);
  r = cli('has', run, '--kind', 'side_effect', '--action', 'pr-create', '--target', 'fe');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /12/, 'prints the host id');
  assert.equal(cli('has', run, '--kind', 'side_effect', '--action', 'pr-create', '--target', 'bff').status, 1);
  assert.equal(cli('append', run, 'gate', '{"id":"G1"}').status, 2);
  assert.equal(cli('validate', run).status, 0);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), '{"kind":"step"}\n');
  r = cli('validate', run);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ledger\.jsonl:3:/);
  assert.equal(cli('bogus').status, 2);
});
