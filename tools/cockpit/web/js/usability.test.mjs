// Plan 044 slice 1: what the usability audit found on the screen, held by tests. Offline, over the test fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NOW, fixture } from '../../test/fixture.mjs';
import { buildSnapshot } from '../../model.mjs';
import { lite } from '../../serve.mjs';
import { S } from './state.js';
import { route } from './routes.js';
import { rail, sectionTabs } from './views/rail.js';
import { tipAttr } from './ui/parts.js';
import { decisionItem } from './views/focus.js';

const T = { timeout: 20000 };
const f = fixture();
const P = lite(buildSnapshot(f.opts));
const text = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const reset = () => Object.assign(S, { snap: P, version: P.version, details: false, show: new Set(), page: {}, ana: null });

test('the rail says what the cockpit really does, and Playbooks opens on its runs', T, () => {
  reset();
  const nav = String(rail('#/').nav);
  assert.doesNotMatch(nav, /Writes to no store/, 'it starts and drives sessions: "writes to no store" is not true');
  assert.match(nav, /on this machine only/);
  assert.match(String(sectionTabs('#/insights')), /href="#\/playbook-runs"[^>]*>Playbooks/, 'Playbooks links to its Runs tab, the first tab');
  assert.match(String(sectionTabs('#/runs')), /href="#\/playbook-runs" class="on"/, 'its Cost tab still lights Playbooks');
});

test('Work\'s heading counts the cards of its In progress column, and shows no plan number', T, async () => {
  reset();
  Object.assign(S, { view: 'tickets', filtersOpen: false, group: 'status', project: 'all', repo: 'all', q: '', recent: false, resolved: new Map() });
  const page = String(await route('#/work'));
  const heading = Number(/(\d+) in progress\. Open one/.exec(text(page))?.[1]);
  const column = Number(/class="fcol-t">In progress <span class="count">(\d+)</.exec(page)?.[1]);
  assert.ok(Number.isFinite(heading) && Number.isFinite(column));
  assert.equal(heading, column, 'the heading counted another set than the In progress column');
  assert.doesNotMatch(text(page), /\(plan \d+\)/, 'internal plan numbers stay off the screen');
});

test('a chart mark with no text of its own is named by its tooltip; text keeps its own name', T, () => {
  const named = String(tipAttr(['165k of 1.0M tokens', 'peak'], { named: true }));
  assert.match(named, /role="img"/);
  assert.match(named, /aria-label="165k of 1.0M tokens\. peak"/);
  assert.doesNotMatch(String(tipAttr(['a tip'])), /aria-label/, 'an element with visible text is not renamed');
});

test('the page has a skip link to its content, first in the body', T, () => {
  const page = fs.readFileSync(path.join(import.meta.dirname, '..', 'index.html'), 'utf8');
  const body = page.slice(page.indexOf('<body'));
  assert.match(body, /^<body[^>]*>\s*<a class="skip-link" href="#main">/);
});

test('Focus keeps a decision\'s own number from its sheet, never a second one', T, () => {
  // A structured ask carries its number in n (sources/runs.mjs askOf); a title that repeats it shows it once (D11).
  const li = String(decisionItem({ n: 3, title: '3. Post the ticket comment', choices: [{ letter: 'A', text: 'allow and post' }, { letter: 'C', text: 'no comment' }], recommended: 'A' }));
  assert.match(li, /^<li value="3">Post the ticket comment/);
  assert.match(String(decisionItem({ title: 'Pick a name' })), /^<li>Pick a name/, 'a title with no number keeps the list\'s');
  assert.match(String(decisionItem('2. Ship it')), /^<li value="2">Ship it/);
});

// Slice 2: a ticket whose move is the owner's reaches Now and Focus, with what to do.
const moveSnap = () => {
  const row = { ...P.subjects.find((r) => !r.alias_of), subject: 'ZZZ-1', title: 'Merge me', alias_of: null, work_state: 'pr_waiting',
    delivery: { at: 'pr', holder: 'you', next: 'merge', pr: 5110, since: new Date(NOW - 10 * 86400000).toISOString() } };
  return { ...P, subjects: [...P.subjects, row], sessions: P.sessions.filter((s) => s.subject !== 'ZZZ-1') };
};

