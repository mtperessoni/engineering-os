// When a task leaves the board for History (owner, 2026-11-11). Offline and pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD, settled } from './settle.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-11T12:00:00Z');
const daysAgo = (d) => new Date(NOW - d * 86400000).toISOString();
const at = { now: NOW };

test('the cutoffs are 4 quiet days, and 2 once done', T, () => {
  assert.deepEqual(BOARD, { horizonDays: 4, doneDays: 2, idleHours: 48 });
});

test('a task quiet for 4 days leaves the board, whatever it waits on', T, () => {
  for (const workState of ['unconcluded', 'pending', 'asks', 'problem', 'pr_feedback', 'review']) {
    assert.equal(settled({ workState, moved: daysAgo(3.9) }, at), false, `${workState} at 3.9 days`);
    assert.equal(settled({ workState, moved: daysAgo(4.1) }, at), true, `${workState} at 4.1 days`);
  }
});

test('a done task leaves after 2 quiet days', T, () => {
  assert.equal(settled({ workState: 'done', moved: daysAgo(1.9) }, at), false);
  assert.equal(settled({ workState: 'done', moved: daysAgo(2.1) }, at), true);
});

test('an agent at work and an open or draft PR stay, however quiet', T, () => {
  assert.equal(settled({ workState: 'working', moved: daysAgo(30) }, at), false);
  assert.equal(settled({ workState: 'pr_waiting', pr: { state: 'open' }, moved: daysAgo(30) }, at), false);
  assert.equal(settled({ workState: 'unconcluded', pr: { state: 'draft' }, moved: daysAgo(30) }, at), false);
  assert.equal(settled({ workState: 'done', pr: { state: 'merged' }, moved: daysAgo(3) }, at), true);
});

test('a merge counts as activity: a PR merged today shows in Done even when its last session was days ago', T, () => {
  assert.equal(settled({ workState: 'done', pr: { state: 'merged', merged: daysAgo(0.1) }, moved: daysAgo(3) }, at), false);
  assert.equal(settled({ workState: 'done', pr: { state: 'merged', merged: daysAgo(0.1) }, moved: null }, at), false, 'a PR with no session');
  assert.equal(settled({ workState: 'done', since: daysAgo(1), moved: daysAgo(5) }, at), false, 'the stage moved');
  assert.equal(settled({ workState: 'done', pr: { state: 'merged', merged: daysAgo(3) }, since: daysAgo(3), moved: daysAgo(5) }, at), true);
});

test('a task with no time is history; epoch milliseconds count like ISO times', T, () => {
  assert.equal(settled({ workState: 'pending', moved: null }, at), true);
  assert.equal(settled({ workState: 'pending', moved: NOW - 86400000 }, at), false);
});
