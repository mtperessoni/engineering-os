// Tests for a project's task source (plan 032 slice 1): the plans in its repository, or the file its tracker's tool wrote.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { categoryOf, planTasks } from './core.mjs';
import { taskSource } from './vault.mjs';
import { createCache } from '../model.mjs';

const T = { timeout: 5000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = (files) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plans-'));
  made.push(root);
  for (const [rel, text] of Object.entries(files)) {
    const f = path.join(root, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  }
  return root;
};

test('a plan status becomes a category: its words when it has them, to do when it has none', T, () => {
  for (const [status, want] of [
    ['done on 2026-11-07 (session x)', 'done'], ['Done (2026-11-08). Slices 1-7', 'done'], ['closed by D4', 'done'],
    ['proposed 2026-11-08; waits for the yes', 'todo'], ['draft', 'todo'], ['approved 2026-11-08 ("Implemente")', 'todo'], [null, 'todo'],
    ['slice 1 done (2026-11-08); slices 2-6 wait', 'doing'], ['Phases 1 and 2 done. Next: Phase 3', 'doing'],
  ]) assert.equal(categoryOf(status), want, String(status));
  assert.equal(categoryOf('proposed', { archived: true }), 'done', 'an archived plan is finished, whatever it last said');
});

test('a plan folder is one task: id, its own title and status, and nothing of its body', T, () => {
  const root = tmp({
    'changes/041-perfil/plan.md': '# 041: perfil da unidade: e plano\n\nStatus: approved 2026-10-29\n\nBODY-MUST-NOT-LEAK\n',
    'changes/042-bold/plan.md': '# Plan 042: bold status\n\n**Status:** done on 2026-11-01\n',
    'changes/043-no-status/plan.md': '# 043 No status line\n\nGoal: BODY-MUST-NOT-LEAK\n',
    'changes/044-no-heading/plan.md': 'Just text, BODY-MUST-NOT-LEAK\n',
    'changes/045-no-plan-file/brief.md': '# Not the plan\n',
    'changes/archive/003-first/plan.md': '# 003 First\n',
    'changes/archive/003-second/plan.md': '# 003 Second\n',
    'changes/003-live/plan.md': '# 003 Live one\n',
    'other/900-not-bound/plan.md': '# 900 Not bound\n',
  });
  const tasks = planTasks(root, ['changes']);
  const by = new Map(tasks.map((t) => [t.id, t]));
  assert.deepEqual(by.get('plan-041'), { id: 'plan-041', title: '041 perfil da unidade', status: 'approved 2026-10-29', category: 'todo', path: 'changes/041-perfil/plan.md' });
  assert.equal(by.get('plan-042').status, 'done on 2026-11-01');
  assert.equal(by.get('plan-042').category, 'done');
  assert.equal(by.get('plan-043').status, null);
  assert.equal(by.get('plan-043').category, 'todo');
  assert.equal(by.get('plan-044').title, '044 no heading', 'with no heading, the folder names it');
  assert.equal(by.get('plan-045').title, '045 no plan file', 'a folder with no plan.md is still a task');
  assert.equal(by.get('plan-003').title, '003 Live one', 'a live plan keeps its number over an archived one');
  assert.equal(by.get('plan-003-first').category, 'done', 'a repeated number keeps its folder in the id');
  assert.equal(by.get('plan-003-second').category, 'done');
  assert.ok(!by.has('plan-900'), 'only the bound folders count');
  assert.ok(!JSON.stringify(tasks).includes('BODY-MUST-NOT-LEAK'));
});

test('a plan title and status are redacted and cut', T, () => {
  const root = tmp({ 'changes/050-x/plan.md': `# 050 ${'long '.repeat(60)}\n\nStatus: password=hunter2secretvalue ${'y'.repeat(200)}\n` });
  const [t] = planTasks(root, ['changes']);
  assert.ok(t.title.length <= 160);
  assert.ok(t.status.length <= 80);
  assert.ok(!t.status.includes('hunter2secretvalue'));
});

test('a repository with no plan folder gives no task', T, () => {
  assert.deepEqual(planTasks(tmp({ 'README.md': 'x' }), ['changes']), []);
});

const project = (dir, yaml, files = {}) => {
  const vault = tmp({ [`projects/${dir}/project.yaml`]: yaml, ...files });
  return { vault, p: { dir, id: dir } };
};

test('source: a project bound to its plans reads them from its repository, live', T, () => {
  const repo = tmp({ 'changes/001-one/plan.md': '# 001 One\n\nStatus: proposed\n' }).replaceAll('\\', '/');
  const { vault, p } = project('core', `id: core\nrepos:\n  app: { remote: "x/y", paths: ["${repo}", "${repo}-*"] }\nbindings:\n  tracker: { kind: none }\n  tasks: { source: plans, repo: app, dirs: [changes] }\n`);
  const s = taskSource(vault, p, createCache());
  assert.equal(s.source, 'plans');
  assert.equal(s.state, 'ok');
  assert.deepEqual(s.tasks.map((t) => t.id), ['plan-001']);
  assert.equal(s.error, null);
});

test('source: a plans binding that cannot be read says why, and is never an empty list that looks true', T, () => {
  const { vault, p } = project('x', 'id: x\nrepos:\n  app: { remote: "x/y", paths: ["C:/nowhere/at-all"] }\nbindings:\n  tasks: { source: plans, repo: app, dirs: [changes] }\n');
  const s = taskSource(vault, p, createCache());
  assert.equal(s.state, 'failed');
  assert.match(s.error, /changes/);
  const wrongRepo = project('y', 'id: y\nrepos: {}\nbindings:\n  tasks: { source: plans, repo: app, dirs: [changes] }\n');
  assert.equal(taskSource(wrongRepo.vault, wrongRepo.p, createCache()).state, 'failed');
});

test('source: a tracker reads the file its tool wrote; a failed read keeps the list and says why', T, () => {
  const yaml = 'id: j\nrepos: {}\nbindings:\n  tracker: { kind: jira, key: SHOP }\n';
  const ok = project('j', yaml, { 'projects/j/tickets/_tracker.yaml': 'project: j\nsource: jira\nsynced: "2026-11-08T12:00:00.000Z"\nfailed_at: null\nerror: null\ntasks:\n  - {id: SHOP-1, title: "Fix", status: "Dev In-Progress", category: doing, priority: High, url: "https://acme.atlassian.net/browse/SHOP-1"}\n' });
  const a = taskSource(ok.vault, ok.p, createCache());
  assert.equal(a.state, 'ok');
  assert.equal(a.synced, '2026-11-08T12:00:00.000Z');
  assert.equal(a.tasks[0].id, 'SHOP-1');
  assert.equal(a.tasks[0].category, 'doing');
  const blocked = project('j', yaml, { 'projects/j/tickets/_tracker.yaml': 'project: j\nsource: jira\nsynced: null\nfailed_at: "2026-11-08T12:00:00.000Z"\nerror: "not connected: set J_TOKEN"\ntasks: []\n' });
  const b = taskSource(blocked.vault, blocked.p, createCache());
  assert.equal(b.state, 'not_connected');
  assert.match(b.error, /set J_TOKEN/);
  const failed = project('j', yaml, { 'projects/j/tickets/_tracker.yaml': 'project: j\nsource: jira\nsynced: "2026-11-07T12:00:00.000Z"\nfailed_at: "2026-11-08T12:00:00.000Z"\nerror: "Jira answered 500"\ntasks:\n  - {id: SHOP-1, title: "Fix", category: todo}\n' });
  const c = taskSource(failed.vault, failed.p, createCache());
  assert.equal(c.state, 'failed');
  assert.equal(c.tasks.length, 1, 'the last list stays');
});

test('plan 063 S1: a tracker source carries its board\'s columns, each with its status names; a malformed column is dropped', T, () => {
  const yaml = 'id: j\nrepos: {}\nbindings:\n  tracker: { kind: jira, key: SHOP, columns_board: 7 }\n';
  const file = 'project: j\nsource: jira\nsynced: "2026-11-08T12:00:00.000Z"\nerror: null\ncolumns_error: "board columns: Jira answered 500"\ncolumns:\n  - {name: "To Do", statuses: [Triage, "Tarefas pendentes"]}\n  - {name: Done, statuses: []}\n  - {statuses: [X]}\ntasks: []\n';
  const j = project('j', yaml, { 'projects/j/tickets/_tracker.yaml': file });
  const s = taskSource(j.vault, j.p, createCache());
  assert.deepEqual(s.columns, [{ name: 'To Do', statuses: ['Triage', 'Tarefas pendentes'] }, { name: 'Done', statuses: [] }]);
  assert.equal(s.columns_error, 'board columns: Jira answered 500');
  assert.equal(s.state, 'ok', 'the columns never fail the source');
  const sp = project('j', yaml, { 'projects/j/tickets/_tracker.yaml': 'project: j\nsource: jira\nsynced: null\nerror: null\ntasks:\n  - {id: SHOP-1, sprint: {name: "Sprint 7", state: active}}\n  - {id: SHOP-2, sprint: {name: "Sprint 8", state: weird}}\n  - {id: SHOP-3}\n' });
  assert.deepEqual(taskSource(sp.vault, sp.p, createCache()).tasks.map((t) => t.sprint), [{ name: 'Sprint 7', state: 'active' }, { name: 'Sprint 8', state: 'future' }, null], 'plan 063 S1b: the sprint passes, an unknown state reads as future');
  const none = project('k', 'id: k\nrepos: {}\nbindings:\n  tracker: { kind: clickup }\n');
  assert.deepEqual(taskSource(none.vault, none.p, createCache()).columns, []);
});

test('source: a tracker never read, or none bound, says so', T, () => {
  const never = project('k', 'id: k\nrepos: {}\nbindings:\n  tracker: { kind: clickup }\n');
  const a = taskSource(never.vault, never.p, createCache());
  assert.equal(a.source, 'clickup');
  assert.equal(a.state, 'not_connected');
  assert.deepEqual(a.tasks, []);
  assert.ok(a.error);
  const none = project('n', 'id: n\nrepos: {}\nbindings:\n  tracker: { kind: none }\n');
  assert.deepEqual(taskSource(none.vault, none.p, createCache()), { project: 'n', source: null, state: 'none', synced: null, error: null, tasks: [], where: null, keys: [], steps: [], facets: [], filters: [], filter_error: null, cited: [], columns: [], columns_error: null });
});

test('source: a tracker names where it reads and its keys; one not connected carries the steps, from key names only', T, () => {
  const yaml = 'id: j\nrepos: {}\negress: [model]\nbindings:\n  tracker: { kind: jira, key: SHOP, site: "https://acme.atlassian.net", user_env: J_USER, token_env: J_TOKEN }\n';
  const blocked = project('j', yaml, { 'projects/j/tickets/_tracker.yaml': 'project: j\nsource: jira\nsynced: null\nfailed_at: "2026-11-08T12:00:00.000Z"\nerror: "not connected: project.yaml egress does not allow tracker:jira-api"\ntasks: []\n' });
  const b = taskSource(blocked.vault, blocked.p, createCache(), { secrets: new Set(['J_USER', 'J_TOKEN']) });
  assert.equal(b.where, 'acme.atlassian.net');
  assert.deepEqual(b.keys, ['J_USER', 'J_TOKEN']);
  assert.deepEqual(b.steps.map((s) => s.done), [true, true, false, false]);
  const ok = project('j', yaml, { 'projects/j/tickets/_tracker.yaml': 'project: j\nsource: jira\nsynced: "2026-11-08T12:00:00.000Z"\nfailed_at: null\nerror: null\ntasks: []\n' });
  assert.deepEqual(taskSource(ok.vault, ok.p, createCache(), { secrets: new Set() }).steps, [], 'a connected source needs no guide');
});

test('plan 063 S2: a project\'s launch: each repository\'s first folder that is no pattern, its type map and default, unknown keys dropped', T, async () => {
  const { projectMeta } = await import('./vault.mjs');
  const vault = tmp({ 'projects/w/project.yaml': 'id: w\nbindings:\n  launch:\n    default_repo: fe\n    types: { fe: ["FE Task"], bff: ["BE Task"], gone: ["X"] }\n' });
  const p = { id: 'w', dir: 'w', repos: [{ key: 'fe', remote: 'https://h/acme/web.git', paths: ['C:/w/web-*', 'C:/w/web'] }, { key: 'bff', remote: 'https://h/acme/api.git', paths: ['C:/w/api'] }, { key: 'x', remote: '', paths: ['C:/w/x-*'] }] };
  assert.deepEqual(projectMeta(vault, p, createCache()).launch, {
    repos: [{ key: 'fe', name: 'web', path: 'C:/w/web' }, { key: 'bff', name: 'api', path: 'C:/w/api' }],
    default_repo: 'fe', types: { fe: ['FE Task'], bff: ['BE Task'] },
  });
  const bare = tmp({ 'projects/w/project.yaml': 'id: w\nbindings:\n  launch:\n    default_repo: nope\n' });
  assert.deepEqual(projectMeta(bare, p, createCache()).launch.default_repo, null);
  assert.deepEqual(projectMeta(bare, null, createCache()).launch, { repos: [], default_repo: null, types: {} });
});
