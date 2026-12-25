// Tests for the hyper mode as the cockpit reads it (plan 042 slice 3): the run's mode and its assumed decisions come
// from the ledger's answer lines, and an answer the mode wrote is never shown, or counted, as the owner's. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { modeOf, answerLabel, readRun } from './runs.mjs';

const T = { timeout: 5000 };
const a = (o) => ({ kind: 'answer', ts: '2026-11-10T10:00:00Z', verbatim: '--hyper', ...o });

test('no mode line: no mode and nothing assumed', T, () => {
  assert.deepEqual(modeOf([a({ sheet: 'go-ahead', item: 1 })]), { mode: null, assumed: [] });
});

test('a hyper or pilot mode line sets hyper; a later revoke clears it', T, () => {
  assert.equal(modeOf([a({ sheet: 'hyper', item: 'mode', standing: true })]).mode, 'hyper');
  assert.equal(modeOf([a({ sheet: 'autonomous', item: 'mode', standing: true })]).mode, 'hyper');
  assert.equal(modeOf([a({ sheet: 'hyper', item: 'mode', standing: true }), a({ sheet: 'hyper', item: 'revoked' })]).mode, null);
});

test('assumed decisions are listed with their sheet, item, option and time, whatever the mode now', T, () => {
  const ev = [a({ sheet: 'hyper', item: 'mode', standing: true }), a({ sheet: 'plan', item: 3, standing: true, assumed: true, option: 'B' }),
    a({ sheet: 'plan', item: 1, standing: true }), a({ sheet: 'hyper', item: 'revoked' })];
  assert.deepEqual(modeOf(ev).assumed, [{ sheet: 'plan', item: 3, option: 'B', ts: '2026-11-10T10:00:00Z' }]);
});

test('a standing answer reads as the mode only while the mode is on; otherwise it is the owner\'s', T, () => {
  assert.equal(answerLabel(a({ sheet: 'go-ahead', item: 2 }), true), 'your answer: go-ahead item 2');
  assert.equal(answerLabel(a({ sheet: 'go-ahead', item: 2, standing: true }), true), 'hyper: go-ahead item 2');
  assert.equal(answerLabel(a({ sheet: 'plan', item: 3, standing: true, assumed: true, option: 'B' }), true), 'hyper: plan item 3, assumed B');
  assert.equal(answerLabel(a({ sheet: 'go-ahead', item: 'outward', standing: true }), false), 'your answer: go-ahead item outward',
    'the PR the owner asked for at the go-ahead (delivery-contract.md §5) is the owner\'s words');
});

/** A run folder with a state file and these ledger lines. */
function runDir(lines, status = 'waiting-human') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-hyper-'));
  fs.writeFileSync(path.join(dir, 'state.yaml'), `playbook: bug-resolution\nrun: r1\nstatus: ${status}\n`);
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  return dir;
}

test('readRun carries the mode, the assumed list and the labels to the page', T, () => {
  const dir = runDir([a({ sheet: 'hyper', item: 'mode', standing: true }), a({ sheet: 'go-ahead', item: 2, standing: true, assumed: true, option: 'A' })], 'active');
  try {
    const r = readRun({ dir, project: 'p', subject: 's', folder: 'bug-resolution-r1' }, { cache: { map: new Map(), parses: 0 }, phases: {}, skipped: [] });
    assert.equal(r.mode, 'hyper');
    assert.deepEqual(r.assumed.map((x) => `${x.sheet} ${x.item} ${x.option}`), ['go-ahead 2 A']);
    assert.deepEqual(r.timeline.marks.map((m) => m.label), ['hyper: hyper item mode', 'hyper: go-ahead item 2, assumed A']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a gate waiting with only the mode\'s own answers after it still waits, even when the state file lags', T, () => {
  const dir = runDir([a({ sheet: 'hyper', item: 'mode', standing: true }),
    { kind: 'gate', id: 'G5', result: 'waiting', evidence: 'sheets/ship.md', ts: '2026-11-10T11:00:00Z' },
    a({ sheet: 'ship', item: 1, standing: true, ts: '2026-11-10T11:00:01Z' })], 'active');
  try {
    const r = readRun({ dir, project: 'p', subject: 's', folder: 'bug-resolution-r1' }, { cache: { map: new Map(), parses: 0 }, phases: {}, skipped: [] });
    assert.equal(r.waiting?.gate, 'G5', 'the ticket comment still waits for the owner');
    assert.equal(r.state_behind, true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
