// Offline tests for tools/run-state/kpi.mjs (plan 003 W1.3): one KPI row per run, from its ledger and state only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { kpiRow, summarize } from './kpi.mjs';

const T = { timeout: 20000 };
const SCRIPT = path.join(import.meta.dirname, 'kpi.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function makeRun(root, name, status, entries) {
  const run = path.join(root, name);
  fs.mkdirSync(run, { recursive: true });
  fs.writeFileSync(path.join(run, 'state.yaml'), `playbook: bug-resolution\nsubject: x-1\nrun: r1\nprevious: ~\nstatus: ${status}\nnext: END\nroute: M\nstarted: 2026-11-06T10:00:00Z\nelapsed_min: 50\nstop_at_min: 90\nrepos: {}\nhandoff: {}\n`);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), entries.map((e) => JSON.stringify(e)).join('\n') + '\n');
  return run;
}
const L = (min, kind, rest) => ({ ts: new Date(Date.parse('2026-11-06T10:00:00Z') + min * 60000).toISOString(), kind, ...rest });

test('kpiRow counts owner answers, gates, claims by status, knowledge hits, review rounds and wall minutes', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-kpi-')); made.push(root);
  const run = makeRun(root, '2026-11-06-bug-resolution-x-1-r1', 'done', [
    L(0, 'step', { step: 'S0.1', result: 'done' }),
    L(5, 'evidence', { id: 'E-1', claim: 'c', status: 'confirmed', artifact: 'a' }),
    L(6, 'evidence', { id: 'E-2', claim: 'c', status: 'probable', artifact: 'a', source: 'knowledge/http-retry-jitter' }),
    L(7, 'evidence', { id: 'E-3', claim: 'c', status: 'refuted', artifact: 'a' }),
    L(20, 'gate', { id: 'G2.8', result: 'waiting', evidence: 'E' }),
    L(30, 'answer', { sheet: 'G2.8', item: 1, verbatim: '1A 2A 3A' }),
    L(30, 'answer', { sheet: 'G2.8', item: 2, verbatim: '1A 2A 3A' }),
    L(31, 'gate', { id: 'G2.8', result: 'pass', evidence: 'E' }),
    L(40, 'gate', { id: 'G4.4', result: 'fail', evidence: 'E' }),
    L(45, 'review', { round: 1, critical: 0, high: 1, medium: 2, low: 0, result: 'ok' }),
    L(50, 'side_effect', { action: 'push', target: 'fe@fix/x-1@abc1234', host_id: 'abc1234' }),
    L(52, 'learning', { candidate: 'x', destination: 'project' }),
  ]);
  const r = kpiRow(run);
  assert.equal(r.playbook, 'bug-resolution');
  assert.equal(r.status, 'done');
  assert.equal(r.wall_min, 52);
  assert.equal(r.owner_turns, 1, 'answers given in the same minute to one sheet are one turn');
  assert.equal(r.first_human_gate_min, 20);
  assert.equal(r.gates_pass, 1);
  assert.equal(r.gates_fail, 1);
  assert.deepEqual(r.claims, { confirmed: 1, probable: 1, refuted: 1, unverified: 0 });
  assert.equal(r.confirmed_share, 0.5, 'confirmed over confirmed plus probable');
  assert.equal(r.knowledge_hits, 1);
  assert.equal(r.review_rounds, 1);
  assert.equal(r.side_effects, 1);
  assert.equal(r.candidate_due, true, 'plan 056 D2: a failed gate calls for a note candidate');
  assert.equal(Object.hasOwn(r, 'learnings'), false, 'plan 056 D2: runs write no learning lines');
});

test('plan 056: a candidate is due after a failed gate or a deviation, and not otherwise', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-kpi-')); made.push(root);
  const clean = makeRun(root, 'clean-r1', 'done', [L(0, 'step', { step: 'S0', result: 'ok' }), L(5, 'gate', { id: 'G1', result: 'pass', evidence: 'E' })]);
  const dev = makeRun(root, 'dev-r1', 'done', [L(0, 'step', { step: 'S0', result: 'ok', deviation: true })]);
  assert.equal(kpiRow(clean).candidate_due, false);
  assert.equal(kpiRow(dev).candidate_due, true);
});

