// Tests for the join of each project's source of truth with the work the cockpit knows (plan 032 slice 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowItems, mismatchOf, repositoriesOf, statusWord, tasksOf } from './tasks.mjs';
import { flowColumn } from './stages.mjs';

test('a plan\'s status line is a sentence, and its tag is the first word; a tracker\'s status stays whole', { timeout: 5000 }, () => {
  assert.equal(statusWord('plans', 'approved 2026-11-06. The owner said: "create a new one"'), 'approved');
  assert.equal(statusWord('plans', 'done (2026-11-08). Slices 1-7 in one session'), 'done');
  assert.equal(statusWord('jira', 'In Progress'), 'In Progress');
  assert.equal(statusWord('plans', null), null);
});

const T = { timeout: 5000 };
const row = (project, subject, o = {}) => ({ project, subject, kind: subject.startsWith('plan-') ? 'plan' : 'ticket', aliases: [], sessions: ['s1'], mentioned: [], work_state: 'unconcluded', ...o });
const source = (project, kind, tasks, o = {}) => ({ project, source: kind, state: 'ok', synced: null, error: null, tasks, ...o });
const task = (id, o = {}) => ({ id, title: `Title ${id}`, status: null, category: 'todo', ...o });

test('a task joins its row by key; a task nobody worked on stays on the list with no row', T, () => {
  const [p] = tasksOf({ sources: [source('j', 'jira', [task('SHOP-1'), task('SHOP-2')])], subjects: [row('j', 'SHOP-1')] });
  assert.equal(p.tasks[0].row.subject, 'SHOP-1');
  assert.equal(p.tasks[0].link, 'confirmed');
  assert.equal(p.tasks[1].row, null);
  assert.equal(p.tasks[1].link, null);
});

test('a ticket joins across projects as one task, its own project first; an alias joins too', T, () => {
  const [p] = tasksOf({ sources: [source('j', 'jira', [task('SHOP-1'), task('SHOP-3')])], subjects: [row('core', 'SHOP-1'), row('j', 'SHOP-1'), row('j', 'feat/x', { aliases: ['SHOP-3'] })] });
  assert.equal(p.tasks[0].row.project, 'j');
  assert.deepEqual(p.tasks[0].rows.map((r) => r.project), ['j', 'core']);
  assert.equal(p.tasks[1].row.subject, 'feat/x');
});

test('a plan number means nothing outside its project: plan-029 of one repository is not plan-029 of another', T, () => {
  const [p] = tasksOf({ sources: [source('core', 'plans', [task('plan-029')])], subjects: [row('other', 'plan-029')] });
  assert.equal(p.tasks[0].row, null);
  assert.deepEqual(p.tasks[0].rows, []);
});

test('a row whose sessions only mentioned the task is a probable link', T, () => {
  const [p] = tasksOf({ sources: [source('j', 'jira', [task('SHOP-1')])], subjects: [row('j', 'SHOP-1', { sessions: [], mentioned: ['s9'] })] });
  assert.equal(p.tasks[0].link, 'probable');
});

test('work in progress the source does not list is kept apart; finished or merged-away work is not', T, () => {
  const [p] = tasksOf({ sources: [source('j', 'jira', [task('SHOP-1')])], subjects: [
    row('j', 'SHOP-1', { work_state: 'working' }), row('j', 'SHOP-9', { work_state: 'working' }), row('j', 'SHOP-8', { work_state: 'done' }),
    row('j', 'SHOP-7', { work_state: 'pending' }), row('j', 'SHOP-6', { work_state: 'working', alias_of: 'SHOP-1' }), row('other', 'OTHER-1', { work_state: 'working' }),
  ] });
  assert.deepEqual(p.outside.map((r) => r.subject), ['SHOP-9']);
});

test('a project with no source, or one not connected, says so and has nothing outside its list', T, () => {
  const out = tasksOf({ sources: [source('n', null, [], { state: 'none' }), source('j', 'jira', [], { state: 'not_connected', error: 'not connected: set X' })], subjects: [row('n', 'A-1', { work_state: 'working' }), row('j', 'SHOP-1', { work_state: 'working' })] });
  assert.deepEqual(out.map((p) => [p.project, p.state, p.outside.length]), [['n', 'none', 0], ['j', 'not_connected', 0]]);
  assert.equal(out[1].error, 'not connected: set X');
});

