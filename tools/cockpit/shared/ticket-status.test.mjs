// A ticket's type: from what its runs or the tracker say; what nobody recorded says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workType } from './ticket-status.mjs';

const T = { timeout: 5000 };

test('the type: a bug by its run or tracker, a feature by its run or tracker, the tracker\'s own word, or not recorded', T, () => {
  assert.equal(workType({ kind: 'ticket', bug: true }).key, 'bug');
  assert.equal(workType({ kind: 'ticket', runs: [{ playbook: 'feature-development' }] }).key, 'feature');
  assert.deepEqual(workType({ kind: 'ticket', trackerType: 'Story' }), { key: 'feature', word: 'Feature', from: 'the tracker says Story' });
  assert.deepEqual(workType({ kind: 'ticket', trackerType: 'Task' }), { key: 'other', word: 'Task', from: 'the tracker' });
  assert.deepEqual(workType({ kind: 'ticket' }), { key: 'unknown', word: 'Type not recorded', from: 'no run or tracker says it' });
  assert.equal(workType({ kind: 'plan' }).word, 'Core plan');
  assert.equal(workType({ kind: 'pr', bug: true }).key, 'bug', 'a bug stays a bug on any kind of work');
});
