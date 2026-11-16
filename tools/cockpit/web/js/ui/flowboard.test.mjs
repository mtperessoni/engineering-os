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
import { inProgressCount, trackerRefresh } from './flowboard.js';
import { laneOf } from '../../../shared/tasks.mjs';
import { taskCard } from './taskboard.js';
import { tfPick, tfReset } from './taskfilters.js';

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
  'projects/p3/project.yaml': 'id: p3\nname: "shop-web + shop-api"\nrepos:\n  fe: { remote: "https://example.invalid/acme/shop-web.git" }\n  bff: { remote: "https://example.invalid/acme/shop-api.git" }\nbindings:\n  tracker: { kind: jira, key: SHOP, key_prefix: SHOP }\n',
  'projects/p3/tickets/_tracker.yaml': `project: p3\nsource: jira\nsynced: "${iso(5)}"\nfailed_at: null\nerror: null\nfacets:\n  - {key: fixVersions, label: "Fix versions"}\nfilters:\n  - {name: "Only SHOP-2", ids: [SHOP-2]}\ntasks:\n  - {id: SHOP-1, title: "Not started", status: "To Do", category: todo, priority: High, url: "https://acme.atlassian.net/browse/SHOP-1", facets: {fixVersions: ["3.32.0"]}}\n  - {id: SHOP-2, title: "Has a PR", status: "Tarefas pendentes", category: todo, url: "https://acme.atlassian.net/browse/SHOP-2", facets: {fixVersions: ["3.33.0"]}}\n  - {id: SHOP-3, title: "Waits for its review", status: "Waiting PR Review", category: doing, url: "https://acme.atlassian.net/browse/SHOP-3", facets: {fixVersions: ["3.33.0"]}}\n  - {id: SHOP-4, title: "Reviewed and closed", status: "Code Review Done", category: done, url: "https://acme.atlassian.net/browse/SHOP-4", facets: {fixVersions: ["3.33.0"]}}\n  - {id: SHOP-20, title: "The story", status: "In Progress", category: doing, type: Story, url: "https://acme.atlassian.net/browse/SHOP-20", subtask: false, subtasks: [SHOP-21, SHOP-22]}\n  - {id: SHOP-21, title: "Its front end part", status: "Dev In-Progress", category: doing, type: "FE Task", url: "https://acme.atlassian.net/browse/SHOP-21", subtask: true, parent: SHOP-20, parent_title: "The story"}\n  - {id: SHOP-40, title: "A story of others' subtasks", status: "To Do", category: todo, type: Story, subtask: false, subtasks: [SHOP-41, SHOP-42]}\n  - {id: SHOP-31, title: "My part of theirs", status: "To Do", category: todo, type: "FE Task", url: "https://acme.atlassian.net/browse/SHOP-31", subtask: true, parent: SHOP-30, parent_title: "Their story", parent_status: "In Progress", parent_category: doing}\ncited:\n  - {id: SHOP-9, title: "Closed there", status: "Done", category: done, assignee: me, read: "${iso(10)}"}\n`,
  'projects/p3/tickets/SHOP-2/remote.yaml': remote(70),
  'projects/p3/tickets/SHOP-2/logs/notes.yaml': `- {ts: "${iso(40)}", result: partial, title: "Started"}\n`,
  // Plan 047: a PR whose branch names no ticket, worked on: Jira does not list it, so Tickets counts it on one line.
  'projects/p3/tickets/pr-shop-web-71/remote.yaml': remote(71, { branch: 'chore/bump-deps' }),
  'projects/p3/tickets/pr-shop-web-71/logs/notes.yaml': `- {ts: "${iso(30)}", result: partial, title: "Reviewed", left: "answer the comments"}\n`,
  // Plan 047: a subject a session named in words is no Jira ticket; a ticket with work Jira lists for someone else is one.
  'projects/p3/tickets/run-audit/logs/notes.yaml': `- {ts: "${iso(33)}", result: partial, title: "Audit", left: "more"}\n`,
  'projects/p3/tickets/SHOP-11/logs/notes.yaml': `- {ts: "${iso(34)}", result: partial, title: "Helping", left: "more"}\n`,
  'projects/p3/tickets/SHOP-11/remote.yaml': remote(72, { branch: 'feat/SHOP-11-help' }), // an open PR: active work
  // Plan 047 D2: a ticket Jira no longer lists (its sync cited it), done there, with work of ours: Done, by Jira's word.
  'projects/p3/tickets/SHOP-9/logs/notes.yaml': `- {ts: "${iso(35)}", result: partial, title: "Half way", left: "more"}\n`,
  // Plan 048 D8: a teammate's PR that waits for the owner's review.
  'projects/p3/tickets/_reviews.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/shop-web', number: 80, title: `Their change ${EVIL}`, url: 'https://github.com/acme/shop-web/pull/80', state: 'open', ci: 'green', review: 'review_required', branch: 'feat/SHOP-30-theirs', created: iso(300), updated: iso(200), merged: null, closed: null, author: 'Ana Souza', mine: false }] }),
  // Plan 048: a session that ran on a subtask, filed under it.
  'projects/p3/tickets/SHOP-21/logs/notes.yaml': `- {ts: "${iso(36)}", result: partial, title: "Front end half", left: "more"}\n`,
  'projects/p3/tickets/SHOP-21/logs/2026-11-07-21000001.yaml': toYaml({ v: 2, session: '21000001-sub', project: 'p3', subject: 'SHOP-21', subject_from: 'ticket', started: iso(600), ended: iso(450), tokens: 1, tokens_agents: 0, branches: ['feat/SHOP-21'], refs: { keys: [{ key: 'SHOP-21', weight: 9, confirmed: true }], prs: [], plans: [] } }, { header: ['fixture'] }),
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
  Object.assign(S, { snap: P, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: false, older: false, view: 'tickets', group: 'status', filtersOpen: false, project: 'all', repo: 'all', resolved: new Map(), recent: false, ...o });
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
// Plan 047 D2: the Tickets view's columns are the source's own categories; plan 048 D7 adds Code review and Waiting review.
const FLOW = ['To do', 'In progress', 'Code review', 'Waiting review', 'Done'];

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