test('a snapshot with no sources gives no list', T, () => {
  assert.deepEqual(tasksOf({ subjects: [] }), []);
});

const col = (o) => flowColumn(o).column;
const open = { stage: 'pr', pr: { state: 'open', number: 1 } };

test('the column comes from evidence: an open PR, then a merge, then the source or a clean close, then work, else pending', T, () => {
  assert.equal(col({ stage: open, category: 'todo', worked: false }), 'review', 'a PR beats a tracker that says to do');
  assert.equal(col({ stage: { stage: 'closed', pr: { state: 'open' } }, outcome: { value: 'done', closed: true } }), 'review', 'a closing note does not close an open PR');
  assert.equal(col({ stage: { stage: 'merged', pr: { state: 'merged' } }, category: 'doing' }), 'done', 'Testing after a merge stays merged');
  assert.equal(col({ category: 'done' }), 'done');
  assert.equal(col({ stage: { stage: 'closed' }, outcome: { value: 'done' } }), 'done');
  assert.equal(col({ stage: { stage: 'closed' }, outcome: { value: 'done', left: 'more' }, worked: true }), 'doing', 'closed with work left is not done');
  assert.equal(col({ stage: { stage: 'closed' }, outcome: { value: 'partial' }, worked: true }), 'doing');
  assert.equal(col({ stage: { stage: 'closed' }, outcome: { value: 'failed' }, worked: true }), 'doing', 'a failure finished nothing');
  assert.equal(col({ stage: { stage: 'doing' }, worked: true }), 'doing');
  assert.equal(col({ category: 'doing' }), 'doing', 'the source says it started');
  assert.equal(col({ category: 'todo' }), 'pending');
  assert.equal(col({}), 'pending');
});

test('stage pr with no PR record is code review, marked probable; a recorded PR is not', T, () => {
  assert.deepEqual(flowColumn({ stage: { stage: 'pr', pr: null }, worked: true }), { column: 'review', probable: true });
  assert.deepEqual(flowColumn({ stage: open }), { column: 'review', probable: false });
});

test('board items: one per task or row, a row under its task never twice, and each in its column', T, () => {
  const worked = row('j', 'SHOP-1', { stage: { stage: 'doing' } });
  const away = row('core', 'SHOP-1', { stage: { stage: 'doing' } });
  const extra = row('j', 'SHOP-9', { work_state: 'working', stage: { stage: 'doing' } });
  const old = row('j', 'SHOP-8', { stage: { stage: 'merged', pr: { state: 'merged' } } });
  const joined = tasksOf({ sources: [source('j', 'jira', [task('SHOP-1'), task('SHOP-2'), task('SHOP-3', { category: 'doing' })])], subjects: [worked, away, extra, old] });
  const items = flowItems(joined, [worked, away, extra, old], { inScope: (r) => r.project === 'j' });
  const by = new Map(items.map((i) => [i.key, i]));
  assert.deepEqual([...by.keys()], ['j/SHOP-1', 'j/SHOP-2', 'j/SHOP-3', 'j/SHOP-9', 'j/SHOP-8']);
  assert.equal(by.get('j/SHOP-1').column, 'doing');
  assert.equal(by.get('j/SHOP-1').row, worked);
  assert.equal(by.get('j/SHOP-2').column, 'pending');
  assert.equal(by.get('j/SHOP-2').row, null);
  assert.equal(by.get('j/SHOP-3').column, 'doing');
  assert.equal(by.get('j/SHOP-9').outside, true);
  assert.equal(by.get('j/SHOP-8').outside, false);
  assert.equal(by.get('j/SHOP-8').column, 'done');
});

test('board items: a task whose only row is in another project still shows that work; a mention alone is not work', T, () => {
  const away = row('core', 'SHOP-1', { stage: { stage: 'doing' } });
  const said = row('j', 'SHOP-2', { sessions: [], mentioned: ['s'], stage: null });
  const joined = tasksOf({ sources: [source('j', 'jira', [task('SHOP-1'), task('SHOP-2')])], subjects: [away, said] });
  const items = flowItems(joined, [away, said], { inScope: (r) => r.project === 'j' });
  assert.equal(items[0].row, away);
  assert.equal(items[0].column, 'doing');
  assert.equal(items[1].column, 'pending', 'only mentioned: nobody started it');
  assert.equal(items[1].link, 'probable');
});

