// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardColumns, OTHER } from './columns.mjs';

const T = { timeout: 5000 };
const task = (id, status, category = 'doing') => ({ id, title: `T ${id}`, status, category });
const BOARD = [
  { name: 'BLOCKED!', statuses: ['Blocked'] },
  { name: 'To Do', statuses: ['Triage', 'Tarefas pendentes', 'Dev Review'] },
  { name: 'In Progress', statuses: ['Dev In-Progress'] },
  { name: 'Waiting PR Review', statuses: ['Waiting PR Review'] },
  { name: 'Ready for Testing', statuses: ['Ready for Testing'] },
  { name: 'Done', statuses: ['Concluído'] },
];
const names = (cols) => cols.map((c) => c.name);
const ids = (col) => col.cards.map((t) => t.id);

test('plan 063 S1: each task sits in the column that holds its status, in the board\'s order, the tracker\'s order kept', T, () => {
  const b = boardColumns({ columns: BOARD, tasks: [task('A-2', 'Dev In-Progress'), task('A-1', 'tarefas pendentes', 'todo'), task('A-3', 'Dev In-Progress')] });
  assert.deepEqual(names(b.columns), ['BLOCKED!', 'To Do', 'In Progress', 'Waiting PR Review']);
  assert.deepEqual(ids(b.columns[1]), ['A-1'], 'a status matches whatever its case');
  assert.deepEqual(ids(b.columns[2]), ['A-2', 'A-3']);
  assert.equal(b.source, 'board');
});

test('plan 063 S1: the columns after the last review column fold into Later; a status in To Do named "review" does not count', T, () => {
  const b = boardColumns({ columns: BOARD, tasks: [task('A-1', 'Ready for Testing'), task('A-2', 'Dev Review', 'todo')] });
  assert.deepEqual(names(b.later), ['Ready for Testing', 'Done']);
  assert.deepEqual(ids(b.later[0]), ['A-1']);
  assert.equal(b.laterCount, 1);
  assert.deepEqual(ids(b.columns[1]), ['A-2']);
});

test('plan 063 S1: a status no column holds goes to Other, last, shown only when it holds a card', T, () => {
  const none = boardColumns({ columns: BOARD, tasks: [task('A-1', 'Triage')] });
  assert.ok(!none.columns.some((c) => c.name === OTHER));
  const b = boardColumns({ columns: BOARD, tasks: [task('A-1', 'UX In-Progress'), task('A-2', null, 'todo')] });
  assert.equal(b.columns.at(-1).name, OTHER);
  assert.deepEqual(ids(b.columns.at(-1)), ['A-1', 'A-2']);
});

test('plan 063 S1: without a board the columns are the status categories, and Done folds into Later', T, () => {
  const b = boardColumns({ columns: [], tasks: [task('A-1', 'Open', 'todo'), task('A-2', 'Doing'), task('A-3', 'Closed', 'done')] });
  assert.equal(b.source, 'categories');
  assert.deepEqual(names(b.columns), ['To do', 'In progress']);
  assert.deepEqual(names(b.later), ['Done']);
  assert.deepEqual(b.columns.map(ids), [['A-1'], ['A-2']]);
  assert.deepEqual(ids(b.later[0]), ['A-3']);
});

test('plan 063 S1: no review column folds nothing; no tasks is empty columns, never a crash', T, () => {
  const b = boardColumns({ columns: [{ name: 'Open', statuses: ['Open'] }, { name: 'Closed', statuses: ['Closed'] }], tasks: [] });
  assert.deepEqual(names(b.columns), ['Open', 'Closed']);
  assert.deepEqual(b.later, []);
  assert.equal(b.laterCount, 0);
  assert.deepEqual(boardColumns({}).columns.map((c) => c.cards.length), [0, 0]);
});
