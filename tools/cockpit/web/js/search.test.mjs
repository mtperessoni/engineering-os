// The top bar's search (plan 044): where a query goes, or null when nothing matches, so the page can say so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jumpTarget } from './search.js';

const T = { timeout: 5000 };
const snap = {
  subjects: [{ project: 'a', subject: 'ABC-1', title: 'Inspection by job type' }, { project: 'a', subject: 'plan-044', title: null }],
  sessions: [{ id: '22dd5037-e1c2', name: 'Full app usability audit' }, { id: '99aa0000-0000', name: 'ABC-1 retest' }, { id: '77bb0000-0000', name: 'engineering-os-d7', title: 'Cockpit triage of the week' }],
};

test('a session is found by the title the cockpit shows for it, not only by its tab name', T, () => {
  assert.equal(jumpTarget(snap, 'triage of the week'), '#/s/77bb0000-0000');
  assert.equal(jumpTarget(snap, 'cockpit triage of the week'), '#/s/77bb0000-0000', 'its exact title');
});

test('an exact ticket, title or session name wins', T, () => {
  assert.equal(jumpTarget(snap, 'abc-1'), '#/t/a/ABC-1');
  assert.equal(jumpTarget(snap, 'Inspection by job type'), '#/t/a/ABC-1');
  assert.equal(jumpTarget(snap, 'full app usability audit'), '#/s/22dd5037-e1c2');
  assert.equal(jumpTarget(snap, '22dd'), '#/s/22dd5037-e1c2', 'a session id prefix');
});

test('part of a title, a key or a session name finds it', T, () => {
  assert.equal(jumpTarget(snap, 'job type'), '#/t/a/ABC-1');
  assert.equal(jumpTarget(snap, 'usability'), '#/s/22dd5037-e1c2', 'part of a session name');
  assert.equal(jumpTarget(snap, '  044 '), '#/t/a/plan-044');
});

test('nothing matches: null, so the box can say so instead of clearing', T, () => {
  assert.equal(jumpTarget(snap, 'zebra'), null);
  assert.equal(jumpTarget(snap, ''), null);
  assert.equal(jumpTarget(null, 'abc'), null);
});
