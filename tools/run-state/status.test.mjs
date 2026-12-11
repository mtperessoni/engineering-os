// Offline tests for plan 081 slice F5b (record-calls rank 4 and 5): the dispatch's `agent_id` on its step line, and the status
// every `ledger.mjs append` prints and `ledger.mjs open <run>` prints alone. Temp folders only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkEntry, entryWarnings, statusLines } from './ledger.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const iso = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
const cli = (input, ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', windowsHide: true, input });

function run(entries = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-status-'));
  made.push(root);
  const dir = path.join(root, 'feature-development-20261210-ab12');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'state.yaml'), `playbook: feature-development\nsubject: x-1\nrun: ${path.basename(dir)}\nprevious: ~\nstatus: active\nnext: S2\nroute: ~\nstarted: "${iso(30)}"\nelapsed_min: 0\nestimate_min: ~\nstop_at_min: ~\nrepos: {}\nhandoff: {}\n`);
  const all = [{ kind: 'step', step: 'S0.1', result: 'ok' }, { kind: 'gate', id: 'G1', result: 'pass', evidence: 'E-G1' }, ...entries];
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), all.map((e, i) => JSON.stringify({ ts: iso(20 - i), session: 's1', ...e })).join('\n') + '\n');
  return dir;
}

const DISPATCH = { step: 'S3', result: 'ok', agent: 'fix', brief: 'subagents/fix-brief.md', report: 'subagents/fix-report.md', agent_id: 'a1b2c3d4e5f60718' };

test('a dispatch step line carries agent_id, a non-empty id without whitespace, and only beside agent (a report since plan 085 D13)', T, () => {
  assert.deepEqual(entryWarnings('step', DISPATCH), []);
  assert.match(entryWarnings('step', { ...DISPATCH, agent_id: '' }).join(), /agent_id/);
  assert.match(entryWarnings('step', { ...DISPATCH, agent_id: 'two words' }).join(), /agent_id/);
  assert.match(entryWarnings('step', { ...DISPATCH, agent_id: 42 }).join(), /agent_id/);
  const { agent, ...noAgent } = DISPATCH;
  assert.match(entryWarnings('step', noAgent).join(), /agent_id.*agent|agent.*agent_id/);
});

test('has finds the dispatch line of a named agent, so resume reads its ID from the ledger and no -id.txt file is needed', T, () => {
  const dir = run([{ kind: 'step', ...DISPATCH }]);
  const r = cli('', 'has', dir, '--kind', 'step', '--agent', 'fix');
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout.trim().split('\n').pop()).agent_id, DISPATCH.agent_id);
});

test('statusLines: the open processes with pid and command, the last step and gate, and next', T, () => {
  const dir = run([
    { kind: 'process', pid: 4242, command: 'npm run dev', event: 'started' },
    { kind: 'process', pid: 4343, command: 'old server', event: 'started' },
    { kind: 'process', pid: 4343, command: 'old server', event: 'stopped' },
    { kind: 'step', step: 'S2', result: 'ok' },
  ]);
  const l = statusLines(dir);
  assert.equal(l.length, 2);
  assert.equal(l[0], 'processes: pid 4242 (npm run dev)');
  assert.equal(l[1], 'last: step S2 ok · gate G1 pass · next S2');
});

test('statusLines with no process and no gate says none, and a waiting gate shows as waiting', T, () => {
  const dir = run();
  assert.equal(statusLines(dir)[0], 'processes: none');
  const w = run([{ kind: 'gate', id: 'G2', result: 'waiting', evidence: 'E-G2' }]);
  assert.match(statusLines(w)[1], /gate G2 waiting/);
});

test('every append ends its output with the status, and open <run> prints that status alone', T, () => {
  const dir = run([{ kind: 'process', pid: 4242, command: 'npm run dev', event: 'started' }]);
  const a = cli('step {"step":"S4","result":"ok"}\n', 'append', dir, '--batch', '-');
  assert.equal(a.status, 0);
  const tail = a.stdout.trim().split('\n').slice(-2);
  assert.equal(tail[0], 'processes: pid 4242 (npm run dev)');
  assert.match(tail[1], /^last: step S4 ok · gate G1 pass · next /);
  const one = cli('', 'append', dir, 'step', '{"step":"S5","result":"ok"}');
  assert.match(one.stdout.trim().split('\n').pop(), /^last: step S5 ok/);
  const o = cli('', 'open', dir);
  assert.equal(o.status, 0);
  assert.deepEqual(o.stdout.trim().split('\n'), statusLines(dir));
  assert.equal(cli('', 'open', path.join(dir, 'nope')).status, 2);
});

test('a refused append prints no status', T, () => {
  const dir = run();
  const r = cli('step {"step":"S4"}\n', 'append', dir, '--batch', '-');
  assert.equal(r.status, 2);
  assert.doesNotMatch(r.stdout, /^processes:|^last:/m);
});
