// What the boards keep (owner, 2026-11-11): a task quiet for 4 days, or done and quiet for 2, leaves for History, and
// History brings it back; an open PR and an agent at work stay. Offline, over hand-made rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { wantedRows } from './tasklist.js';

const T = { timeout: 5000 };
const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const row = (subject, work_state, days, extra = {}) => ({ project: 'a', subject, kind: 'ticket', work_state, last: ago(days), state: { moved: ago(days) }, ...extra });
const ROWS = [
  row('ASKS-OLD', 'asks', 5),
  row('ASKS-NEW', 'asks', 1),
  row('DONE-OLD', 'done', 3),
  row('DONE-NEW', 'done', 1),
  row('IDLE-OLD', 'unconcluded', 10),
  row('PR-OPEN', 'pr_waiting', 20, { stage: { pr: { state: 'open' } } }),
  row('AGENT', 'working', 20),
];

function view(over = {}) {
  Object.assign(S, { snap: { projects: [{ id: 'a', repos: [] }], limits: { horizonDays: 4, doneDays: 2 } }, q: '', repo: 'all', recent: false, older: false, adhoc: false, details: false, ...over });
  return wantedRows(ROWS).map((r) => r.subject).sort();
}

test('the board drops a task quiet for 4 days and a done one quiet for 2; an open PR and an agent at work stay', T, () => {
  assert.deepEqual(view(), ['AGENT', 'ASKS-NEW', 'DONE-NEW', 'PR-OPEN']);
});

test('History shows every task again, and withOlder (a task its source still lists open) keeps its rows', T, () => {
  assert.deepEqual(view({ older: true }), ROWS.map((r) => r.subject).sort());
  Object.assign(S, { older: false });
  assert.equal(wantedRows(ROWS, { withOlder: true }).length, ROWS.length);
});