test('plan 047 D1: Tickets and Sessions are one switch, Tickets first; Sessions draws the board by state, Feature in its filters', T, async () => {
  const page = await at('#/p/p2');
  assert.match(page, /<button class="on" data-view="tickets" aria-pressed="true"[^>]*>Tickets<\/button>/);
  assert.match(page, /data-view="sessions" aria-pressed="false"[^>]*>Sessions</);
  assert.doesNotMatch(page, /data-group=/, 'no grouping on the Tickets view');
  assert.match(await at('#/p/p2', { view: 'sessions', filtersOpen: true }), /data-group="feature">Feature</);
  const state = await at('#/p/p2', { view: 'sessions' });
  assert.doesNotMatch(state, /class="fcol"/);
  assert.match(state, /class="col-head"/);
});

test('plans as a source: a plan nobody started is Pending under its own title, worked on is In progress, done is last', T, async () => {
  const page = await at('#/p/p2');
  const pending = column(page, 'To do');
  assert.match(pending, /013 Nobody started/);
  assert.match(pending, /#\/t\/repo-p2\/plan-013/, 'it opens, addressed by its repository folder');
  assert.match(column(page, 'In progress'), /012 Worked on/);
  assert.match(column(page, 'Done'), /014 Finished/);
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
  assert.match(column(await at('#/p/p2', { recent: true }), 'To do'), /013 Nobody started/);
});

test('a task its source lists as open stays under "Recent only" however old its work, and shows once; its work is old, so it is Paused', T, async () => {
  const page = await at('#/p/p2', { recent: true, show: new Set(['flow-paused']) });
  assert.match(column(page, 'In progress'), /016 Quiet for days/, 'plan 053: in the Paused fold of the In progress column');
  assert.equal(page.split('>016 Quiet for days<').length - 1, 1, 'one card: its text once (its title tooltip repeats it)');
  assert.doesNotMatch(column(page, 'Done'), /017 Done long ago/, 'finished and quiet: that one folds');
});

test('plan 053: Paused is a folded group at the foot of In progress, counted apart in the column head; the heading counts only the active', T, async () => {
  const folded = await at('#/p/p2', { recent: true });
  const doing = column(folded, 'In progress');
  assert.doesNotMatch(doing, /016 Quiet for days/, 'folded until asked');
  assert.match(doing, /class="ffold paused">[^]*data-show="flow-paused"[^]*1 paused/, 'the fold, with its count, after the active cards');
  assert.ok(doing.indexOf('012 Worked on') < doing.indexOf('data-show="flow-paused"'), 'active cards first, the fold at the foot');
  assert.match(doing, /class="fcol-t">In progress <span class="count">\d+<\/span>/, 'the column count is the active cards');
  assert.match(doing, /class="fcol-paused"[^>]*>1 paused</, 'paused counted apart in the head');
  const open = column(await at('#/p/p2', { recent: true, show: new Set(['flow-paused']) }), 'In progress');
  assert.match(open, /016 Quiet for days/);
  assert.match(open, /Quiet 27d|quiet 27d/, 'the card says how long it has been quiet');
  assert.ok(open.indexOf('012 Worked on') < open.indexOf('016 Quiet for days'), 'the paused card is below the active ones');
  assert.equal(Number(/class="fcol-t">In progress <span class="count">(\d+)</.exec(open)[1]), Number(/class="fcol-t">In progress <span class="count">(\d+)</.exec(doing)[1]), 'opening the fold changes no count');
  Date.now = () => NOW;
  try {
    const rows = P.subjects.filter((r) => !r.alias_of && r.project === 'p2');
    assert.equal(inProgressCount(rows, { project: 'p2' }), Number(/class="fcol-t">In progress <span class="count">(\d+)</.exec(doing)[1]), 'the heading counts the column, not the paused');
  } finally { Date.now = realNow; }
  assert.doesNotMatch(await at('#/p/p3'), /class="ffold paused"/, 'a tracker project has none: its tracker says where its tasks are');
});

test('plan 053: the in progress count of Sessions ignores a session that waits for you and has been quiet for idleHours; its cards stay', T, async () => {
  const stale = (subject, hours) => ({ project: 'p2', subject, kind: 'ticket', title: subject, aliases: [], sessions: [], runs: [], notes: [], mentioned: [], work_state: 'asks', last: iso(hours * 60), state: { moved: iso(hours * 60) }, stage: { stage: 'doing', since: iso(hours * 60), holder: 'you', next: 'answer' }, owner_mark: null, tokens: 0 });
  const withAsks = { ...P, subjects: [...P.subjects, stale('ASK-NEW', 20), stale('ASK-OLD', 60)] };
  const count = async (snap) => { await at('#/p/p2', { snap, view: 'sessions' }); Date.now = () => NOW; try { return inProgressCount(snap.subjects.filter((r) => !r.alias_of && r.project === 'p2'), { project: 'p2' }); } finally { Date.now = realNow; } };
  const base = await count(P);
  assert.equal(await count({ ...P, subjects: [...P.subjects, stale('ASK-NEW', 20)] }), base + 1, 'an answer 20 hours old counts');
  assert.equal(await count(withAsks), base + 1, 'one 60 hours old does not');
  assert.match(await at('#/p/p2', { snap: withAsks, view: 'sessions' }), /ASK-OLD/, 'its card is still on the board');
});

test('a plan with no status line and no work folds apart: nobody can say it is to do', T, async () => {
  const page = await at('#/p/p2');
  assert.doesNotMatch(column(page, 'To do'), /015 No status line/);
  assert.match(column(page, 'To do'), /1 plan with no status line/);
  const open = await at('#/p/p2', { show: new Set(['flow-nostatus']) });
  assert.match(column(open, 'To do'), /015 No status line/);
});

test('a tracker as a source: its task links out, keeps its status and its column; a PR open while it says to do is a sentence on its card', T, async () => {
  const page = await at('#/p/p3');
  const pending = column(page, 'To do');
  assert.match(pending, /Not started/);
  assert.match(pending, /To Do/);
  assert.match(pending, /High/);
  // Plan 048 D7: an open PR puts the ticket in Code review whatever Jira's category; the mismatch stays the card's sentence.
  const review = column(page, 'Code review');
  assert.match(review, /SHOP-2\b/);
  assert.doesNotMatch(pending, /SHOP-2\b/);
  assert.doesNotMatch(column(page, 'In progress'), /SHOP-2\b/);
  assert.match(review, /Jira says .*Tarefas pendentes.*PR #70 is open/);
  assert.match(review, /asks you|working|problem|to review|no conclusion|work left/, 'the state chip stays on the card');
});

test('plan 048 D7: a ticket whose tracker status names a review sits in Code review with no PR known; done stays Done', T, async () => {
  const page = await at('#/p/p3');
  assert.match(column(page, 'Code review'), /SHOP-3\b/);
  assert.doesNotMatch(column(page, 'In progress'), /SHOP-3\b/);
  assert.match(column(page, 'Done'), /SHOP-4\b/, 'a done category wins over a status that names a review');
  assert.doesNotMatch(column(page, 'Code review'), /SHOP-4\b/);
});

test('each project says where its tasks come from, and an unread source is never an empty list that looks true', T, async () => {
  assert.match(await at('#/p/p2'), /Plans in the repository.*6 tasks/s);
  const tracker = await at('#/p/p3');
  assert.match(tracker, /Jira/);
  assert.match(tracker, /updated/);
  const unread = await at('#/p/p4');
  assert.match(unread, /ClickUp/);
  assert.match(column(unread, 'To do'), /not connected|not read yet/i);
  assert.doesNotMatch(column(unread, 'To do'), /Nothing/);
  // Owner, 2026-11-11: an unread source guides the owner, step by step, to connect it with keys of its own.
  assert.match(column(unread, 'To do'), /<ol class="fsteps"/);
  assert.match(column(unread, 'To do'), /team: &lt;workspace id&gt;.*secrets\.env.*tracker:clickup-api.*Refresh/s);
  assert.match(await at('#/p/a'), /No source of truth/, 'a project with none says so');
});

test('a task shows its repositories, "no repository yet" when no work touched it, and the board filters by repository', T, async () => {
  const page = await at('#/p/p3', { filtersOpen: true }); // plan 047 D5: the repository is in the Filters panel
  assert.match(column(page, 'Code review'), /shop-web/, 'SHOP-2, its PR open (plan 048 D7)');
  assert.match(column(page, 'To do'), /no repository yet/);
  assert.match(page, /id="f-repo"/);
  const one = await at('#/p/p3', { repo: 'shop-web' });
  assert.match(one, /SHOP-2\b/);
  assert.doesNotMatch(column(one, 'To do'), /Not started/);
  const other = await at('#/p/p3', { repo: 'shop-api' });
  assert.doesNotMatch(other, /Has a PR/);
  assert.doesNotMatch(await at('#/p/p2', { filtersOpen: true }), /id="f-repo"/, 'one repository: nothing to filter');
});

test('a task nobody started opens a page of its own, saying so', T, async () => {
  const page = await at('#/t/p3/SHOP-1');
  assert.match(page, /Not started/);
  assert.match(page, /Nobody has worked on it yet/);
  assert.match(page, /https:\/\/acme\.atlassian\.net\/browse\/SHOP-1\b/);
  assert.match(await at('#/t/p2/plan-013'), /changes\/013-proposed\/plan\.md/);
  assert.match(await at('#/t/p3/NOPE-1'), /No subject NOPE-1/);
});

test('the filter by name also finds a task with no work', T, async () => {
  assert.match(column(await at('#/p/p3', { q: 'not started' }), 'To do'), /Not started/);
  assert.doesNotMatch(column(await at('#/p/p3', { q: 'zzz' }), 'To do'), /Not started/);
});

test('owner, 2026-11-11: a project\'s filters come from its tracker file, and a pick hides its own cards only', T, async () => {
  tfReset();
  const before = await at('#/work', { filtersOpen: true });
  assert.match(before, /Jira · <b>shop-web \+ shop-api<\/b>/, 'plan 047 D5: its fields, inside the one Filters panel');
  assert.match(before, /Fix versions/);
  assert.match(before, /Saved in Jira/);
  assert.match(column(before, 'To do'), /SHOP-1\b/);
  const plans = (p) => (p.match(/plan-01\d/g) ?? []).length;
  tfPick('p3', 'fixVersions', '3.33.0');
  const after = await at('#/work');
  assert.match(after, /data-filters="1"[^>]*>⚲ Filters \(2\)/, 'plan 047 D5: the button counts the pick, and Recent only off, while the panel is closed');
  assert.match(after, /data-filters-clear="1"/);
  assert.doesNotMatch(column(after, 'To do'), /SHOP-1\b/, 'the other version is gone');
  assert.match(column(after, 'Code review'), /SHOP-2\b/, 'the picked version stays, wherever its card is');
  assert.ok(plans(before) > 0, 'the plans project has cards on the board');
  assert.equal(plans(after), plans(before), 'another project\'s cards all stay');
  assert.match(await at('#/work', { view: 'sessions', filtersOpen: true }), /Jira · <b>/, 'Sessions has the same filters');
  tfReset();
});

test('plan 044: a source that is not connected says so in words; the configuration detail is in its tooltip and its steps', T, async () => {
  const snap = { ...P, sources: P.sources.map((s) => (s.project === 'p4' ? { ...s, error: 'not connected: project.yaml egress does not allow tracker:clickup-api' } : s)) };
  const page = await at('#/p/p4', { snap });
  const shown = page.replace(/title="[^"]*"/g, '');
  assert.match(column(page, 'To do'), /ClickUp · not connected/);
  assert.doesNotMatch(shown, /project\.yaml egress/, 'a configuration error is no sentence for the owner');
  assert.match(page, /title="not connected: project\.yaml egress does not allow tracker:clickup-api"/, 'the detail stays a hover away');
});

test('plan 044 D10: the board card\'s play is Start work for that task, by that name', T, async () => {
  const pending = column(await at('#/p/p3'), 'To do');
  const play = /<button class="fplay"[^>]*>/.exec(pending)?.[0];
  assert.ok(play, 'a pending tracker task has its play');
  assert.match(play, /aria-label="Start work on [^"]+"/);
  assert.match(play, /title="Start work: pick a playbook, its folder and a prompt"/);
});

test('plan 047 D3: Tickets shows no card for work Jira does not list; one line counts it, says what needs you, and opens Sessions', T, async () => {
  const tickets = await at('#/p/p3');
  assert.doesNotMatch(tickets, /Title of 71/, 'the PR on no ticket has no card');
  assert.match(tickets, /class="foutside"/);
  assert.match(tickets, /2 topics from sessions that Jira does not list/, 'the PR, and run-audit, which is no ticket key');
  assert.doesNotMatch(tickets, /class="wkey">run-audit</);
  assert.match(tickets, /class="wkey">SHOP-11</, 'a ticket key Jira does not list for you is still a ticket');
  assert.match(tickets, /<button class="chip" data-view="sessions"[^>]*>Show in Sessions<\/button>/);
  const sessions = await at('#/p/p3', { view: 'sessions' });
  assert.match(sessions, /Title of 71/, 'Sessions shows it, by its state');
  assert.doesNotMatch(sessions, /class="foutside"/);
  assert.doesNotMatch(await at('#/p/p4'), /class="foutside"/, 'a source not read hides nothing');
});

test('plan 047 D2: a ticket Jira no longer lists sits in the column of the newest read of it, here Done', T, async () => {
  const page = await at('#/p/p3');
  assert.match(column(page, 'Done'), /SHOP-9/);
  assert.doesNotMatch(column(page, 'In progress'), /SHOP-9/, 'our work is half way, Jira says done: the column is Jira\'s');
});

test('plan 047 D10: a card shows its ticket key or plan number as a fixed tag, never a hidden technical detail', T, async () => {
  const page = await at('#/p/p3');
  assert.match(page, /<span class="wkey">SHOP-2<\/span>/);
  assert.match(page, /<span class="wkey">SHOP-1<\/span>/, 'a task nobody started too');
  assert.doesNotMatch(page, /class="count tech">SHOP-2</);
  assert.match(await at('#/p/p2'), /<span class="wkey">plan-012<\/span>/);
  assert.match(page, /<span class="ftag-src">Jira<\/span> Tarefas pendentes/, 'the status says whose word it is');
});

test('plan 047 D5: one row of controls; the rest waits in the Filters panel, which opens on request', T, async () => {
  const page = await at('#/work');
  const row = page.split('class="filters wctl"')[1]?.split('</div>').slice(0, 2).join('</div>') ?? '';
  assert.match(row, /data-view="tickets"/);
  assert.match(page, /id="f-project"/);
  assert.match(page, /id="f-q"/);
  assert.match(page, /data-owner-mine="1"[^>]*>Mine</);
  assert.match(page, /data-filters="1" aria-expanded="false"[^>]*>⚲ Filters/);
  for (const hidden of [/data-history/, /data-toggle="adhoc"/, /data-recent/, /Responsible/]) assert.doesNotMatch(page, hidden, `${hidden} waits in the panel`);
  const open = await at('#/work', { filtersOpen: true });
  for (const shown of [/data-history/, /data-toggle="adhoc"/, /data-recent/, /Responsible/, /class="fpanel"/]) assert.match(open, shown);
  assert.equal((open.match(/data-owner-mine="1"/g) ?? []).length, 1, 'Mine shows once');
  assert.match(await at('#/work', { recent: true, older: true }), /⚲ Filters \(1\)/, 'Recent only is the default; History counts');
});

test('plan 047: active work a tracker does not list for you says so in those words; a plan says it is not listed', T, async () => {
  await at('#/work');
  const row = P.subjects.find((r) => r.subject === 'SHOP-11');
  assert.match(String(taskCard(row, { flow: { outside: true, source: 'jira' } })), /Not on your list in Jira\./);
  assert.match(String(taskCard(row, { flow: { outside: true, source: 'plans' } })), /Not listed in Plans in the repository\./);
});

test('owner, 2026-11-11: a card names its repositories as tags in its head, and its cut-short title and summary read in full', T, async () => {
  await at('#/work');
  const row = P.subjects.find((r) => r.subject === 'SHOP-11');
  const out = String(taskCard({ ...row, title: 'A long title' }, { flow: { repos: [{ name: 'shop-web', how: 'recorded' }, { name: 'shop-api', how: 'probable' }] } }));
  const head = out.split('class="wcard-head"')[1].split('</div>')[0];
  assert.match(head, /<span class="wrepo" title="Repository: shop-web">shop-web<\/span>/);
  assert.match(head, /<span class="wrepo probable" title="Repository: shop-api \(probable\)">shop-api<\/span>/);
  assert.doesNotMatch(out, /wcard-repos/, 'no repository line in the body');
  assert.match(out, /<div class="t" title="A long title">/);
  assert.match(out, /<div class="s" title="[^"]+">/, 'the summary, cut at three lines, reads in full in its tooltip');
  const none = String(taskCard(row, { flow: { repos: [] } }));
  assert.doesNotMatch(none, /class="wrepo|no repository recorded/, 'no repository, no tag');
  const p3 = await at('#/p/p3');
  assert.match(column(p3, 'To do'), /<div class="t" title="[^"]+"><a /, 'a task nobody started has its title tooltip too');
  assert.doesNotMatch(p3, /<div class="t">/);
  const same = String(taskCard({ ...row, project: 'p2' }, { withProject: true, flow: { repos: [{ name: 'plans-repo', how: 'recorded' }] } }));
  assert.doesNotMatch(same, /class="wcard-project"/, 'a repository named as its project says the name once');
  assert.match(String(taskCard({ ...row, project: 'p2' }, { withProject: true, flow: { repos: [] } })), /class="wcard-project">plans-repo</);
});

const cardOf = (page, key) => page.split('<article').find((c) => c.includes(`class="wkey">${key}<`));

test('plan 048 D1, D5: a story is one card listing its subtasks; a subtask has no card; a story the list lacks has one', T, async () => {
  const page = await at('#/p/p3');
  assert.equal(cardOf(page, 'SHOP-21'), undefined, 'the subtask folds into its story');
  const story = cardOf(page, 'SHOP-20');
  assert.ok(story, 'the story has its card');
  assert.match(story, /class="wcard-subs"/);
  assert.match(story, /SHOP-21[^]*Dev In-Progress/);
  assert.match(story, /1 more not on your list/, 'SHOP-22 is not the owner\'s open task');
  const made = cardOf(page, 'SHOP-30');
  assert.ok(made, 'the story assigned to someone else is made from its subtask');
  assert.match(made, /Their story/);
  assert.match(made, /SHOP-31/);
  assert.match(column(page, 'In progress'), /class="wkey">SHOP-30</, 'its own status, as its subtask read it');
  assert.doesNotMatch(cardOf(page, 'SHOP-40'), /wcard-subs/, 'review: a story none of whose subtasks are yours lists none');
});

test('plan 048 D6: the story\'s page lists its subtasks, each with its status and the sessions that ran on it', T, async () => {
  const page = await at('#/t/p3/SHOP-20');
  assert.match(page, /class="tk-subs"/);
  const subs = page.split('class="tk-subs"')[1];
  assert.match(subs, /SHOP-21/);
  assert.match(subs, /Dev In-Progress/);
  assert.match(subs, /#\/s\/21000001-sub/, 'the session that ran on the subtask, linked');
  assert.match(subs, /1 more not on your list/);
  const theirs = await at('#/t/p3/SHOP-30');
  assert.match(theirs, /class="tk-subs"/);
  assert.match(theirs, /SHOP-31/);
});

test('plan 048 D7, D8: Waiting review holds the PRs that ask your review, each opening its PR and starting its review', T, async () => {
  const page = await at('#/p/p3');
  const waiting = column(page, 'Waiting review');
  assert.match(waiting, /Their change/);
  assert.ok(!waiting.includes('<img src=x'), 'a PR title never becomes markup');
  assert.match(waiting, /Ana Souza/);
  assert.match(waiting, /shop-web/);
  assert.match(waiting, /class="wkey">SHOP-30</, 'the ticket its branch names');
  assert.match(waiting, /href="https:\/\/github\.com\/acme\/shop-web\/pull\/80"/);
  assert.match(waiting, /data-task-start="p3\|pr-shop-web-80"/);
  assert.match(waiting, /class="count">1</);
  assert.doesNotMatch(column(await at('#/p/p3', { q: 'zzz' }), 'Waiting review'), /Their change/, 'the filter by name narrows it');
  assert.match(column(await at('#/p/p2'), 'Waiting review'), /not read yet/i, 'no list read: never an empty column that reads as nothing');
  assert.match(column(await at('#/work'), 'Waiting review'), /Their change/, 'Work spans the projects');
});

test('plan 048 review: only a status that waits for a review is Code review; a preview, or a review done, is not', T, () => {
  const lane = (status) => laneOf({ source: 'jira', task: { category: 'doing', status }, column: 'doing' });
  for (const s of ['Waiting PR Review', 'Code Review', 'In Review', 'Em revisão', 'Revisão de código']) assert.equal(lane(s), 'review', s);
  for (const s of ['In Preview', 'Deployed to Preview', 'Reviewed', 'Review done', 'Revisão concluída']) assert.equal(lane(s), 'doing', s);
});

test('plan 053: a card says what we know that its lane does not: a merged PR, a quiet doing, an agent at work, a paused plan; never a move', T, async () => {
  await at('#/work');
  const row = P.subjects.find((r) => r.subject === 'SHOP-11');
  const says = (badges, source = 'jira') => String(taskCard(row, { flow: { source, badges } }));
  assert.match(says([{ kind: 'merged', pr: 8, status: 'Testing', source: 'jira' }]), /<p class="wcard-says">PR #8 merged, move it in Jira\.<\/p>/);
  assert.match(says([{ kind: 'merged', pr: 9, status: 'To Do', source: 'clickup' }]), /move it in ClickUp/);
  assert.match(says([{ kind: 'idle', hours: 100 }]), /<span class="fbadge idle">no activity for 4d<\/span>/);
  assert.match(says([{ kind: 'paused', hours: 70 }], 'plans'), /<span class="fbadge paused">quiet 2d<\/span>/);
  assert.match(says([{ kind: 'paused', hours: 30 }], 'plans'), /quiet 30 h/);
  assert.match(says([{ kind: 'agent' }]), /<span class="fbadge agent">agent working now<\/span>/);
  assert.doesNotMatch(says([]), /fbadge|PR #\d+ merged/, 'no badge, no text');
});
