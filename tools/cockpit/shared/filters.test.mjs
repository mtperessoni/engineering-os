// Filters per project (owner, 2026-11-11): each project's tracker says what its tasks can be filtered by; a filter picked
// on one project narrows that project's cards only, whatever the other projects' sources are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NONE, activeCount, cleanSelection, facetOptions, itemPasses, taskMatches } from './filters.mjs';

const T = { timeout: 5000 };
const jira = {
  project: 'a', source: 'jira', state: 'ok',
  facets: [{ key: 'fixVersions', label: 'Fix versions' }, { key: 'issuetype', label: 'Type' }, { key: 'status', label: 'Status' }],
  filters: [{ name: 'My bugs', ids: ['A-1', 'A-3'] }],
  tasks: [
    { id: 'A-1', facets: { fixVersions: ['3.32.0'], issuetype: ['Bug'], status: ['To Do'] } },
    { id: 'A-2', facets: { fixVersions: ['3.33.0'], issuetype: ['Story'], status: ['To Do'] } },
    { id: 'A-3', facets: { fixVersions: ['3.32.0', '3.33.0'], issuetype: ['Bug'], status: ['To Do'] } },
    { id: 'A-4', facets: { issuetype: ['Story'], status: ['To Do'] } },
  ],
};
const clickup = {
  project: 'b', source: 'clickup', state: 'ok',
  facets: [{ key: 'list', label: 'List' }],
  filters: [],
  tasks: [{ id: 'CU-1', facets: { list: ['Sprint 1'] } }, { id: 'CU-2', facets: { list: ['Sprint 2'] } }],
};
const sources = [jira, clickup];

test('a project offers the facets its tasks use, values by count, "none" for tasks without one; one-bucket facets are no filter', T, () => {
  const o = facetOptions(jira);
  assert.deepEqual(o.map((f) => f.key), ['fixVersions', 'issuetype'], 'every task is To Do: nothing to filter by status');
  assert.deepEqual(o[0].values, [{ value: '3.32.0', count: 2 }, { value: '3.33.0', count: 2 }, { value: NONE, count: 1 }]);
  assert.equal(o[0].label, 'Fix versions');
  assert.deepEqual(facetOptions({ ...jira, facets: undefined }), [], 'an old file with no facets offers none');
});

test('a task matches every facet picked (any value of one), and any saved filter picked; "none" picks tasks without a value', T, () => {
  const by = (sel) => jira.tasks.filter((t) => taskMatches(t, sel, jira.filters)).map((t) => t.id);
  assert.deepEqual(by({ facets: { fixVersions: ['3.32.0'] } }), ['A-1', 'A-3']);
  assert.deepEqual(by({ facets: { fixVersions: ['3.32.0', '3.33.0'] } }), ['A-1', 'A-2', 'A-3']);
  assert.deepEqual(by({ facets: { fixVersions: ['3.33.0'], issuetype: ['Bug'] } }), ['A-3']);
  assert.deepEqual(by({ facets: { fixVersions: [NONE] } }), ['A-4']);
  assert.deepEqual(by({ saved: ['My bugs'] }), ['A-1', 'A-3']);
  assert.deepEqual(by({ saved: ['My bugs'], facets: { fixVersions: ['3.33.0'] } }), ['A-3']);
  assert.deepEqual(by({}), ['A-1', 'A-2', 'A-3', 'A-4']);
});

test('isolation: a pick on one project narrows its cards only; the other projects\' cards, of any source, all stay', T, () => {
  const selections = { a: { facets: { fixVersions: ['3.32.0'] } } };
  const item = (project, id, task = true) => ({ project, task: task ? sources.find((s) => s.project === project).tasks.find((t) => t.id === id) : null });
  const pass = (i) => itemPasses(i, selections, sources);
  assert.equal(pass(item('a', 'A-1')), true);
  assert.equal(pass(item('a', 'A-2')), false);
  assert.equal(pass({ project: 'a', task: null }), false, 'work its tracker does not list cannot match a pick');
  assert.equal(pass(item('b', 'CU-1')), true);
  assert.equal(pass(item('b', 'CU-2')), true);
  assert.equal(pass({ project: 'c', task: null }), true, 'a project with no tracker is never narrowed');
});

test('a pick of a facet, value or saved filter the project\'s source no longer has is dropped, never hiding every card', T, () => {
  const stale = { facets: { fixVersions: ['3.20.0'], list: ['Sprint 1'], gone: ['x'] }, saved: ['Deleted filter'] };
  assert.deepEqual(cleanSelection(jira, stale), { facets: {}, saved: [] });
  assert.equal(itemPasses({ project: 'b', task: clickup.tasks[1] }, { b: { facets: { fixVersions: ['3.32.0'] } } }, sources), true, 'a Jira facet picked on a ClickUp project is not its');
  assert.deepEqual(cleanSelection(jira, { facets: { fixVersions: ['3.32.0', '3.20.0'] }, saved: ['My bugs'] }), { facets: { fixVersions: ['3.32.0'] }, saved: ['My bugs'] });
  assert.equal(activeCount(cleanSelection(jira, { facets: { fixVersions: ['3.32.0', NONE] }, saved: ['My bugs'] })), 3);
  assert.deepEqual(cleanSelection(jira, { facets: { issuetype: [NONE] } }).facets, {}, '"none" once every task has a value is a stale pick too');
});

test('plan 048 review: a saved filter that names a subtask keeps the story card the subtask folded into', T, () => {
  const story = { id: 'ABC-10', facets: {}, subtasks: [{ id: 'ABC-12' }] };
  const filters = [{ name: 'Sprint', ids: ['ABC-12'] }];
  assert.equal(taskMatches(story, { facets: {}, saved: ['Sprint'] }, filters), true);
  assert.equal(taskMatches({ id: 'ABC-11', facets: {} }, { facets: {}, saved: ['Sprint'] }, filters), false);
});
