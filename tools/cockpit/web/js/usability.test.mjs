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
import { rail } from './views/rail.js';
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
  assert.match(nav, /class="nav-item[^"]*" href="#\/playbook-runs"/, 'Playbooks links to its Runs tab, the first tab');
  assert.match(String(rail('#/runs').nav), /class="nav-item active" href="#\/playbook-runs"/, 'its Cost tab still lights Playbooks');
});

test('Work\'s heading counts the cards of its In progress column, and shows no plan number', T, async () => {
  reset();
  Object.assign(S, { group: 'flow', project: 'all', repo: 'all', q: '', recent: false, resolved: new Map() });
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
  const li = String(decisionItem({ title: '3 Post the ticket comment', choices: [{ letter: 'A', text: 'allow and post' }, { letter: 'C', text: 'no comment' }], recommended: 'A' }));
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
  Object.assign(S, { recent: true, resolved: new Map(), q: '', repo: 'all', group: 'flow' });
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
