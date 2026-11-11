// Plan 032 slice 2: the flow board of Work and of a project's page. Offline, over the fixture snapshot plus a project bound
// to its plans and one bound to a tracker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toYaml } from '../../../../run-log/log.mjs';
import { NOW, fixture, iso } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { route } from '../routes.js';
import { S } from '../state.js';
import { trackerRefresh } from './flowboard.js';
import { tfOpen, tfPick, tfReset } from './taskfilters.js';

const T = { timeout: 20000 };
const f = fixture();
const EVIL = '<img src=x onerror=alert(1)>';
const repo = path.join(f.vault, 'repo-p2').replaceAll('\\', '/');
const remote = (number, o = {}) => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/shop-web', number, title: `Title of ${number}`, url: '', state: 'open', ci: 'green', review: 'none', branch: 'x', created: iso(900), updated: iso(800), merged: null, closed: null, ...o }] });
const files = {
  'projects/p2/project.yaml': `id: p2\nname: "plans-repo"\nrepos:\n  app: { remote: "https://example.invalid/acme/plans-repo.git", paths: ["${repo}"] }\nbindings:\n  tracker: { kind: none }\n  tasks: { source: plans, repo: app, dirs: [changes] }\n`,
  'projects/p2/tickets/plan-012/logs/notes.yaml': `- {ts: "${iso(52)}", result: partial, title: "Slice", left: "more"}\n`,
  'projects/p2/tickets/plan-016/logs/notes.yaml': `- {ts: "${iso(40000)}", result: partial, title: "Old slice", left: "more"}\n`,
  'projects/p2/tickets/plan-017/logs/notes.yaml': `- {ts: "${iso(40000)}", result: ok, title: "Old slice"}\n`,
  'repo-p2/changes/016-quiet/plan.md': '# 016 Quiet for days\n\nStatus: approved\n',
  'repo-p2/changes/017-done/plan.md': '# 017 Done long ago\n\nStatus: done on 2026-10-01\n',
  'repo-p2/changes/012-worked/plan.md': '# 012 Worked on\n\nStatus: approved\n',
  'repo-p2/changes/013-proposed/plan.md': `# 013 Nobody started ${EVIL}\n\nStatus: proposed\n`,
  'repo-p2/changes/014-done/plan.md': '# 014 Finished\n\nStatus: done on 2026-11-01\n',
  'repo-p2/changes/015-silent/plan.md': '# 015 No status line\n',
  'projects/p3/project.yaml': 'id: p3\nname: "shop-web + shop-api"\nrepos:\n  fe: { remote: "https://example.invalid/acme/shop-web.git" }\n  bff: { remote: "https://example.invalid/acme/shop-api.git" }\nbindings:\n  tracker: { kind: jira, key: SHOP }\n',
  'projects/p3/tickets/_tracker.yaml': `project: p3\nsource: jira\nsynced: "${iso(5)}"\nfailed_at: null\nerror: null\nfacets:\n  - {key: fixVersions, label: "Fix versions"}\nfilters:\n  - {name: "Only SHOP-2", ids: [SHOP-2]}\ntasks:\n  - {id: SHOP-1, title: "Not started", status: "To Do", category: todo, priority: High, url: "https://acme.atlassian.net/browse/SHOP-1", facets: {fixVersions: ["3.32.0"]}}\n  - {id: SHOP-2, title: "Has a PR", status: "Tarefas pendentes", category: todo, url: "https://acme.atlassian.net/browse/SHOP-2", facets: {fixVersions: ["3.33.0"]}}\n`,
  'projects/p3/tickets/SHOP-2/remote.yaml': remote(70),
  'projects/p3/tickets/SHOP-2/logs/notes.yaml': `- {ts: "${iso(40)}", result: partial, title: "Started"}\n`,
  'projects/p4/project.yaml': 'id: p4\nname: "unread-repo"\nrepos: {}\nbindings:\n  tracker: { kind: clickup }\n',
};
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(f.vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
const { generated, ...rest } = lite(buildSnapshot(f.opts));
const P = { version: 'v1', generated, ...rest, error: null };

const realNow = Date.now;
const at = async (hash, o = {}) => {
  Object.assign(S, { snap: P, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: false, older: false, group: 'flow', project: 'all', repo: 'all', resolved: new Map(), recent: false, ...o });
  Date.now = () => NOW;
  try { return String(await route(hash)); } finally { Date.now = realNow; }
};
/** The markup of one column, by its heading. */
const column = (page, name) => {
  const parts = page.split('class="fcol"');
  const hit = parts.find((p) => p.includes(`class="fcol-t">${name}`));
  assert.ok(hit, `no column ${name}`);
  return hit;
};
const FLOW = ['Pending', 'In progress', 'Code review', 'Merged / Done'];

test('the columns read in the order of the work, numbered, on Work and on a project\'s page', T, async () => {
  for (const hash of ['#/work', '#/p/p2', '#/p/p3']) {
    const page = await at(hash);
    const at_ = FLOW.map((name) => page.indexOf(`class="fcol-t">${name}`));
    assert.ok(at_.every((x) => x > 0), `${hash}: every column`);
    assert.deepEqual([...at_].sort((a, b) => a - b), at_, `${hash}: in order`);
  }
});

test('a card on the flow board carries the seven dots of its delivery pipeline and its station (plan 037)', T, async () => {
  const page = await at('#/work');
  const cards = page.split('<article class="wcard ').slice(1).filter((c) => c.includes('class="dmini"'));
  assert.ok(cards.length, 'cards with their pipeline');
  for (const c of cards) assert.equal((c.split('class="dmini"')[1].split('</span>')[0].match(/class="dm /g) ?? []).length >= 6, true);
  assert.match(cards[0], /class="stg-name">[A-Z]/);
  assert.doesNotMatch(cards.join(''), /class="pill holder/, 'the flow board names no holder on a card');
});

test('Flow, State and Feature are one control, and Flow is its own choice: State still draws today\'s board', T, async () => {
  const page = await at('#/p/p2');
  assert.match(page, /<button class="on" data-group="flow">Flow<\/button>/);
  assert.match(page, /data-group="status">State</);
  const state = await at('#/p/p2', { group: 'status' });
  assert.doesNotMatch(state, /class="fcol"/);
  assert.match(state, /class="col-head"/);
});

test('plans as a source: a plan nobody started is Pending under its own title, worked on is In progress, done is last', T, async () => {
  const page = await at('#/p/p2');
  const pending = column(page, 'Pending');
  assert.match(pending, /013 Nobody started/);
  assert.match(pending, /#\/t\/repo-p2\/plan-013/, 'it opens, addressed by its repository folder');
  assert.match(column(page, 'In progress'), /012 Worked on/);
  assert.match(column(page, 'Merged / Done'), /014 Finished/);
  assert.ok(!page.includes('<img src=x'), 'a plan title never becomes markup');
});

test('a tracker\'s board has a Refresh button, which posts and says it is reading; plans read live, so they have none', T, async () => {
  assert.match(await at('#/p/p3'), /data-tracker-refresh/);
  assert.doesNotMatch(await at('#/p/p2'), /data-tracker-refresh/);
  const posts = [];
  await trackerRefresh({ post: async (p) => { posts.push(p); return {}; } });
  assert.deepEqual(posts, ['/api/tracker/refresh']);
  assert.match(await at('#/p/p3'), /data-tracker-refresh disabled[^>]*>Reading…/);
  S.trackerReading = false;
});

test('"Recent only", the default, keeps the queue: a task nobody started is no old work', T, async () => {
  assert.match(column(await at('#/p/p2', { recent: true }), 'Pending'), /013 Nobody started/);
});

test('a task its source lists as open stays under "Recent only" however old its work, and shows once', T, async () => {
  const page = await at('#/p/p2', { recent: true });
  assert.match(column(page, 'In progress'), /016 Quiet for days/);
  assert.equal(page.split('016 Quiet for days').length - 1, 1);
  assert.doesNotMatch(column(page, 'Merged / Done'), /017 Done long ago/, 'finished and quiet: that one folds');
});

test('a plan with no status line and no work folds apart: nobody can say it is to do', T, async () => {
  const page = await at('#/p/p2');
  assert.doesNotMatch(column(page, 'Pending'), /015 No status line/);
  assert.match(column(page, 'Pending'), /1 plan with no status line/);
  const open = await at('#/p/p2', { show: new Set(['flow-nostatus']) });
  assert.match(column(open, 'Pending'), /015 No status line/);
});

test('a tracker as a source: its task links out, keeps its status, and a PR puts it in code review with a sentence', T, async () => {
  const page = await at('#/p/p3');
  const pending = column(page, 'Pending');
  assert.match(pending, /Not started/);
  assert.match(pending, /To Do/);
  assert.match(pending, /High/);
  const review = column(page, 'Code review');
  assert.match(review, /SHOP-2/);
  assert.match(review, /Jira says .*Tarefas pendentes.*PR #70 is open/);
  assert.match(review, /asks you|working|problem|to review|no conclusion|work left/, 'the state chip stays on the card');
});

test('each project says where its tasks come from, and an unread source is never an empty list that looks true', T, async () => {
  assert.match(await at('#/p/p2'), /Plans in the repository.*6 tasks/s);
  const tracker = await at('#/p/p3');
  assert.match(tracker, /Jira/);
  assert.match(tracker, /updated/);
  const unread = await at('#/p/p4');
  assert.match(unread, /ClickUp/);
  assert.match(column(unread, 'Pending'), /not connected|not read yet/i);
  assert.doesNotMatch(column(unread, 'Pending'), /Nothing/);
  // Owner, 2026-11-11: an unread source guides the owner, step by step, to connect it with keys of its own.
  assert.match(column(unread, 'Pending'), /<ol class="fsteps"/);
  assert.match(column(unread, 'Pending'), /team: &lt;workspace id&gt;.*secrets\.env.*tracker:clickup-api.*Refresh/s);
  assert.match(await at('#/p/a'), /No source of truth/, 'a project with none says so');
});

test('a task shows its repositories, "no repository yet" when no work touched it, and the board filters by repository', T, async () => {
  const page = await at('#/p/p3');
  assert.match(column(page, 'Code review'), /shop-web/);
  assert.match(column(page, 'Pending'), /no repository yet/);
  assert.match(page, /id="f-repo"/);
  const one = await at('#/p/p3', { repo: 'shop-web' });
  assert.match(one, /SHOP-2/);
  assert.doesNotMatch(column(one, 'Pending'), /Not started/);
  const other = await at('#/p/p3', { repo: 'shop-api' });
  assert.doesNotMatch(other, /Has a PR/);
  assert.doesNotMatch(await at('#/p/p2'), /id="f-repo"/, 'one repository: nothing to filter');
});

test('a task nobody started opens a page of its own, saying so', T, async () => {
  const page = await at('#/t/p3/SHOP-1');
  assert.match(page, /Not started/);
  assert.match(page, /Nobody has worked on it yet/);
  assert.match(page, /https:\/\/acme\.atlassian\.net\/browse\/SHOP-1/);
  assert.match(await at('#/t/p2/plan-013'), /changes\/013-proposed\/plan\.md/);
  assert.match(await at('#/t/p3/NOPE-1'), /No subject NOPE-1/);
});

test('the filter by name also finds a task with no work', T, async () => {
  assert.match(column(await at('#/p/p3', { q: 'not started' }), 'Pending'), /Not started/);
  assert.doesNotMatch(column(await at('#/p/p3', { q: 'zzz' }), 'Pending'), /Not started/);
});

test('owner, 2026-11-11: a project\'s filters come from its tracker file, and a pick hides its own cards only', T, async () => {
  tfReset();
  tfOpen('p3');
  const before = await at('#/work');
  assert.match(before, /Filters · <b>shop-web \+ shop-api<\/b>/);
  assert.match(before, /Fix versions/);
  assert.match(before, /Saved in Jira/);
  assert.match(column(before, 'Pending'), /SHOP-1/);
  const plans = (p) => (p.match(/plan-01\d/g) ?? []).length;
  tfPick('p3', 'fixVersions', '3.33.0');
  const after = await at('#/work');
  assert.doesNotMatch(column(after, 'Pending'), /SHOP-1/, 'the other version is gone');
  assert.match(column(after, 'Code review'), /SHOP-2/, 'the picked version stays, wherever its card is');
  assert.ok(plans(before) > 0, 'the plans project has cards on the board');
  assert.equal(plans(after), plans(before), 'another project\'s cards all stay');
  assert.match(await at('#/work', { group: 'state' }), /Filters ·/, 'the board by state has the same filters');
  tfReset();
});

test('plan 044: a source that is not connected says so in words; the configuration detail is in its tooltip and its steps', T, async () => {
  const snap = { ...P, sources: P.sources.map((s) => (s.project === 'p4' ? { ...s, error: 'not connected: project.yaml egress does not allow tracker:clickup-api' } : s)) };
  const page = await at('#/p/p4', { snap });
  const shown = page.replace(/title="[^"]*"/g, '');
  assert.match(column(page, 'Pending'), /ClickUp · not connected/);
  assert.doesNotMatch(shown, /project\.yaml egress/, 'a configuration error is no sentence for the owner');
  assert.match(page, /title="not connected: project\.yaml egress does not allow tracker:clickup-api"/, 'the detail stays a hover away');
});

test('plan 044 D10: the board card\'s play is Start work for that task, by that name', T, async () => {
  const pending = column(await at('#/p/p3'), 'Pending');
  const play = /<button class="fplay"[^>]*>/.exec(pending)?.[0];
  assert.ok(play, 'a pending tracker task has its play');
  assert.match(play, /aria-label="Start work on [^"]+"/);
  assert.match(play, /title="Start work: pick a playbook, its folder and a prompt"/);
});
