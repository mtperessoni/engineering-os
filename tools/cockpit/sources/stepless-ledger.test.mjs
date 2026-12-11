// Plan 085 S5: `step` lines are optional, so the cockpit's lanes and the collector's phases must hold on a ledger with none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readRun } from './runs.mjs';
import { phaseMinutes } from '../../eval/collect.mjs';

const T = { timeout: 10000 };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stepless-'));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));

const at = (min) => new Date(Date.parse('2026-12-07T10:00:00Z') + min * 60000).toISOString();
const LEDGER = [
  { kind: 'evidence', ts: at(0), id: 'E-intake', claim: 'c', status: 'confirmed', artifact: 'intake.md', next: 'G-PRE' },
  { kind: 'gate', ts: at(5), id: 'G-PRE', result: 'pass', evidence: 'E-intake', summary: 's' },
  { kind: 'evidence', ts: at(20), id: 'E-repro', claim: 'c', status: 'confirmed', artifact: 'intake.md' },
  { kind: 'gate', ts: at(25), id: 'G1', result: 'pass', evidence: 'E-repro', summary: 's' },
  { kind: 'gate', ts: at(40), id: 'G2', result: 'waiting', evidence: 'E-repro', summary: 's', sheet: 'go-ahead' },
  { kind: 'answer', ts: at(50), sheet: 'go-ahead', item: '1', verbatim: 'go' },
  { kind: 'gate', ts: at(51), id: 'G2', result: 'pass', evidence: 'E-repro', summary: 's' },
  { kind: 'side_effect', ts: at(60), action: 'commit', target: 'fe@fix/x#fix', host_id: 'abc' },
  { kind: 'review', ts: at(70), round: 1, critical: 0, high: 0, medium: 0, low: 0, result: 'pass' },
  { kind: 'gate', ts: at(80), id: 'G4', result: 'pass', evidence: 'E-repro', summary: 's' },
];

test('the cockpit draws a lane per phase from gates alone when the ledger has no step lines', T, () => {
  const dir = path.join(root, 'bug-resolution-20261207-0001');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'state.yaml'), 'playbook: bug-resolution\nstatus: active\nnext: G5\n');
  fs.writeFileSync(path.join(dir, 'intake.md'), 'x\n');
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), LEDGER.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const phases = { 'bug-resolution': { lanes: [{ key: 'S0', title: 'Intake' }, { key: 'P1', title: 'Reproduce' }, { key: 'P2', title: 'Fix' }], gates: { 'G-PRE': 'S0', G1: 'P1', G2: 'P2', G4: 'P2' }, steps: {} } };
  const r = readRun({ dir, project: 'a', subject: 'ABC-1', folder: path.basename(dir) }, { cache: { map: new Map(), parses: 0 }, phases, skipped: [] });
  assert.ok(!r.timeline.marks.some((m) => m.kind === 'step'));
  assert.deepEqual([...new Set(r.timeline.marks.map((m) => m.lane))], ['S0', 'P1', 'P2'], 'every lane is drawn from its gates');
  assert.ok(r.timeline.marks.some((m) => m.kind === 'answer') && r.timeline.marks.some((m) => m.kind === 'side_effect') && r.timeline.marks.some((m) => m.kind === 'review'));
});

test('collect.mjs splits a step-less bug run into its phases from gates and the review line', T, () => {
  const p = phaseMinutes(LEDGER, 'bug-resolution');
  assert.equal(p.intake, 5);
  assert.equal(p.repro, 20);
  assert.ok(p.diagnosis > 0 && p.fix > 0 && p.review > 0, JSON.stringify(p));
  assert.ok(p.owner_wait >= 10, 'the waiting G2 is the owner\'s time');
});
