// @ts-check
// Plan 063 S1: the v2 board renders over a snapshot: the tracker board's columns in order, the Later fold, a source not
// connected or failed, and every store text escaped once (the cockpit's Rule 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewBoard, pickProject } from './board.js';
import { fixture } from '../../test/fixture.mjs';
import { buildSnapshot } from '../../model.mjs';
import { lite } from '../../serve.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-24T12:00:00Z');
const EVIL = '<img src=x onerror=alert(1)>';
const task = (id, status, over = {}) => ({ id, title: `Fix ${id}`, status, category: 'doing', priority: 'High', type: 'Bug', url: `https://acme.atlassian.net/browse/${id}`, ...over });
const source = (over = {}) => ({
  project: 'shop', source: 'jira', state: 'ok', synced: '2026-11-24T11:57:00Z', error: null, where: 'acme.atlassian.net', keys: [], steps: [], facets: [], filters: [], filter_error: null, cited: [],
  columns: [
    { name: 'To Do', statuses: ['Tarefas pendentes'] }, { name: 'In Progress', statuses: ['Dev In-Progress'] },
    { name: 'Waiting PR Review', statuses: ['Waiting PR Review'] }, { name: 'Ready for Testing', statuses: ['Ready for Testing'] },
  ],
  columns_error: null,
  tasks: [task('SHOP-1', 'Tarefas pendentes', { category: 'todo' }), task('SHOP-2', 'Dev In-Progress', { title: EVIL }), task('SHOP-3', 'Ready for Testing')],
  ...over,
});
const snap = (src = source(), projects = [{ id: 'shop', slug: 'shop-web', name: 'Shop web' }]) => ({ projects, sources: [src] });
const text = (h) => String(h);

test('plan 063 S1: the columns in the board\'s order, each card in its status\'s column, its key linking to the ticket page', T, () => {
  const out = text(viewBoard({ snap: snap(), ui: {}, now: NOW }));
  const order = ['To Do', 'In Progress', 'Waiting PR Review'].map((n) => out.indexOf(`>${n}<`));
  assert.ok(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1])), 'in the board\'s order');
  assert.ok(out.indexOf('SHOP-1') > order[0] && out.indexOf('SHOP-1') < order[1]);
  assert.ok(out.includes('href="#shop-web/t/SHOP-2"'), 'a card opens its v2 ticket page (S4)');
  assert.ok(out.includes('href="https://acme.atlassian.net/browse/SHOP-2"'), 'and its tracker');
  assert.ok(out.includes('synced 3 min ago'));
});

test('plan 063 S1: the columns after review fold into Later, opened on request', T, () => {
  const closed = text(viewBoard({ snap: snap(), ui: {}, now: NOW }));
  assert.ok(closed.includes('data-v2-later'), 'a toggle');
  assert.ok(!closed.includes('SHOP-3'), 'a folded card is not drawn');
  assert.match(closed, /Later[^<]*<[^>]*>1</, 'the toggle counts its cards');
  const open = text(viewBoard({ snap: snap(), ui: { later: true }, now: NOW }));
  assert.ok(open.includes('>Ready for Testing<') && open.includes('SHOP-3'));
});

test('plan 063 S1: a store text is escaped once, never markup', T, () => {
  const out = text(viewBoard({ snap: snap(), ui: {}, now: NOW }));
  assert.ok(!out.includes(EVIL));
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!out.includes('&amp;lt;'), 'not twice');
});

test('plan 063 S1: a source not connected shows its steps; a failed one keeps its last list and says why', T, () => {
  const nc = text(viewBoard({ snap: snap(source({ state: 'not_connected', error: 'not connected: set SHOP_JIRA_TOKEN', tasks: [], steps: [{ done: true, text: 'Bind the tracker' }, { done: false, text: 'Set SHOP_JIRA_TOKEN' }] })), ui: {}, now: NOW }));
  assert.ok(nc.includes('Set SHOP_JIRA_TOKEN'));
  assert.ok(!nc.includes('class="v2-col"'), 'no empty board as if nothing were to do');
  const failed = text(viewBoard({ snap: snap(source({ state: 'failed', error: 'Jira answered 500' })), ui: {}, now: NOW }));
  assert.ok(failed.includes('Jira answered 500') && failed.includes('SHOP-1'));
  const cols = text(viewBoard({ snap: snap(source({ columns: [], columns_error: 'board columns: Jira answered 404' })), ui: {}, now: NOW }));
  assert.ok(cols.includes('board columns: Jira answered 404') && cols.includes('>In progress<'), 'the categories stand in');
});

test('plan 063 S1: the project picked, else the first with a tracker; no tracker anywhere says so', T, () => {
  const s = { projects: [{ id: 'a', slug: 'a', name: 'A' }, { id: 'b', slug: 'b-web', name: 'B' }], sources: [{ ...source(), project: 'a', source: null, state: 'none' }, { ...source(), project: 'b' }] };
  assert.equal(pickProject(s, null), 'b');
  assert.equal(pickProject(s, 'b-web'), 'b');
  assert.equal(pickProject(s, 'nope'), 'b');
  const none = text(viewBoard({ snap: { projects: [], sources: [] }, ui: {}, now: NOW }));
  assert.match(none, /No project has a task source/);
});

