// Plan 028: the board of Work and of a project's page, one card per task, in four columns. Offline, over the fixture snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toYaml } from '../../../../run-log/log.mjs';
import { NOW, fixture, iso, ledger, state } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { redirectOf, route } from '../routes.js';
import { S } from '../state.js';
import { newestRun, sesName, subjectTitle } from '../derive.js';
import { saysOf, taskLine } from './tasklist.js';
import { taskCard } from './taskboard.js';

const T = { timeout: 20000 };
const f = fixture();
const live = 'cccccccc-0000-0000-0000-000000000003'; // busy, filed under ABC-1
const remote = (number, o = {}) => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number, title: `Title of ${number}`, url: '', state: 'merged', ci: 'none', review: 'none', branch: 'x', created: iso(900), updated: iso(800), merged: iso(800), closed: null, ...o }] });
const files = {
  // A PR the host places on a ticket, its run started from a session filed under another ticket.
  'projects/a/tickets/ABC-30/remote.yaml': remote(90, { state: 'open', ci: 'green', merged: null }),
  'projects/a/tickets/ABC-30/logs/notes.yaml': `- {ts: "${iso(600)}", result: partial, title: "started"}\n`,
  'projects/a/tickets/pr-fe-90/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-90', status: 'active', next: 'S2.6' }),
  'projects/a/tickets/pr-fe-90/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', session: live }]),
  // A merged PR on no task: a task of its own, with the host's title.
  'projects/a/tickets/pr-fe-93/remote.yaml': remote(93),
  'projects/a/tickets/pr-fe-93/logs/notes.yaml': `- {ts: "${iso(40)}", result: ok, title: "reviewed"}\n`,
  // Stopped with no result, and no title anywhere.
  'projects/a/tickets/pr-fe-94/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-94', status: 'active', next: 'S2.6', updated: iso(3000) }),
  'projects/a/tickets/pr-fe-94/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(3000), kind: 'step', step: 'S0.2', result: 'started' }]),
  // Merged, its feedback run finished, and the session that run names is now busy elsewhere.
  'projects/a/tickets/ABC-31/remote.yaml': remote(95),
  'projects/a/tickets/ABC-31/logs/notes.yaml': `- {ts: "${iso(100)}", result: ok, title: "done"}\n`,
  'projects/a/tickets/pr-fe-95/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-95', status: 'done', next: 'END' }),
  'projects/a/tickets/pr-fe-95/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', session: live }]),
  // Work was left, then the PR merged: it is done, and no longer says what was left.
  'projects/a/tickets/ABC-32/remote.yaml': remote(96),
  'projects/a/tickets/ABC-32/logs/notes.yaml': `- {ts: "${iso(1000)}", result: partial, title: "slice", left: "more to do"}\n`,
};
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(f.vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
const snap = buildSnapshot(f.opts);
const { generated, ...rest } = lite(snap);
const P = { version: 'v1', generated, ...rest, error: null };

async function at(hash, o = {}) {
  Object.assign(S, { snap: P, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: false, older: false, view: 'sessions', filtersOpen: false, group: 'status', project: 'all', resolved: new Map(), recent: false, ...o }); // "Recent only" has its own tests (recent.test.mjs)
  return String(await route(hash));
}
const realNow = Date.now;
const windows = async () => ({ ok: true, status: 200, json: async () => ({ playbooks: [], windows: [{ id: 7, folders: ['C:/work/fe'] }] }) });
const on = async (fn) => { Date.now = () => NOW; try { return await fn(); } finally { Date.now = realNow; } };

const cards = (page) => page.split('<article class="wcard ').slice(1);
const cardOf = (page, key) => cards(page).find((x) => x.includes(`${key}<`) || x.includes(`/${key}"`));

test('owner, 2026-11-08: Work is the board too: every task on a card, in the columns that say what it asks', T, () => on(async () => {
  const page = await at('#/work');
  assert.match(page, /class="board"/);
  assert.doesNotMatch(page, /class="oline /, 'cards, not lines');
  assert.match(page, /id="f-project"/, 'Work spans projects: it keeps the filter');
  assert.deepEqual(page.split('class="col"').slice(1).map((c) => />([^<]+)<span class="count">/.exec(c)[1]), ['Problem', 'Needs you', 'Working', 'PR waiting', 'Left open', 'Done']);
  assert.doesNotMatch(page, />Topics</, 'no Topics tab');
  assert.equal((page.match(/class="ana-tabs/g) ?? []).length, 1, 'only the tabs of its section (plan 044 slice 3)');
  assert.doesNotMatch(page, /nobody is on it/i, 'the board states what is true, not who is missing');
  assert.match(page, /Title of 93/, 'a PR with no ticket is a task of its own, under the host\'s title');
  assert.match(page, /PR #94 in fe/, 'no title anywhere: words, not a folder name');
  assert.doesNotMatch(page, />pr-fe-94</);
  assert.match(cardOf(page, 'ABC-30'), /class="wcard-project"/, 'a card says its project where the board spans projects');
  assert.doesNotMatch(cardOf(await at('#/p/a'), 'ABC-30'), /class="wcard-project"/, 'not inside a project');
}));

test('a PR on a ticket has no card of its own: the ticket shows its PR, its activity and who is on it', T, () => on(async () => {
  const page = await at('#/work');
  assert.equal(P.subjects.find((r) => r.subject === 'pr-fe-90').alias_of, 'ABC-30');
  assert.doesNotMatch(page, /pr-fe-90/);
  const card = cardOf(page, 'ABC-30');
  assert.ok(card, 'the ticket has a card');
  assert.match(card, /working/);
  assert.match(card, /PR #90 open/);
  assert.match(card, /PR feedback/, 'the playbook is an activity, not the card\'s label');
  assert.match(card, /1 open/, 'the session the run names counts as on it');
}));

test('a card has one state mark and its resolve mark; the mark moves it to Resolved, as a card', T, () => on(async () => {
  const all = cards(await at('#/work'));
  assert.ok(all.length >= 2);
  for (const c of all) {
    assert.match(c, /<span class="ostate[^"]*" role="img" aria-label="[^"]+"/);
    assert.match(c, /data-resolve="[^"]+\//);
  }
  const key = 'a/ABC-30';
  const resolved = await at('#/work', { resolved: new Map([[key, NOW + 1000]]) });
  assert.doesNotMatch(resolved.split('data-show="work-resolved"')[0], /ABC-30/, 'it leaves the board');
  assert.match(resolved, /data-show="work-resolved"/);
  const shown = await at('#/work', { resolved: new Map([[key, NOW + 1000]]), show: new Set(['work-resolved']) });
  assert.match(cardOf(shown, 'ABC-30'), /data-resolve="a\/ABC-30" aria-pressed="true"/, 'and can be reopened');
}));

test('review: a resolve mark holds with a tab still open, until a session really moves; a card says when it really moved', T, () => on(async () => {
  const row = P.subjects.find((r) => r.subject === 'ABC-1');
  const ids = new Set(row.sessions);
  const lastMove = Math.max(...P.sessions.filter((x) => ids.has(x.id)).map((x) => Date.parse(x.last)));
  assert.ok(lastMove < NOW - 1000 && row.live > 0, 'open, and quiet for a moment');
  const after = await at('#/work', { resolved: new Map([['a/ABC-1', lastMove + 500]]) });
  assert.doesNotMatch(after.split('data-show="work-resolved"')[0], /ABC-1</, 'a live row\'s "now" is not activity');
  const before = await at('#/work', { resolved: new Map([['a/ABC-1', lastMove - 500]]) });
  assert.match(before.split('data-show="work-resolved"')[0], /ABC-1</, 'it moved after the mark: it is back');
  assert.ok(Date.parse(row.state.moved) >= lastMove && Date.parse(row.state.last) === NOW, 'last says now while awake; moved does not');
  assert.doesNotMatch(cardOf(before, 'ABC-1'), /just now/);
}));

test('review 2: a card and a task page speak of the sessions on the task now; a merge after a partial says no more what was left', T, () => on(async () => {
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({ error: 'none' }) });
  const page = await at('#/work');
  assert.ok(cardOf(page, 'ABC-31'), 'it has a card');
  assert.doesNotMatch(cardOf(page, 'ABC-31'), /\d open/);
  assert.doesNotMatch(cardOf(page, 'ABC-31'), new RegExp(sesName(P.sessions.find((x) => x.id === live)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(P.subjects.find((r) => r.subject === 'ABC-32').work_state, 'done');
  assert.doesNotMatch(cardOf(page, 'ABC-32'), /Left: more to do/);
  const task = await at('#/t/a/ABC-31');
  assert.doesNotMatch(task, /Working now/);
}));

test('review: the header counts what the board shows: a resolved task out, a filtered one out', T, () => on(async () => {
  const count = (page) => Number(/(\d+) in progress/.exec(page)[1]);
  const all = count(await at('#/work'));
  assert.equal(count(await at('#/work', { resolved: new Map([['a/ABC-30', NOW + 1000]]) })), all - 1);
  assert.equal(count(await at('#/work', { q: 'no task has this name' })), 0);
}));

test('Feature groups the cards by the tracker\'s parent, each with its state; the filter narrows the board', T, () => on(async () => {
  const page = await at('#/work', { group: 'feature', filtersOpen: true });
  assert.match(page, /data-group="feature"/);
  assert.match(page, /No feature/);
  assert.match(page, /class="wcard /);
  assert.doesNotMatch(page, /class="board"/);
  assert.match(page, /Title of 93/);
  const filtered = await at('#/work', { q: 'title of 93' });
  assert.match(filtered, /Title of 93/);
  assert.doesNotMatch(filtered, /ABC-30/);
}));

test('owner, 2026-11-08: the project\'s page is a board of cards, under its analytics, on the same one-task rules', T, () => on(async () => {
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({ error: 'none' }) });
  const page = await at('#/p/a');
  assert.match(page, /class="board"/);
  assert.doesNotMatch(page, /class="oline /, 'cards, not lines');
  assert.doesNotMatch(page, /id="f-project"/, 'no project filter inside a project');
  const columns = page.split('class="col"').slice(1);
  assert.deepEqual(columns.map((c) => />([^<]+)<span class="count">/.exec(c)[1]), ['Problem', 'Needs you', 'Working', 'PR waiting', 'Left open', 'Done']);
  const column = (i) => columns[i];
  const shown = (i) => Number(/<span class="count">(\d+)<\/span>/.exec(columns[i])[1]);
  const pillSays = (word) => Number(new RegExp(`(\\d+) ${word}`).exec(page.split('class="board"')[0])?.[1] ?? 0);
  assert.deepEqual([pillSays('with a problem'), pillSays('need you'), pillSays('working'), pillSays('PR waiting'), pillSays('left open'), pillSays('done')], [shown(0), shown(1), shown(2), shown(3), shown(4), shown(5)], 'the header counts what the board shows');
  assert.doesNotMatch(page, /class="kind"/, 'the state heads a card, not the playbook');
  assert.match(column(2), /ABC-30/, 'an open PR with an agent on it: Working');
  assert.match(column(5), /ABC-31/, 'merged: Done');
  assert.doesNotMatch(page, /pr-fe-90/, 'a PR on a ticket has no card of its own');
  assert.doesNotMatch(page, /nobody is on it|Nobody/, 'the board states what is true, not who is missing');
  const card = column(2).split('<article class="wcard ').find((x) => x.includes('ABC-30'));
  assert.ok(card.startsWith('working'), 'its edge says its state');
  assert.match(card, /PR #90 open/);
  assert.match(card, /PR feedback/);
  assert.match(card, /1 open/);
  assert.match(card, /class="dmini"/, 'the seven dots of its delivery pipeline (plan 037)');
  assert.equal((card.match(/class="dm /g) ?? []).length, 7);
  assert.match(card, /class="stg-name">Pull request</, 'the station it is at');
  assert.match(card, /data-resolve="a\/ABC-30"/);
  const resolved = await at('#/p/a', { resolved: new Map([['a/ABC-30', NOW + 1000]]) });
  assert.doesNotMatch(resolved.split('class="col"')[1], /ABC-30/, 'resolved: it leaves the board');
  assert.match(resolved, /data-show="work-resolved"/);
  const feature = await at('#/p/a', { group: 'feature' });
  assert.match(feature, /No feature/);
  assert.match(feature, /class="wcard /);
  assert.doesNotMatch(feature, /class="board"/);
}));

test('review 3: a card that is not in progress names no holder; an idle session with nothing to say leaves the next move; the newest run shows its steps', T, () => on(async () => {
  await at('#/work');
  const done = P.subjects.find((r) => r.subject === 'ABC-31');
  const quiet = String(taskCard({ ...done, work_state: 'done', stage: { ...done.stage, stage: 'pr', holder: 'others', next: 'wait_review' } }));
  assert.doesNotMatch(quiet, /pill holder/, 'a done task waits on nobody');
  const row = P.subjects.find((r) => r.subject === 'ABC-1');
  const idle = P.sessions.find((x) => x.subject === 'ABC-1' && x.live && x.status === 'idle');
  const snap = { ...P, sessions: [{ ...idle, ask: null, asking: [], on_prompt: false, waits: false }] };
  S.snap = snap;
  const says = saysOf({ ...row, sessions: [idle.id], work_state: 'review', stage: { ...row.stage, holder: 'you', next: 'check' } });
  assert.doesNotMatch(says, /:\s*$/, 'no name followed by nothing');
  assert.ok(says.length > 0);
  S.snap = P;
  const newest = newestRun([{ id: 'late', started: iso(5) }, { id: 'early', started: iso(900) }]);
  assert.equal(newest.id, 'late');
}));

test('review 4: Recent only keeps what really moved even if its column says history; a session with nothing to say leaves no empty name', T, () => on(async () => {
  const base = P.subjects.find((r) => r.subject === 'ABC-31');
  const quiet = { ...base, work_state: 'done', state: { ...base.state, column: 'history', last: iso(20 * 1440), moved: iso(60) } };
  const page = await at('#/work', { recent: true, snap: { ...P, subjects: [quiet] } });
  assert.ok(cardOf(page, 'ABC-31'), 'a PR merged an hour ago on a task quiet for weeks');
  const row = P.subjects.find((r) => r.subject === 'ABC-1');
  const idle = P.sessions.find((x) => x.subject === 'ABC-1' && x.live && x.status === 'idle');
  S.snap = { ...P, sessions: [{ ...idle, ask: null, asking: [], on_prompt: false, waits: false, closed: null }] };
  const says = saysOf({ ...row, sessions: [idle.id], work_state: 'unconcluded' });
  S.snap = P;
  assert.doesNotMatch(says, /:\s*$/);
  assert.match(says, /never said whether it finished/);
}));

test('review 3: the text filter finds a task by its joined PR; Feature keeps apart two parents with the same title', T, () => on(async () => {
  const found = await at('#/work', { q: 'pr-fe-90' });
  assert.ok(cardOf(found, 'ABC-30'), 'the PR has no card of its own, so its ticket answers for it');
  assert.equal(cards(await at('#/work', { q: 'no task has this name' })).length, 0);
  const of = (sub, parent) => ({ ...P.subjects.find((r) => r.subject === sub), parent });
  const snap = { ...P, subjects: [of('ABC-30', { key: 'K-1', title: 'Same name' }), of('ABC-31', { key: 'K-2', title: 'Same name' }), of('ABC-32', { key: 'K-1', title: 'Same name' })] };
  const page = await at('#/work', { group: 'feature', filtersOpen: true, snap });
  assert.deepEqual(page.split('<h2>').slice(1).filter((x) => x.startsWith('Same name')).map((x) => /class="count">(\d+)/.exec(x)[1]).sort(), ['1', '2']);
}));

test('owner, 2026-11-08: the project\'s analytics come before its board, as before', T, () => on(async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({ error: 'down' }) });
  try {
    const page = await at('#/p/a');
    assert.ok(page.indexOf('Analytics unavailable') < page.indexOf('class="board"'), 'the summary first');
  } finally { globalThis.fetch = realFetch; }
}));

test('the task\'s page shows its runs, each with its sessions, one filed elsewhere marked', T, () => on(async () => {
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({ error: 'none' }) });
  const page = await at('#/t/a/ABC-30');
  const card = page.slice(page.indexOf('Playbook runs'));
  assert.ok(page.includes('Playbook runs'), 'the card (ui/runs.js)');
  assert.match(card, /PR feedback/);
  assert.match(card, /PR #90/);
  assert.match(card, /filed under ABC-1/);
}));

test('taskLine takes plain values and needs no snapshot subject', T, () => {
  const line = String(taskLine({ word: ['', '○', 'not started', 'Nothing ran on it yet.'], title: 'A task', href: '#/x', key: 'K-1', says: 'One sentence', facts: ['In review', '', 'K'] }));
  assert.match(line, /aria-label="not started"/);
  assert.match(line, /A task/);
  assert.match(line, /K-1/);
  assert.match(line, /One sentence/);
  assert.equal((line.match(/<span>/g) ?? []).length >= 2, true);
  assert.doesNotMatch(line, /oline-act/, 'no side: no action column');
});

test('titles read as words; old Topics addresses land on Work', T, () => {
  assert.equal(subjectTitle({ subject: 'pr-acme-client-5874' }), 'PR #5874 in acme-client');
  assert.equal(subjectTitle({ subject: 'WIP-chore-tidy' }), 'Branch chore-tidy');
  assert.equal(subjectTitle({ subject: 'ABC-1', title: 'A title' }), 'A title');
  assert.equal(subjectTitle({ subject: 'ABC-1' }), 'ABC-1');
  assert.equal(redirectOf('#/topics'), '#/work');
  assert.equal(redirectOf('#/work/topics'), '#/work');
});

test('plan 029, moved by plan 044 D10: the start box is on Start work, on the connected windows, and says when none is; Work links to it', T, () => on(async () => {
  const real = globalThis.fetch;
  try {
    globalThis.fetch = windows;
    const page = await at('#/new');
    assert.match(page, /id="start-text"/);
    assert.match(page, /data-start-go/);
    assert.match(page, /data-launch-window="7"[^>]*>fe</, 'the window, by its folder');
    const work = await at('#/work');
    assert.doesNotMatch(work, /id="start-text"/);
    assert.ok(work.indexOf('href="#/new"') > 0 && work.indexOf('href="#/new"') < work.indexOf('class="board"'), 'Start work, above the board');
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ playbooks: [], windows: [] }) });
    assert.match(await at('#/new'), /No VS Code window is connected/);
    globalThis.fetch = async () => { throw new Error('offline'); };
    assert.match(await at('#/new'), /could not be read: offline/);
  } finally { globalThis.fetch = real; }
}));

test('plan 029: a card says what is wrong in words, never a count, and offers Start only when nobody is on it', T, () => on(async () => {
  S.snap = P;
  const row = { ...P.subjects.find((r) => r.subject === 'ABC-30'), linked_sessions: [], linked_live: [], work_state: 'problem', stage: { stage: 'doing', stepper: [], holder: 'you', next: 'fix_problem', backflows: { count: 0, reasons: [] } } };
  const problems = [
    { id: 'ALR-RED', severity: 'high', text: 'Last check was red: npm test', blocking: true },
    { id: 'ALR-WORKTREE', severity: 'medium', text: 'Worktree left on disk: <C:/x>', blocking: false },
    { id: 'a', severity: 'low', text: 'third', blocking: false }, { id: 'b', severity: 'low', text: 'fourth', blocking: false },
  ];
  const card = String(taskCard({ ...row, problems }));
  assert.match(card, /<li class="bad">Last check was red: npm test<\/li>/);
  assert.match(card, /Worktree left on disk: &lt;C:\/x&gt;/, 'store text stays text');
  assert.match(card, /1 more/);
  assert.doesNotMatch(card, /fourth/);
  assert.doesNotMatch(card, /\d+ alerts?/);
  assert.match(saysOf({ ...row, problems }), /Something went wrong/);
  const quiet = { ...row, problems: [], subject: 'ABC-99', project: 'none', sessions: [], aliases: [], work_state: 'unconcluded', kind: 'ticket' };
  const start = String(taskCard(quiet));
  assert.match(start, /data-task-start="none\|ABC-99"/);
  assert.doesNotMatch(String(taskCard({ ...quiet, work_state: 'done' })), /data-task-start/);
  assert.match(saysOf(quiet), /never said whether it finished/);
  assert.match(saysOf({ ...quiet, work_state: 'pending', outcome: { left: 'slice 2' } }), /Left: slice 2/);
}));

test('plan 029: with a problem and a question, the card asks; the problem stays listed under it', T, () => on(async () => {
  const quiet = (s) => (s.id === live ? { ...s, status: 'idle', status_since: iso(5), waits: true, ask: { kind: 'question', questions: ['Push it?'], options: [] }, last_text: 'Push it?' } : s);
  S.snap = { ...P, sessions: P.sessions.map(quiet) };
  const row = P.subjects.find((r) => r.subject === 'ABC-1');
  const asking = { ...row, work_state: 'problem', problems: [{ id: 'ALR-BUDGET', severity: 'critical', text: 'Over budget', blocking: true }] };
  assert.match(saysOf(asking), /Push it\?/);
  assert.match(String(taskCard(asking)), /Over budget/);
  S.snap = { ...P, sessions: [] };
  assert.match(saysOf(asking), /Something went wrong/, 'nobody asks: the problem is the sentence');
  S.snap = P;
}));