test('board items: the filters decide: a filtered row hides its task, and a task with no row asks keepTask', T, () => {
  const hidden = row('j', 'SHOP-1', { stage: { stage: 'doing' } });
  const joined = tasksOf({ sources: [source('j', 'jira', [task('SHOP-1'), task('SHOP-2'), task('SHOP-3')])], subjects: [hidden] });
  const items = flowItems(joined, [], { keepTask: (t) => t.id !== 'SHOP-3' });
  assert.deepEqual(items.map((i) => i.key), ['j/SHOP-2']);
});

test('a tracker status that disagrees with the evidence is a sentence, never a move; a plan status line is not judged', T, () => {
  const item = (o) => ({ source: 'jira', task: task('S-1', { status: 'Tarefas pendentes' }), row: { stage: open }, column: 'review', ...o });
  assert.deepEqual(mismatchOf(item()), { status: 'Tarefas pendentes', source: 'jira', why: 'pr_open', pr: 1 });
  assert.equal(mismatchOf(item({ column: 'done', row: { stage: { stage: 'merged', pr: { state: 'merged', number: 2 } } } })).why, 'merged');
  assert.equal(mismatchOf(item({ task: task('S-1', { status: 'Testing', category: 'doing' }), column: 'done' })), null, 'testing after a merge is the normal way');
  assert.equal(mismatchOf(item({ task: task('S-1', { status: 'Dev', category: 'doing' }), column: 'doing' })), null);
  assert.equal(mismatchOf(item({ source: 'plans', task: task('plan-1', { status: 'approved' }) })), null);
  assert.equal(mismatchOf(item({ task: null })), null);
  assert.equal(mismatchOf(item({ task: task('S-1', { status: 'Done', category: 'done' }), column: 'review' })).why, 'pr_open', 'the tracker says done and a PR is still open');
});

const REPOS = [{ key: 'fe', name: 'shop-web' }, { key: 'bff', name: 'shop-api' }];

test('repositories: from the run, the PR and a session on its branch (confirmed); from a session only (probable)', T, () => {
  const got = repositoriesOf({ repos: REPOS, id: 'SHOP-1', runs: [{ repos: [{ key: 'fe' }] }], prs: [{ repo: 'acme/shop-web' }, { repo: 'acme/shop-api' }], sessions: [] });
  assert.deepEqual(got, [{ name: 'shop-web', how: 'confirmed' }, { name: 'shop-api', how: 'confirmed' }]);
  assert.deepEqual(repositoriesOf({ repos: REPOS, id: 'SHOP-1', runs: [], prs: [], sessions: [{ repo: 'shop-api', branches: ['feat/shop-1-x'] }] }), [{ name: 'shop-api', how: 'confirmed' }]);
  assert.deepEqual(repositoriesOf({ repos: REPOS, id: 'SHOP-1', runs: [], prs: [], sessions: [{ repo: 'shop-api', branches: ['main'] }] }), [{ name: 'shop-api', how: 'probable' }]);
});

test('repositories: first match wins; only the project\'s own count, so a session run from Core adds none; none is none', T, () => {
  assert.deepEqual(repositoriesOf({ repos: REPOS, id: 'SHOP-1', runs: [{ repos: [{ key: 'fe' }] }], prs: [], sessions: [{ repo: 'shop-web', branches: ['main'] }] }), [{ name: 'shop-web', how: 'confirmed' }]);
  assert.deepEqual(repositoriesOf({ repos: REPOS, id: 'SHOP-1', runs: [], prs: [{ repo: 'acme/elsewhere' }], sessions: [{ repo: 'engineering-os', branches: ['SHOP-1'] }] }), []);
  assert.deepEqual(repositoriesOf({ repos: [], id: 'X', runs: [], prs: [], sessions: [] }), []);
});

test('a status that says nobody started (triage, pending, backlog, to do) stays pending, whatever its category says (owner, 2026-11-11)', T, () => {
  for (const status of ['Triage', 'Triagem', 'Backlog', 'Pending', 'Tarefas pendentes', 'Pendente', 'To Do', 'A fazer', 'Open', 'Aberto', 'New'])
    assert.equal(col({ category: 'doing', status }), 'pending', status);
  for (const status of ['Dev In-Progress', 'Em andamento', 'Waiting PR Review', 'In Progress'])
    assert.equal(col({ category: 'doing', status }), 'doing', status);
  assert.equal(col({ category: 'doing', status: 'Backlog', worked: true }), 'doing', 'work on it moves it, as before');
  assert.equal(col({ category: 'done', status: 'Backlog' }), 'done');
  const joined = [{ project: 'j', source: 'jira', state: 'ok', tasks: [{ id: 'J-1', title: 'x', status: 'Triage', category: 'doing', rows: [] }], outside: [] }];
  assert.equal(flowItems(joined, [])[0].column, 'pending');
});