test('plan 063 S1: the snapshot of the v1 fixture, as the page receives it, renders every project without throwing', { timeout: 20000 }, () => {
  const { generated, ...s } = lite(buildSnapshot(fixture().opts));
  assert.ok(s.projects.length);
  for (const p of s.projects) for (const later of [false, true]) assert.ok(text(viewBoard({ snap: s, ui: { project: p.slug, later }, now: NOW })).length > 0);
});

// --- plan 063 S1b ------------------------------------------------------------------------------------------------------------
const sprinted = () => source({ tasks: [
  task('SHOP-10', 'Dev In-Progress', { type: 'História', subtask_keys: ['SHOP-11', 'SHOP-12'], sprint: { name: 'Sprint 7', state: 'active' } }),
  task('SHOP-11', 'Tarefas pendentes', { type: 'FE Task', subtask: true, parent: 'SHOP-10', parent_title: `Story ${EVIL}`, sprint: { name: 'Sprint 7', state: 'active' } }),
  task('SHOP-20', 'Tarefas pendentes', { sprint: { name: 'Sprint 8', state: 'future' } }),
  task('SHOP-30', 'Tarefas pendentes', { sprint: null }),
] });

test('plan 063 S1b: the sprint switch, Active sprint by default with its name and counts; Backlog and All on request', T, () => {
  const out = text(viewBoard({ snap: snap(sprinted()), ui: {}, now: NOW }));
  assert.match(out, /data-v2-sprint="active"[^>]*aria-pressed="true"/);
  assert.ok(out.includes('Sprint 7'));
  assert.ok(out.includes('SHOP-10') && !out.includes('SHOP-20') && !out.includes('SHOP-30'));
  const backlog = text(viewBoard({ snap: snap(sprinted()), ui: { sprint: 'backlog' }, now: NOW }));
  assert.ok(backlog.includes('SHOP-20') && backlog.includes('SHOP-30') && !backlog.includes('>SHOP-10<'));
  assert.equal((text(viewBoard({ snap: snap(sprinted()), ui: { sprint: 'all' }, now: NOW })).match(/class="v2-card /g) ?? []).length, 4);
  assert.ok(!text(viewBoard({ snap: snap(), ui: {}, now: NOW })).includes('data-v2-sprint'), 'no sprints, no switch');
});

test('plan 063 S1b: a subtask is its own card with its story, a story counts its subtasks, each card carries its kind', T, () => {
  const out = text(viewBoard({ snap: snap(sprinted()), ui: {}, now: NOW }));
  assert.match(out, /class="v2-card v2-k-subtask"[\s\S]*SHOP-11/);
  assert.match(out, /class="v2-card v2-k-story"[\s\S]*SHOP-10/);
  assert.ok(out.includes('href="https://acme.atlassian.net/browse/SHOP-10"'), 'the story\'s key links to it');
  assert.ok(out.includes(`Story &lt;img src=x onerror=alert(1)&gt;`), 'the story\'s title, escaped');
  assert.ok(out.includes('2 subtasks'));
  assert.ok(text(viewBoard({ snap: snap(), ui: {}, now: NOW })).includes('v2-k-bug'));
});

// --- plan 063 S2 -------------------------------------------------------------------------------------------------------------
test('plan 063 S2: each card plays its playbook, a subtask via its story; an agent at work shows on its cards and the strip', T, () => {
  const out = text(viewBoard({ snap: snap(sprinted()), ui: { sprint: 'all' }, now: NOW }));
  assert.match(out, /data-v2-play="SHOP-10">▶ Feature Development/);
  assert.match(out, /data-v2-play="SHOP-11"[^>]*>▶ via story/);
  assert.match(out, /data-v2-play="SHOP-20">▶ Bug Resolution/, 'the fixture\'s task type is Bug');
  const agents = new Map([['SHOP-10', { id: 'j1', driven: true, playbook: 'feature-development', started: '2026-11-24T11:48:00Z', ticket: 'SHOP-10' }], ['SHOP-11', { id: 'j1', driven: true, playbook: 'feature-development', started: '2026-11-24T11:48:00Z', ticket: 'SHOP-10' }]]);
  const busy = text(viewBoard({ snap: snap(sprinted()), ui: { sprint: 'all' }, now: NOW, agents }));
  assert.equal((busy.match(/class="v2-run" data-v2-watch="j1"/g) ?? []).length, 2, 'the story and its subtask in scope');
  assert.ok(!busy.includes('data-v2-play="SHOP-10"'));
  assert.equal((busy.match(/class="v2-agent" data-v2-watch="j1"/g) ?? []).length, 1, 'one chip per agent');
  assert.ok(busy.includes('12 min'));
});

// Plan 063 S3: review signals on the board.
const prOf = (number, o = {}) => ({ repo: 'acme/web', number, title: `PR ${number}`, url: `https://bitbucket.org/acme/web/pull-requests/${number}`, state: 'open', ci: 'red', review: 'review_required', pending: 2, ...o });

test('plan 063 S3: a card with open threads shows its PR and offers Resolve; a clean one keeps its playbook', T, () => {
  const s = { ...snap(), subjects: [{ project: 'shop', subject: 'SHOP-2', remote: { synced: null, prs: [prOf(41)] } }], open_prs: [{ project: 'shop', synced: null, prs: [prOf(42, { ticket: 'SHOP-1', pending: 0, ci: 'green' })] }] };
  const out = text(viewBoard({ snap: s, ui: { sprint: 'all' }, now: NOW }));
  assert.match(out, /data-v2-play="SHOP-2" data-v2-pb="pr-feedback" data-v2-pr="https:\/\/bitbucket\.org\/acme\/web\/pull-requests\/41">▶ Resolve/);
  assert.match(out, /PR #41<\/a> <span class="v2-dot v2-ci-red"[^>]*><\/span> <span class="v2-pr-ask">2 pending/);
  assert.match(out, /PR #42<\/a>/, 'a PR with no folder yet, matched by its ticket');
  assert.match(out, /data-v2-play="SHOP-1">▶ Bug Resolution/, 'no thread open: the card keeps its own playbook');
});

test('plan 063 S3: others\' PRs that ask a review come first, with Review; their texts escaped once', T, () => {
  const s = { ...snap(), reviews: [{ project: 'shop', synced: null, prs: [prOf(7, { title: EVIL, author: EVIL, ticket: 'SHOP-9', mine: false })] }] };
  const out = text(viewBoard({ snap: s, ui: {}, now: NOW }));
  assert.ok(out.indexOf('>Review requests<') < out.indexOf('>To Do<'), 'first on the board');
  assert.match(out, /data-v2-review="https:\/\/bitbucket\.org\/acme\/web\/pull-requests\/7">▶ Review/);
  assert.ok(!out.includes(EVIL) && out.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!text(viewBoard({ snap: snap(), ui: {}, now: NOW })).includes('Review requests'), 'none: no column');
  const busy = text(viewBoard({ snap: s, ui: {}, now: NOW, agents: new Map([['PR:HTTPS://BITBUCKET.ORG/ACME/WEB/PULL-REQUESTS/7', { id: 's-9', playbook: 'pr-review', started: '2026-11-24T11:50:00Z', ticket: 'SHOP-9' }]]) }));
  assert.match(busy, /data-v2-watch="s-9"/, 'a review at work shows its agent');
});

// Plan 063 S4: the ticket page.
test('plan 063 S4: the ticket shows each run with its phases, result, time, tokens and cost, and the totals; store texts escaped once', async () => {
  const { viewTicket } = await import('./ticket.js');
  const data = { project: 'shop', id: 'SHOP-2', title: EVIL, totals: { runs: 2, wall_min: 160, active_min: 60, tokens_new: 1700, cost_usd: 2.25, review_rounds: 2, gates_failed: 1, returns: 1, cost_missing: 0 },
    runs: [
      { id: 'r2', folder: 'pr-feedback-r1', playbook: 'pr-feedback', status: 'partial', verdict: EVIL, started: '2026-11-22T09:00:00Z', phases: [], sessions: 1, wall_min: 40, active_min: 10, wait_min: 30, tokens_new: 200, cost_usd: 0.25, review_rounds: 0, gates_failed: 0, returns: 0, cost_missing: 0 },
      { id: 'r1', folder: 'feature-development-r1', playbook: 'feature-development', status: 'done', verdict: null, started: '2026-11-20T10:00:00Z', phases: [{ key: 'map', title: 'Map', status: 'done', gates: 1, failed: 0 }, { key: 'build', title: EVIL, status: 'failed', gates: 2, failed: 1 }], sessions: 2, wall_min: 120, active_min: 50, wait_min: 70, tokens_new: 1500, cost_usd: 2, review_rounds: 2, gates_failed: 1, returns: 1, cost_missing: 0 },
    ] };
  const out = text(viewTicket({ snap: snap(), project: { id: 'shop', slug: 'shop-web' }, id: 'SHOP-2', data, now: NOW }));
  assert.ok(out.indexOf('PR Feedback') < out.indexOf('Feature Development'), 'newest first');
  assert.match(out, /v2-badge-ok">done/);
  assert.match(out, /2h 0m|2 h|120/);
  assert.match(out, /US\$ 2\.25/);
  assert.match(out, /2 review rounds · 1 failed gate · 1 return/);
  assert.match(out, /v2-phase v2-phase-bad/);
  assert.match(out, /href="#shop-web">← Board/);
  assert.ok(!out.includes(EVIL) && out.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.match(text(viewTicket({ snap: snap(), project: { id: 'shop', slug: 'shop-web' }, id: 'SHOP-2', data: { ...data, runs: [] }, now: NOW })), /No playbook has run on this ticket yet/);
  assert.match(text(viewTicket({ snap: snap(), project: { id: 'shop', slug: 'shop-web' }, id: 'SHOP-2', data: null, error: EVIL.replace('<', '&'), now: NOW })), /could not be read/);
});
