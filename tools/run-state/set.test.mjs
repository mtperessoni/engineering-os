// Offline tests for `ledger.mjs set` and the `set` line of a batch (plan 064 slice 2): state.yaml keys ride on the step.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { applySets } from './state-set.mjs';
import { parse } from '../lib/yaml-subset.mjs';

const T = { timeout: 30000 };
const LEDGER = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const STATE = `playbook: bug-resolution
subject: x-1
run: r1
previous: ~
status: active                    # active | waiting-human
next: S0.5
route: ~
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
function run(state = STATE) {
  const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-set-')), 'bug-resolution-r1'); made.push(path.dirname(d));
  fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'state.yaml'), state);
  return d;
}
const cli = (...a) => spawnSync(process.execPath, [LEDGER, ...a], { encoding: 'utf8', windowsHide: true, timeout: 25000, input: a.includes('-') ? undefined : undefined });
const stateOf = (r) => parse(fs.readFileSync(path.join(r, 'state.yaml'), 'utf8'));

test('applySets replaces a scalar and keeps its comment, a number, ~ and a flow list', T, () => {
  const out = applySets(STATE, [{ key: 'status', value: 'waiting-human' }, { key: 'stop_at_min', value: '90' }, { key: 'route', value: 'M' }, { key: 'handoff.open', value: '["Q1","Q 2: x"]' }, { key: 'handoff.resume_at', value: 'S5' }]);
  assert.match(out, /^status: waiting-human {20}# active \| waiting-human$/m);
  const s = parse(out);
  assert.deepEqual([s.stop_at_min, s.route, s.handoff.open, s.handoff.resume_at], [90, 'M', ['Q1', 'Q 2: x'], 'S5']);
  assert.equal(parse(applySets(STATE, [{ key: 'route', value: 'null' }])).route, null);
});

test('applySets reaches a nested key, adds a new one under an existing map, and expands an object', T, () => {
  const s = parse(applySets(STATE, [{ key: 'repos.fe.worktree', value: 'D:/w/fe' }, { key: 'repos.fe.branch', value: 'fix/x-1' }, { key: 'handoff', value: '{"resume_at":"S7","open":["Q9"]}' }, { key: 'slice', value: '1/2' }]));
  assert.deepEqual([s.repos.fe.worktree, s.repos.fe.branch, s.handoff.resume_at, s.handoff.open, s.slice], ['D:/w/fe', 'fix/x-1', 'S7', ['Q9'], '1/2']);
});

test('applySets refuses the keys the ledger derives and a result that does not parse', T, () => {
  for (const key of ['elapsed_min', 'updated', 'next', 'progress', 'handoff.do_not_redo']) assert.throws(() => applySets(STATE, [{ key, value: '1' }]), /derived|ledger/, key);
  assert.throws(() => applySets(STATE, [{ key: 'handoff.open', value: '[["a"]]' }]), /scalar/);
  assert.throws(() => applySets(STATE, [{ key: 'nope.deep.er.key', value: '1' }]), /no such key|three levels/);
});

test('ledger.mjs set writes one key and prints it', T, () => {
  const r = run();
  const res = cli('set', r, 'status', 'waiting-human');
  assert.equal(res.status, 0, res.stderr);
  assert.equal(stateOf(r).status, 'waiting-human');
  assert.equal(cli('set', r, 'elapsed_min', '5').status, 2);
});

test('a set line rides in a batch with the step line, all or nothing', T, () => {
  const r = run();
  const batch = path.join(path.dirname(r), 'b.txt');
  fs.writeFileSync(batch, 'step {"step":"S1","result":"done","next":"S2"}\nset status "waiting-human"\nset handoff.open ["Q1"]\n');
  const ok = cli('append', r, '--batch', `@${batch}`);
  assert.equal(ok.status, 0, ok.stderr + ok.stdout);
  const s = stateOf(r);
  assert.deepEqual([s.status, s.handoff.open, s.next], ['waiting-human', ['Q1'], 'S2']);
  assert.equal(fs.readFileSync(path.join(r, 'ledger.jsonl'), 'utf8').trim().split('\n').length, 1);
  fs.writeFileSync(batch, 'step {"step":"S2","result":"done","next":"S3"}\nset elapsed_min 1\n');
  const bad = cli('append', r, '--batch', `@${batch}`);
  assert.equal(bad.status, 2);
  assert.equal(fs.readFileSync(path.join(r, 'ledger.jsonl'), 'utf8').trim().split('\n').length, 1, 'nothing appended');
  assert.equal(stateOf(r).next, 'S2');
});

test('a batch is validated whole before anything is written: a refused line or set leaves the ledger and state.yaml untouched', T, () => {
  const r = run();
  const batch = path.join(path.dirname(r), 'b2.txt');
  const ledgerFile = path.join(r, 'ledger.jsonl');
  const stateBefore = fs.readFileSync(path.join(r, 'state.yaml'), 'utf8');
  // a good set, then a malformed ledger line
  fs.writeFileSync(batch, 'set status "waiting-human"\nstep {"step":"S1","result":"done"}\nstep {"step":"S2"}\n');
  const badLine = cli('append', r, '--batch', `@${batch}`);
  assert.notEqual(badLine.status, 0);
  assert.equal(fs.existsSync(ledgerFile), false, 'no line written');
  assert.equal(fs.readFileSync(path.join(r, 'state.yaml'), 'utf8'), stateBefore, 'the good set is not applied either');
  // a good line, then a set that cannot apply (no such parent key)
  fs.writeFileSync(batch, 'step {"step":"S1","result":"done"}\nset status "waiting-human"\nset nope.deep "x"\n');
  const badSet = cli('append', r, '--batch', `@${batch}`);
  assert.notEqual(badSet.status, 0);
  assert.equal(fs.existsSync(ledgerFile), false, 'no line written');
  assert.equal(fs.readFileSync(path.join(r, 'state.yaml'), 'utf8'), stateBefore, 'no key set');
});

test('lines of a batch land in the order written, with times that never go back, whatever sits between them', T, () => {
  const r = run();
  const batch = path.join(path.dirname(r), 'b3.txt');
  fs.writeFileSync(batch, [1, 2, 3, 4, 5].map((n) => `step {"step":"S${n}","result":"done"}`).join('\nset status "waiting-human"\n') + '\n');
  assert.equal(cli('append', r, '--batch', `@${batch}`).status, 0);
  const rows = fs.readFileSync(path.join(r, 'ledger.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((x) => x.step), ['S1', 'S2', 'S3', 'S4', 'S5']);
  for (let i = 1; i < rows.length; i++) assert.ok(Date.parse(rows[i].ts) >= Date.parse(rows[i - 1].ts), 'ts does not go back');
});
