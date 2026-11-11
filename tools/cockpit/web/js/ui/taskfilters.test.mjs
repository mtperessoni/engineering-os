// Each project's filters on the boards (owner, 2026-11-11): drawn from what its own tracker said, picked per project, and
// a pick narrows that project's cards only, whatever source the other projects use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { filterBar, passItem, passRow, selections, tfClear, tfMore, tfOpen, tfPick, tfReset, tfSaved } from './taskfilters.js';

const T = { timeout: 5000 };
const rowA = { project: 'a', subject: 'A-2' };
const joined = [
  { project: 'a', source: 'jira', state: 'ok', facets: [{ key: 'fixVersions', label: 'Fix versions' }], filters: [{ name: 'My <bugs>', ids: ['A-1'] }], filter_error: null,
    tasks: [{ id: 'A-1', facets: { fixVersions: ['3.32.0'] }, rows: [] }, { id: 'A-2', facets: { fixVersions: ['3.33.0'] }, rows: [rowA] }] },
  { project: 'b', source: 'clickup', state: 'ok', facets: [{ key: 'list', label: 'List' }], filters: [], filter_error: 'views: ClickUp answered 401',
    tasks: [{ id: 'CU-1', facets: { list: ['Sprint 1'] }, rows: [] }, { id: 'CU-2', facets: { list: ['Sprint 2'] }, rows: [] }] },
  { project: 'c', source: 'plans', state: 'ok', facets: [], filters: [], tasks: [{ id: 'plan-001', rows: [] }] },
];
S.snap = { projects: [{ id: 'a', name: 'shop-web' }, { id: 'b', name: 'crm-app' }] };

test('one group per project with facets, each with its own source\'s facets; a project with none has no group', T, () => {
  tfReset();
  const bar = String(filterBar(joined, { withProject: true }));
  assert.match(bar, /Filters · <b>shop-web<\/b>/);
  assert.match(bar, /Filters · <b>crm-app<\/b>/);
  assert.doesNotMatch(bar, /data-tf-project="c"/, 'plans with no facets: nothing to filter');
  tfOpen('a');
  tfOpen('b');
  const open = String(filterBar(joined, { withProject: true }));
  const a = open.slice(open.indexOf('data-tf-project="a"'), open.indexOf('data-tf-project="b"'));
  assert.match(a, /Fix versions/);
  assert.match(a, /data-tf-value="3\.32\.0"/);
  assert.match(a, /Saved in Jira/);
  assert.match(a, /My &lt;bugs&gt;/, 'a filter name stays text');
  assert.doesNotMatch(a, /Sprint 1|List/, 'no ClickUp facet in the Jira project\'s group');
  const b = open.slice(open.indexOf('data-tf-project="b"'));
  assert.match(b, /List/);
  assert.doesNotMatch(b, /Fix versions/);
  assert.match(b, /Not read from ClickUp: views: ClickUp answered 401/);
});

test('isolation: a pick on the Jira project hides its other tasks and no card of another project', T, () => {
  tfReset();
  tfPick('a', 'fixVersions', '3.32.0');
  assert.deepEqual(selections(), { a: { facets: { fixVersions: ['3.32.0'] }, saved: [] } });
  const item = (project, id) => ({ project, task: joined.find((p) => p.project === project).tasks.find((t) => t.id === id) ?? null });
  assert.equal(passItem(item('a', 'A-1'), joined), true);
  assert.equal(passItem(item('a', 'A-2'), joined), false);
  assert.equal(passItem(item('b', 'CU-2'), joined), true);
  assert.equal(passItem(item('c', 'plan-001'), joined), true);
  assert.equal(passRow(rowA, joined), false, 'the board by state hides the row of a task the pick leaves out');
  assert.equal(passRow({ project: 'b', subject: 'x' }, joined), true);
  const bar = String(filterBar(joined, { withProject: true }));
  assert.match(bar, /Filters · <b>shop-web<\/b> \(1\)/);
  assert.match(bar, /Fix versions: 3\.32\.0 ✕/);
  tfPick('a', 'fixVersions', '3.32.0');
  assert.equal(passItem(item('a', 'A-2'), joined), true, 'a second click takes the pick back');
});

test('isolation by state: a row is judged by its own project\'s source and picks, even when another project lists its ticket', T, () => {
  tfReset();
  const rowD = { project: 'd', subject: 'A-2' };
  const both = [
    { ...joined[0], tasks: [joined[0].tasks[0], { ...joined[0].tasks[1], rows: [rowA, rowD] }] },
    { project: 'd', source: 'jira', state: 'ok', facets: [{ key: 'fixVersions', label: 'Fix versions' }], filters: [], tasks: [{ id: 'A-2', facets: { fixVersions: ['3.33.0'] }, rows: [rowD] }, { id: 'A-9', facets: { fixVersions: ['3.32.0'] }, rows: [] }] },
    { project: 'e', source: null, state: 'none', facets: [], filters: [], tasks: [] },
  ];
  const rowE = { project: 'e', subject: 'A-2' };
  both[0].tasks[1].rows.push(rowE);
  tfPick('a', 'fixVersions', '3.32.0');
  assert.equal(passRow(rowA, both), false);
  assert.equal(passRow(rowD, both), true, 'a pick on project a never hides project d\'s row of the same ticket');
  assert.equal(passRow(rowE, both), true, 'nor the row of a project with no source');
  tfPick('d', 'fixVersions', '3.32.0');
  assert.equal(passRow(rowD, both), false, 'project d\'s own pick does');
});

test('a saved filter narrows by its ids; Clear forgets one project\'s picks and keeps the others\'', T, () => {
  tfReset();
  tfSaved('a', 'My <bugs>');
  tfPick('b', 'list', 'Sprint 1');
  const item = (project, id) => ({ project, task: joined.find((p) => p.project === project).tasks.find((t) => t.id === id) });
  assert.equal(passItem(item('a', 'A-2'), joined), false);
  assert.equal(passItem(item('b', 'CU-2'), joined), false);
  tfClear('a');
  assert.equal(passItem(item('a', 'A-2'), joined), true);
  assert.equal(passItem(item('b', 'CU-2'), joined), false, 'the other project keeps its pick');
  tfMore('b', 'list');
});