test('slice 2: Now lists a ticket move in To answer, with its sentence and a way to it', T, async () => {
  Object.assign(S, { snap: moveSnap(), details: false, show: new Set(), page: {}, recent: false, focusSkip: new Set(), focusId: null, focusAt: 0, focusFrom: '#/' });
  const page = String(await route('#/'));
  const answer = page.slice(page.indexOf('id="answer"'), page.indexOf('id="review"'));
  assert.match(answer, /PR #5110 is approved: merge it\./);
  assert.match(answer, /href="#\/t\/[^"]+\/ZZZ-1"[^>]*>Open the ticket/);
  assert.match(text(page), /ticket move/, 'the header names the kind');
});

test('slice 2: Focus shows a ticket move as its own card', T, async () => {
  Object.assign(S, { snap: moveSnap(), details: false, show: new Set(), page: {}, recent: false, focusSkip: new Set(), focusId: 'move:' + P.subjects.find((r) => !r.alias_of).project + '/ZZZ-1', focusAt: 0, focusFrom: '#/' });
  const page = String(await route('#/focus'));
  assert.match(page, /class="fcard decision"[^>]*data-focus-item="move:/);
  assert.match(page, /PR #5110 is approved: merge it\./);
  assert.match(page, />Open the ticket</);
});

test('slice 2: Now shows each alert once: grouped in Problems; Needs a look keeps its count and its Mark as seen, not a second list', T, async () => {
  const live = P.sessions.find((s) => s.live) ?? P.sessions[0];
  const alert = { id: 'ALR-PROCESS', severity: 'critical', title: '1 process(es) started and never stopped: 4242', project: live.project, subject: live.subject, session: live.id, since: new Date(NOW).toISOString() };
  Object.assign(S, { snap: { ...P, alerts: [alert] }, details: false, show: new Set(), page: {}, recent: false });
  const page = text(await route('#/'));
  assert.equal(page.split('Runs with processes started and never stopped').length - 1, 1, 'its group, once');
  assert.doesNotMatch(page, /started and never stopped: 4242/, 'not the same alert again as a row');
  assert.match(page, /Needs a look 1/);
  assert.match(page, /Mark as seen/);
});

test('slice 2: a project\'s heading says how many tasks are on its board and how many in History, adding up to all', T, async () => {
  reset();
  Object.assign(S, { recent: true, resolved: new Map(), q: '', repo: 'all', view: 'tickets', filtersOpen: false, group: 'status' });
  const id = P.projects.find((p) => P.subjects.some((r) => r.project === p.id))?.id;
  const out = text(await route(`#/p/${id}`));
  const m = /(\d+) tasks? with work on the board(?: · (\d+) in History)? · last activity/.exec(out); // tracker tasks nobody started are on the board too, with no work
  assert.ok(m, `the heading names the board: ${out.slice(0, 300)}`);
  const all = P.subjects.filter((r) => r.project === id && !r.alias_of).length;
  assert.equal(Number(m[1]) + Number(m[2] ?? 0), all, 'board and History add up to every task');
});

test('slice 2: a ticket whose work is done but whose PR is not merged never says "Done · nothing waits for you"', T, async () => {
  const { endState } = await import('./ui/session.js');
  const outcome = { value: 'done', closed: true, success: true, confidence: 'confirmed', from: 'run' };
  const open = endState({ outcome, last: new Date(NOW).toISOString(), delivery: { at: 'pr', holder: 'others', next: 'wait_review', pr: 5897 } });
  assert.doesNotMatch(String(open.head), /nothing waits for you/);
  assert.match(String(open.head), /PR #5897 is not merged yet/);
  assert.match(String(open.head), /waits on others/);
  assert.match(String(endState({ outcome, last: new Date(NOW).toISOString(), delivery: { at: 'pr', holder: 'you', next: 'merge', pr: 7 } }).head), /your move/);
  const merged = endState({ outcome, last: new Date(NOW).toISOString(), delivery: { at: 'done', holder: null, pr: 5897 } });
  assert.match(String(merged.head), /nothing waits for you/, 'merged: done as before');
  assert.match(String(endState({ outcome, last: new Date(NOW).toISOString() }).head), /nothing waits for you/, 'a task with no delivery record: as before');
});

test('slice 2: each alert on Alerts can send an agent: New session with /alert-resolution and the alert in its prompt', T, async () => {
  const { alertRows } = await import('./ui/work.js');
  const { alertPick, launchText } = await import('./ui/launch.js');
  reset();
  const a = { id: 'ALR-PROCESS', severity: 'critical', title: '1 process(es) started and never stopped: 4242', project: P.projects[0].id, subject: 'ABC-1', run: 'x/ABC-1/r1', since: new Date(NOW).toISOString() };
  const rows = String(alertRows([a]));
  assert.match(rows, /<div class="open-row"><a class="row" href="[^"]+">/, 'the row stays a link; the button sits beside it');
  const prompt = /data-send-agent="([^"]+)"/.exec(rows)?.[1];
  assert.ok(prompt, 'a Send an agent button');
  assert.match(prompt, /ALR-PROCESS/);
  assert.match(prompt, /4242/);
  alertPick(prompt.replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
  assert.match(launchText(), /^\/alert-resolution\b.*ALR-PROCESS/);
});

test('review 2: a PR closed without merging is no "not merged yet"; the segments of the token split are read', T, async () => {
  const { endState } = await import('./ui/session.js');
  const outcome = { value: 'done', closed: true, success: true, confidence: 'confirmed', from: 'run' };
  const closedPr = endState({ outcome, last: new Date(NOW).toISOString(), delivery: { at: 'build', holder: null, pr: 41 } });
  assert.doesNotMatch(String(closedPr.head), /not merged yet/, 'its PR is not live: the ticket sits at Build');
  const { splitBar } = await import('./charts/bars.js');
  const bar = String(splitBar({ out: 10, cache_write: 20, in: 1, cache_read: 300 }));
  assert.doesNotMatch(bar, /<div class="split" role="img"/, 'a role=img parent hides its named children');
  assert.match(bar, /<div class="split" role="group" aria-label="Token split"/);
});

// Plan 044 slice 3 (D9): four sections over the views; (D10) one way to start work; (D11) a bare number is a title.
const navItems = (nav, label) => {
  const at = nav.indexOf(`aria-label="${label}"`);
  return at < 0 ? [] : [...nav.slice(at, nav.indexOf('</nav>', at)).matchAll(/class="nav-item([^"]*)" href="([^"]+)"/g)].map((m) => ({ on: m[1].includes('active'), to: m[2] }));
};
const strip = (page) => /<nav class="ana-tabs section-tabs" aria-label="([^"]+)">([\s\S]*?)<\/nav>/.exec(String(page));

test('slice 3: the rail is four sections, each lit by its views and its detail pages; projects leave it; Start work is one button', T, () => {
  reset();
  const nav = String(rail('#/').nav);
  assert.deepEqual(navItems(nav, 'Sections').map((x) => x.to), ['#/', '#/work', '#/agents', '#/insights']);
  // Plan 047 D11 (owner, 2026-11-11): the projects are back in the rail, under the sections; Work's tabs keep them too.
  assert.match(nav, /<nav class="nav-group" aria-label="Projects"><h4>Projects<\/h4>/);
  assert.ok(nav.indexOf('aria-label="Projects"') > nav.indexOf('aria-label="Sections"'), 'under the sections');
  assert.equal((nav.match(/href="#\/new"/g) ?? []).length, 1, 'one Start work in the rail');
  assert.match(nav, /class="btn primary rail-start" href="#\/new"/);
  const lit = (h) => navItems(String(rail(h).nav), 'Sections').find((x) => x.on)?.to;
  for (const [h, to] of [['#/', '#/'], ['#/focus', '#/'], ['#/alerts', '#/'], ['#/work', '#/work'], ['#/pipeline/health', '#/work'], [`#/p/${P.projects[0].id}`, '#/work'],
    ['#/t/a/ABC-1', '#/work'], ['#/live', '#/agents'], ['#/agents', '#/agents'], ['#/new', '#/agents'], ['#/s/abc', '#/agents'], ['#/insights/tokens', '#/insights'], ['#/playbook-runs', '#/insights'],
    ['#/runs', '#/insights'], ['#/crons', '#/insights']]) assert.equal(lit(h), to, `${h} lights ${to}`);
});

test('slice 3: a section shows its views as tabs, with their badges; a detail page and Focus show none; every address still renders its view', T, async () => {
  reset();
  Object.assign(S, { group: 'flow', project: 'all', repo: 'all', q: '', recent: false, resolved: new Map() });
  // * the page itself (aria-current="page"), ^ the tab of the page's view (aria-current="true", review 3).
  const tabs = (m) => [...m[2].matchAll(/<a href="([^"]+)"[^>]*?(?:aria-current="(page|true)")?>/g)].map((x) => `${x[1]}${x[2] === 'page' ? '*' : x[2] === 'true' ? '^' : ''}`);
  const inbox = strip(await route('#/alerts'));
  assert.equal(inbox?.[1], 'Inbox');
  assert.deepEqual(tabs(inbox), ['#/', '#/focus', '#/alerts*']);
  const work = strip(await route('#/pipeline'));
  assert.deepEqual(tabs(work).slice(0, 2), ['#/work', '#/pipeline*']);
  const { href } = await import('./ui/parts.js');
  assert.match(work[2], /<span class="section-projects" role="group" aria-label="Projects">/, 'the projects are named as a group (review 3)');
  for (const p of P.projects) {
    const at = work[2].indexOf(`<a href="${href.project(p.id)}"`);
    assert.ok(at >= 0, `${p.id}: its link`);
    const a = work[2].slice(at, work[2].indexOf('</a>', at));
    if (p.live) assert.ok(a.includes(`<span class="badge live" title="open sessions">${p.live}</span>`), `${p.id}: its open sessions`);
  }
  assert.ok(P.projects.some((p) => p.live), 'the fixture has a project with open sessions');
  assert.deepEqual(tabs(strip(await route('#/new'))), ['#/agents', '#/live', '#/new*']);
  assert.deepEqual(tabs(strip(await route('#/runs'))), ['#/insights', '#/playbook-runs^', '#/crons'], 'Playbooks\' Cost tab is Playbooks, not the page itself');
  assert.deepEqual(tabs(strip(await route('#/playbook-runs'))), ['#/insights', '#/playbook-runs*', '#/crons']);
  assert.equal(strip(await route('#/p/'))?.[1], 'Inbox', 'an address with no project renders Now, under its tabs (review 3)');
  assert.equal(String(sectionTabs('#/t/a/ABC-1')), '', 'a ticket has its own tabs');
  assert.equal(String(sectionTabs(`#/s/${P.sessions[0].id}`)), '', 'a session too');
  assert.equal(strip(await route('#/focus')), null, 'Focus is one thing at a time');
  const railNav = String(rail('#/').nav);
  const need = /href="#\/"[^>]*>[\s\S]*?<span class="badge" title="to answer">(\d+)</.exec(railNav)?.[1];
  const nowTab = /href="#\/"[^>]*>Now <span class="badge" title="to answer">(\d+)</.exec(strip(await route('#/'))?.[2] ?? '')?.[1];
  assert.ok(need, 'the fixture has something to answer');
  assert.equal(nowTab, need, 'the Now tab and the Inbox section say the same number');
  const now = String(await route('#/'));
  // Insights asks the server for its analytics: the served crawl renders it; here its tabs say where it sits.
  assert.match(String(sectionTabs('#/insights/tokens')), /href="#\/insights" class="on" aria-current="true">Analytics/, 'the tab of the view, not the page: Tokens is the page (review 3)');
  for (const h of ['#/focus', '#/alerts', '#/work', '#/pipeline', '#/live', '#/new', '#/playbook-runs', '#/runs', '#/crons']) {
    assert.notEqual(String(await route(h)), now, `${h} renders its own view`);
  }
});

test('slice 3: one way to start work: Start work holds the short box and the playbooks under one window picker; Work links to it', T, async () => {
  reset();
  Object.assign(S, { group: 'flow', project: 'all', repo: 'all', q: '', recent: false, resolved: new Map() });
  const { viewNew } = await import('./views/new.js');
  const page = String(await viewNew({ read: async () => ({ playbooks: [{ name: 'bug-resolution', summary: 'fix a bug' }], windows: [{ id: 7, folders: ['C:/work/fe'] }] }) }));
  assert.match(page, /<h1 tabindex="-1">Start work<\/h1>/);
  assert.equal((page.match(/data-launch-window="7"/g) ?? []).length, 1, 'one window picker for both');
  assert.ok(page.indexOf('id="start-text"') > 0 && page.indexOf('id="start-text"') < page.indexOf('data-launch-playbook="bug-resolution"'), 'the short box, then the playbooks');
  assert.match(page, /data-start-run="1"/);
  const { viewWork } = await import('./views/work.js');
  const work = String(await viewWork());
  assert.doesNotMatch(work, /id="start-text"/, 'Work has no second start box');
  assert.ok(work.indexOf('href="#/new"') > 0 && work.indexOf('href="#/new"') < work.indexOf('class="filters wctl"'), 'Start work, in the heading above the board');
});

test('D11: a Focus decision keeps its number only when written as one', T, () => {
  assert.match(String(decisionItem({ title: '2 PRs to review' })), /^<li>2 PRs to review/, 'a count is part of the title');
  assert.match(String(decisionItem({ title: '3) Post it' })), /^<li value="3">Post it/);
  assert.match(String(decisionItem('4. Ship it')), /^<li value="4">Ship it/);
});

test('D11: a structured decision shows its own n, once', T, () => {
  assert.match(String(decisionItem({ n: 5, title: 'Merge the PR' })), /^<li value="5">Merge the PR/);
  assert.match(String(decisionItem({ n: 5, title: '5. Merge the PR' })), /^<li value="5">Merge the PR/, 'never "5 5."');
  assert.match(String(decisionItem({ n: 3, title: '3 files to review' })), /^<li value="3">3 files to review/, 'a bare count is the title, even with n (review 3)');
});

test('review 3: Start work has one name: Live and Send an agent call it so', T, async () => {
  reset();
  const { viewLive } = await import('./views/live.js');
  S.snap = { ...P, sessions: P.sessions.map((s) => ({ ...s, live: false })) };
  const empty = String(viewLive());
  S.snap = P;
  assert.doesNotMatch(empty, /New session/);
  assert.match(empty, /href="#\/new">Start work</);
  const { alertRows } = await import('./ui/work.js');
  const rows = String(alertRows([{ id: 'ALR-RED', severity: 'high', title: 'red', project: P.projects[0].id, subject: 'ABC-1', since: new Date(NOW).toISOString() }]));
  assert.doesNotMatch(rows, /New session/);
  assert.match(rows, /title="Start work with \/alert-resolution/);
});

test('plan 047 D12: a ticket page\'s Needs a look stacks each alert over its action, and does not repeat the page\'s project and ticket', T, async () => {
  reset();
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' });
  let page;
  try { page = String(await route('#/t/a/ABC-1')); } finally { globalThis.fetch = real; }
  const look = page.slice(page.indexOf('id="tk-look"'));
  assert.ok(look.length < page.length, 'the ticket has an urgent alert');
  assert.match(look, /class="open-row stack"/, 'the action goes under the text, so the side card never squeezes it');
  const first = look.slice(0, look.indexOf('</a>'));
  assert.doesNotMatch(first, /<span class="sep">ABC-1<\/span>/, 'the ticket is the page itself');
  assert.doesNotMatch(first, /<div class="meta"><span>[^<]+<\/span>/, 'and so is its project');
  // Elsewhere (Now, Alerts) the row keeps its project and subject, side by side.
  const { alertRows } = await import('./ui/work.js');
  const other = String(alertRows(P.alerts.filter((a) => a.subject === 'ABC-1' && a.severity === 'high')));
  assert.match(other, /class="open-row"/);
  assert.match(other, /<span class="sep">ABC-1<\/span>/);
});

// Plan 049 slice 1: the Agents tab leads Sessions.
test('plan 049: Sessions opens on Agents, the fleet on one screen; its tabs are Agents, Live, Start work', T, async () => {
  reset();
  const nav = String(rail('#/agents').nav);
  assert.match(nav, /class="nav-item active" href="#\/agents"/, 'the Sessions section opens on Agents');
  const tabsOf = (m) => [...(m?.[2] ?? '').matchAll(/<a href="([^"]+)"/g)].map((x) => x[1]);
  const page = String(await route('#/agents'));
  assert.deepEqual(tabsOf(strip(page)), ['#/agents', '#/live', '#/new']);
  assert.match(page, /<h1 tabindex="-1">Agents<\/h1>/);
  assert.match(String(rail(`#/live/${P.sessions[0].id}`).nav), /class="nav-item active" href="#\/agents"/, 'Live is in the same section');
});