test('summarize gives medians and the first-gate reach rate; CLI writes jsonl and prints a table', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-kpi-')); made.push(root);
  makeRun(path.join(root, 'a'), '2026-11-06-bug-resolution-x-1-r1', 'done', [L(0, 'step', { step: 'S0', result: 'ok' }), L(10, 'gate', { id: 'G2.8', result: 'waiting', evidence: 'E' }), L(30, 'answer', { sheet: 'G2.8', item: 1, verbatim: 'go' })]);
  makeRun(path.join(root, 'a'), '2026-11-06-bug-resolution-x-2-r1', 'active', [L(0, 'step', { step: 'S0', result: 'ok' }), L(5, 'step', { step: 'S0.3', result: 'ok' })]);
  const s = summarize([kpiRow(path.join(root, 'a', '2026-11-06-bug-resolution-x-1-r1')), kpiRow(path.join(root, 'a', '2026-11-06-bug-resolution-x-2-r1'))]);
  assert.equal(s.runs, 2);
  assert.equal(s.first_gate_reach, 0.5);
  assert.equal(s.median_wall_min, 17.5);
  const out = path.join(root, 'kpi.jsonl');
  const r = spawnSync(process.execPath, [SCRIPT, '--runs', root, '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(out, 'utf8').trim().split('\n').length, 2);
  assert.match(r.stdout, /first-gate reach 50 %/);
});

test('the CLI finds runs in the project layout <projects>/<project>/tickets/<subject>/runs/<run>, not in logs/', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-kpi-')); made.push(root);
  makeRun(path.join(root, 'a', 'tickets', 'x-1', 'runs'), 'bug-resolution-r1', 'done', [L(0, 'step', { step: 'S0', result: 'ok' })]);
  makeRun(path.join(root, 'a', 'tickets', 'x-1', 'runs'), 'ticket-tester-r1', 'done', [L(0, 'step', { step: 'S0', result: 'ok' })]);
  fs.mkdirSync(path.join(root, 'a', 'tickets', 'x-1', 'logs'));
  fs.writeFileSync(path.join(root, 'a', 'tickets', 'x-1', 'logs', 'notes.yaml'), '# notes\n');
  const out = path.join(root, 'kpi.jsonl');
  const r = spawnSync(process.execPath, [SCRIPT, '--runs', root, '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(out, 'utf8').trim().split('\n').length, 2);
});

test('under a projects root only each project\'s tickets/ is walked: eval cases and archives are not runs (review M1)', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-kpi-')); made.push(root);
  fs.mkdirSync(path.join(root, 'a'), { recursive: true });
  fs.writeFileSync(path.join(root, 'a', 'project.yaml'), 'id: a\n');
  makeRun(path.join(root, 'a', 'tickets', 'x-1', 'runs'), 'bug-resolution-r1', 'done', [L(0, 'step', { step: 'S0', result: 'ok' })]);
  makeRun(path.join(root, 'a', 'evals', 'bug-resolution'), 'case-1', 'done', [L(0, 'step', { step: 'S0', result: 'ok' })]);
  makeRun(path.join(root, 'a', 'archive', 'e2e'), 'old-run', 'done', [L(0, 'step', { step: 'S0', result: 'ok' })]);
  const out = path.join(root, 'kpi.jsonl');
  const r = spawnSync(process.execPath, [SCRIPT, '--runs', root, '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const rows = fs.readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l).run);
  assert.deepEqual(rows, ['a/tickets/x-1/runs/bug-resolution-r1']);
});

test('a run that ended on an exit (closed or blocked, no human gate) counts as a valid stop, not as a miss (pilot grading)', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-kpi-')); made.push(root);
  const a = makeRun(root, '2026-11-06-bug-resolution-x-3-r1', 'partial', [L(0, 'step', { step: 'S0', result: 'ok' }), L(11, 'step', { step: 'P2.13', result: 'handoff' })]);
  const b = makeRun(root, '2026-11-06-bug-resolution-x-4-r1', 'active', [L(0, 'step', { step: 'S0', result: 'ok' })]);
  assert.equal(kpiRow(a).stop, 'exit');
  assert.equal(kpiRow(b).stop, 'none');
  const s = summarize([kpiRow(a), kpiRow(b)]);
  assert.equal(s.valid_stop_rate, 0.5);
  assert.equal(s.first_gate_reach, 0, 'the gate rate still counts gates only');
});
