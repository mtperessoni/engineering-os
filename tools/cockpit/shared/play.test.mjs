// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playbookFor, storyOf, scopeOf, repoFor, playPrompt, runningByTicket, PLAY_CONTEXT_MAX } from './play.mjs';

const T = { timeout: 5000 };
const story = { id: 'A-10', title: 'Feedback', type: 'História', url: 'https://x.atlassian.net/browse/A-10', subtask_keys: ['A-11', 'A-12', 'A-13'] };
const sub = (id, type, category = 'doing', over = {}) => ({ id, title: `Sub ${id}`, type, status: 'Dev In-Progress', category, subtask: true, parent: 'A-10', parent_title: 'Feedback', url: `https://x.atlassian.net/browse/${id}`, ...over });
const tasks = [story, sub('A-11', 'FE Task'), sub('A-12', 'BE Task'), sub('A-13', 'FE Task', 'done'), { id: 'A-20', type: 'Bug', title: 'Crash' }];

test('plan 063 S2: a bug plays Bug Resolution, anything else Feature Development', T, () => {
  assert.equal(playbookFor({ type: 'Bug' }), 'bug-resolution');
  assert.equal(playbookFor(story), 'feature-development');
  assert.equal(playbookFor(sub('A-11', 'Bug')), 'feature-development', 'a subtask plays through its story');
});

test('plan 063 S2: a subtask\'s unit of work is its story, from the list or made from its own facts', T, () => {
  assert.equal(storyOf(sub('A-11', 'FE Task'), tasks), story);
  const lone = storyOf(sub('B-2', 'FE Task', 'doing', { parent: 'B-1', parent_title: 'Other story', url: 'https://x.atlassian.net/browse/B-2' }), tasks);
  assert.deepEqual(lone, { id: 'B-1', title: 'Other story', type: null, url: 'https://x.atlassian.net/browse/B-1', made: true });
  assert.equal(storyOf(tasks[4], tasks), tasks[4], 'a task without a parent is its own unit');
});

test('plan 063 S2: the scope lists the story\'s subtasks on the list, the open ones checked, the asked one checked whatever', T, () => {
  const s = scopeOf(story, tasks);
  assert.deepEqual(s.map((x) => [x.id, x.checked]), [['A-11', true], ['A-12', true], ['A-13', false]]);
  assert.deepEqual(scopeOf(story, tasks, 'A-12').map((x) => [x.id, x.checked]), [['A-11', false], ['A-12', true], ['A-13', false]], 'from a subtask: that one');
  assert.deepEqual(scopeOf(tasks[4], tasks), []);
});

test('plan 063 S2: the repository from the scope\'s types, the default otherwise, and a mixed scope says so', T, () => {
  const launch = { default_repo: 'fe', types: { fe: ['FE Task'], bff: ['BE Task'] } };
  const repos = [{ key: 'fe', name: 'web', path: 'C:/w/web' }, { key: 'bff', name: 'api', path: 'C:/w/api' }];
  assert.deepEqual(repoFor({ types: ['BE Task'], launch, repos }), { pick: 'bff', mixed: false, why: 'type' });
  assert.deepEqual(repoFor({ types: ['FE Task', 'BE Task'], launch, repos }), { pick: 'fe', mixed: true, why: 'type' });
  assert.deepEqual(repoFor({ types: ['Bug'], launch, repos }), { pick: 'fe', mixed: false, why: 'default' });
  assert.deepEqual(repoFor({ types: ['fe task'], launch, repos }).pick, 'fe', 'the type matches whatever its case');
  assert.deepEqual(repoFor({ types: [], launch: null, repos }), { pick: 'fe', mixed: false, why: 'first' });
  assert.deepEqual(repoFor({ types: [], launch: { default_repo: 'gone' }, repos: [] }), { pick: null, mixed: false, why: null });
});

test('plan 063 S2: the prompt is "/<playbook> <story> - <focus>. <context>", each part only when it is there', T, () => {
  assert.equal(playPrompt({ playbook: 'feature-development', story: 'A-10', scope: ['A-11', 'A-12'], context: 'Layout approved.' }),
    '/feature-development A-10 - Focus on the subtasks A-11, A-12. Layout approved.');
  assert.equal(playPrompt({ playbook: 'feature-development', story: 'A-10', scope: ['A-11'], context: '' }), '/feature-development A-10 - Focus on the subtask A-11.');
  assert.equal(playPrompt({ playbook: 'bug-resolution', story: 'A-20', scope: [], context: '  ' }), '/bug-resolution A-20');
  assert.equal(playPrompt({ playbook: 'bug-resolution', story: 'A-20', scope: [], context: 'line one\nline two' }), '/bug-resolution A-20 - line one\nline two');
  assert.equal(PLAY_CONTEXT_MAX, 3000);
});

test('plan 063 S2: the running agent of each ticket: a driven job by its ticket and scope, else a live session filed under it', T, () => {
  const jobs = [
    { id: 'j1', state: 'working', started: '2026-11-24T12:00:00Z', meta: { ticket: 'A-10', scope: ['A-11'], playbook: 'feature-development' } },
    { id: 'j2', state: 'ended', meta: { ticket: 'A-20', scope: [] } },
  ];
  const sessions = [{ id: 's1', live: true, subject: 'a-20', started: '2026-11-24T11:00:00Z' }, { id: 's2', live: false, subject: 'A-30' }];
  const m = runningByTicket({ jobs, sessions });
  assert.equal(m.get('A-10').id, 'j1');
  assert.equal(m.get('A-11').id, 'j1', 'a subtask in scope shows its story\'s agent');
  assert.equal(m.get('A-20').id, 's1', 'an ended job leaves the live session');
  assert.equal(m.get('A-20').driven, false);
  assert.equal(m.get('A-10').driven, true);
  assert.ok(!m.has('A-30'));
});