test('review 1: only a whole status that says nobody started counts; a stage that starts with such a word does not', T, () => {
  for (const status of ['Pending Review', 'Pending Deploy', 'Code Review - Pending', 'Pendente de aprovação', 'PR Opened', 'Open PR', 'New feature dev', 'To Document', 'Reopened'])
    assert.equal(col({ category: 'doing', status }), 'doing', status);
  for (const status of [' backlog ', 'TRIAGE', 'Selected for Development', 'Ready for Dev'])
    assert.equal(col({ category: 'doing', status }), status.includes('Dev') ? 'doing' : 'pending', status);
});

// Plan 048 D1, D4, D5: a subtask folds into its story; a story the list lacks is made from its subtasks' parent facts.
test('plan 048: a listed subtask folds into its story, which lists it and counts the subtasks not on the owner\'s list', T, () => {
  const sub = (id, parent, o = {}) => task(id, { subtask: true, parent, url: `https://acme.atlassian.net/browse/${id}`, facets: { fixVersions: ['3.33.0'] }, ...o });
  const tasks = [
    task('SHOP-50', { status: 'Waiting PR Review', category: 'doing', subtask_keys: ['SHOP-51', 'SHOP-52', 'SHOP-53'] }),
    sub('SHOP-51', 'SHOP-50', { status: 'In Progress', category: 'doing' }),
    sub('SHOP-52', 'SHOP-50'),
    sub('SHOP-61', 'SHOP-60', { parent_title: 'Someone else\'s story', parent_status: 'In Progress', parent_category: 'doing' }),
    task('SHOP-70', { parent: 'SHOP-9', subtask: false }),
  ];
  const subjects = [row('j', 'SHOP-50', { aliases: ['SHOP-51'] }), row('j', 'SHOP-51', { alias_of: 'SHOP-50' })];
  const [p] = tasksOf({ sources: [source('j', 'jira', tasks)], subjects });
  assert.deepEqual(p.tasks.map((t) => t.id), ['SHOP-50', 'SHOP-60', 'SHOP-70'], 'no subtask is a task of its own; a story under an epic stays');
  const story = p.tasks[0];
  assert.equal(story.row.subject, 'SHOP-50');
  assert.deepEqual(story.subtasks.map((s) => [s.id, s.status, s.category]), [['SHOP-51', 'In Progress', 'doing'], ['SHOP-52', null, 'todo']]);
  assert.equal(story.others, 1, 'SHOP-53 is not on the owner\'s list');
  const made = p.tasks[1];
  assert.deepEqual([made.title, made.status, made.category, made.from_subtasks], ['Someone else\'s story', 'In Progress', 'doing', true]);
  assert.equal(made.url, 'https://acme.atlassian.net/browse/SHOP-60');
  assert.deepEqual(made.facets, { fixVersions: ['3.33.0'] }, 'its subtasks\' facets, so a filter keeps it with them');
  assert.equal(made.others, null, 'its other subtasks are not known');
  assert.deepEqual(made.subtasks.map((s) => s.id), ['SHOP-61']);
  assert.equal(p.tasks[2].subtasks, undefined);
});

test('plan 048 review: a story whose subtasks are none of the owner\'s lists none, whatever keys its tracker names', T, () => {
  const [p] = tasksOf({ sources: [source('j', 'jira', [task('SHOP-90', { subtask_keys: ['SHOP-91', 'SHOP-92'] })])], subjects: [] });
  assert.equal(p.tasks[0].subtasks, undefined);
});

test('plan 048: a subtask with no parent stays a task of its own', T, () => {
  const [p] = tasksOf({ sources: [source('j', 'jira', [task('SHOP-81', { subtask: true, parent: null })])], subjects: [] });
  assert.deepEqual(p.tasks.map((t) => t.id), ['SHOP-81']);
});
