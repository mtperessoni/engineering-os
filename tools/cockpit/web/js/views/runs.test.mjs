// Runs as a timeline (plan 026 slice 5, for plan 025 slice 3 and plan 024 slices 2 to 4): stacked on the ticket, and as
// pipelines across projects (#/playbook-runs, Playbooks' Runs tab). Offline, over the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { S } from '../state.js';
import { route } from '../routes.js';
import { rail, sectionTabs } from './rail.js';
import { progressSays, runNo, runsCard, verdictOf } from '../ui/runs.js';
import { mergeMs } from '../ui/task.js';
import { sentence } from '../../../shared/format.mjs';
import { sessionAsks } from '../derive.js';

const T = { timeout: 20000 };
const f = fixture();
const snap = buildSnapshot(f.opts);
const full = snap.runs.find((r) => !r.legacy && r.timeline?.lanes?.length);
const { generated, ...rest } = lite(snap);
const base = rest.runs.find((r) => r.id === full.id);
const mk = (n, o = {}) => ({ ...base, id: `${base.project}/${base.subject}/bug-resolution-r${n}`, folder: `bug-resolution-r${n}`, run: `r${n}`,
  started: `2026-11-0${n}T10:00:00Z`, status: 'done', waiting: null, state_behind: false, ...o });
const THREE = [
  mk(1, { progress: 'ABC-1 r1 · done · verdict FAIL · spend 30 min', elapsed_min: 30, estimate_min: 40 }),
  mk(2, { progress: 'ABC-1 r2 · done · PASS WITH NOTES · spend 75 min', elapsed_min: 75, estimate_min: 90 }),
  mk(3, { status: 'active', progress: 'ABC-1 · S2 fix · done 2/4 · left review · ETA 20 (estimate 60) · spend 11 min', elapsed_min: 48, estimate_min: 60 }),
];
/** [the run's number, aria-expanded] of each item, in page order. */
const open = (html) => [...html.matchAll(/class="ritem-toggle" data-show="run-[^"]*-(r\d+)" aria-expanded="([a-z]+)"/g)].map((m) => [m[1], m[2]]);
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

function load(runs, show = []) {
  const others = rest.runs.filter((r) => r.subject !== base.subject || r.project !== base.project);
  const subjects = rest.subjects.map((x) => (x.project === base.project && x.subject === base.subject ? { ...x, runs: runs.filter((r) => r.subject === base.subject).map((r) => r.id) } : x));
  Object.assign(S, { snap: { version: 'v1', generated, ...rest, subjects, runs: [...others, ...runs], error: null }, version: 'v1', details: false, recent: false, page: {}, show: new Set(show) });
  S.runs.clear(); S.sessions.clear();
  for (const r of runs) S.runs.set(r.id, { ...full, ...r });
}
const ticket = () => route(`#/t/${base.project}/${base.subject}`).then(String);

test('a ticket stacks its runs newest first with no tabs, and only the newest opens by itself', T, async () => {
  load(THREE);
  const html = await ticket();
  assert.doesNotMatch(html, /data-run="/, 'no tabs');
  assert.deepEqual(open(html), [['r3', 'true'], ['r2', 'false'], ['r1', 'false']]);
});

test('a run opens alone and closes on its own, in place, whatever the newest does', T, async () => {
  load(THREE, [`run-open-${THREE[0].id}`]);
  assert.deepEqual(open(await ticket()), [['r3', 'true'], ['r2', 'false'], ['r1', 'true']]);
  load(THREE, [`run-close-${THREE[2].id}`]);
  assert.deepEqual(open(await ticket()), [['r3', 'false'], ['r2', 'false'], ['r1', 'false']], 'the one open by default closes too');
});

test('each row says its playbook, state, verdict, time and cost at a glance', T, async () => {
  load(THREE);
  const items = (await ticket()).split('class="ritem ').slice(1);
  const old = items.find((i) => i.includes('bug-resolution-r2'));
  assert.match(old, /Pass with notes/);
  assert.match(text(old), /\br2\b/);
  assert.match(text(old), /spent 1 h 15 of 1 h 30|spent 75 min of 90 min/);
  assert.match(items.find((i) => i.includes('bug-resolution-r1')), /Fail/);
  assert.match(old, /class="steps"/, 'its phases in small');
});

test('the verdict comes from the progress line in capitals only; a word in prose is not one', T, () => {
  assert.equal(verdictOf({ status: 'done', progress: 'ABC r2 · done · verdict FAIL · spend 75 min' }).word, 'Fail');
  assert.equal(verdictOf({ status: 'done', progress: 'ABC r3 · PASS WITH NOTES after fix' }).word, 'Pass with notes');
  assert.equal(verdictOf({ status: 'partial', progress: 'left layout, verdict' }), null);
  assert.equal(verdictOf({ status: 'active', progress: 'PASS so far' }), null, 'no verdict while it runs');
  assert.equal(verdictOf({ status: 'done', progress: null }), null);
});

test('the progress line drops what the row already says: the task, its state and "spend"', T, () => {
  assert.equal(progressSays({ subject: 'ABC-1', run: 'r2', status: 'done', progress: 'ABC-1 r2 · done · verdict FAIL · re-test opened as r3 · spend 75 min' }), 'verdict FAIL · re-test opened as r3');
  assert.equal(progressSays({ subject: 'ABC-1', run: 'r1', status: 'active', progress: 'ABC-1 · S2 · done 2/4 · ETA 20 (estimate 60) · spend 54 of 75 min since G2' }), 'S2 · done 2/4 · ETA 20');
  assert.equal(progressSays({ subject: 'ABC-1', status: 'active', progress: 'ABC-1 � P3 � spend 5 min' }), 'P3', 'a broken separator in a state file');
  assert.equal(progressSays({ subject: 'ABC-1', status: 'done', progress: null }), '');
  assert.equal(runNo({ folder: 'x-r7' }), 'r7');
});

test('one time measure each on the page: spent and estimate on the run, agent time in the header', T, async () => {
  load([THREE[2]]);
  const page = text((await ticket()).replace(/title="[^"]*"|data-tip="[^"]*"/g, ''));
  assert.equal((page.match(/\bspent\b/g) ?? []).length, 1, 'one "spent"');
  assert.doesNotMatch(page, /\bspend\b/, 'no second measure in the progress line');
  assert.ok((page.match(/\bof agent time\b/g) ?? []).length <= 1);
});

test('an open run says where it stands; its phases, stages, steps, evidence and files are one click away', T, async () => {
  load([THREE[2]]);
  const html = await ticket();
  assert.doesNotMatch(html, /class="stepper"|class="gantt"/, 'one progress view by default (plan 023 slice 7): on request');
  assert.match(html, /class="steps"/, 'its phases in small are always there');
  const id = THREE[2].id;
  assert.ok(html.includes(`data-show="stages-${id}"`));
  assert.ok(html.includes(`data-show="did-${id}"`));
  load([THREE[2]], [`stages-${id}`, `did-${id}`]);
  const more = await ticket();
  assert.match(more, /class="stepper"/, 'its gates');
  assert.match(more, /class="gantt"/);
  assert.match(more, /class="rmarks"/, 'what it did, step by step');
});

test('with Details the stages show without a click', T, async () => {
  load([THREE[2]]);
  S.details = true;
  assert.match(await ticket(), /class="gantt"/);
  S.details = false;
});

test('the run that waits for the owner is the one the page speaks for, even if a newer one exists', T, async () => {
  const waits = { ...THREE[0], status: 'waiting-human', waiting: { gate: 'G5', since: '2026-11-01T10:30:00Z', ask: { question: 'Ship it?' }, sheet_file: 'sheets/ship.md' } };
  load([waits, THREE[1]]);
  const html = await ticket();
  assert.match(html, /Ship it\?/);
  assert.deepEqual(open(html).find(([n]) => n === 'r1'), ['r1', 'true']);
  assert.doesNotMatch(html, /tab above/, 'no tab to name');
});

test('the address of a run opens that run', T, async () => {
  load(THREE);
  const html = String(await route(`#/r/${encodeURIComponent(THREE[0].id)}`));
  assert.deepEqual(open(html).find(([n]) => n === 'r1'), ['r1', 'true']);
});

test('#/pipelines lists every run newest first with its result, and filters by playbook and by result', T, async () => {
  const waits = { ...THREE[0], started: '2026-11-08T10:00:00Z', status: 'waiting-human', waiting: { gate: 'G5', since: '2026-11-08T10:30:00Z' } };
  const other = mk(4, { subject: 'ABC-99', playbook: 'ticket-tester', id: `${base.project}/ABC-99/ticket-tester-r4`, folder: 'ticket-tester-r4' });
  load([waits, THREE[1], THREE[2], other]);
  Object.assign(S, { pipeResult: 'all', pipeProject: 'all' });
  const html = String(await route('#/pipelines'));
  for (const r of S.snap.runs) assert.ok(html.includes(`data-show="pipe-${r.id}"`), `lists ${r.id}`);
  assert.ok(html.indexOf(`data-show="pipe-${waits.id}"`) < html.indexOf(`data-show="pipe-${THREE[1].id}"`), 'newest first');
  assert.match(html, /Waiting for you/);
  assert.match(html, /href="#\/playbook-runs\/ticket-tester"/, 'a filter by playbook is a plain link');
  const only = String(await route('#/pipelines/ticket-tester'));
  assert.ok(only.includes(`data-show="pipe-${other.id}"`));
  assert.ok(!only.includes(`data-show="pipe-${THREE[1].id}"`));
  assert.match(only, /href="#\/playbook-runs\/ticket-tester"[^>]*aria-current="true"/);
  S.pipeResult = 'waiting';
  const waiting = String(await route('#/pipelines'));
  assert.ok(waiting.includes(`data-show="pipe-${waits.id}"`));
  assert.ok(!waiting.includes(`data-show="pipe-${THREE[1].id}"`));
  S.pipeResult = 'all';
});

test('a pipeline opens in place on which session ran it, its phases and what it recorded', T, async () => {
  const failed = THREE[0]; // done, verdict FAIL
  load([failed], [`pipe-${failed.id}`]);
  const ran = (id, link) => ({ id, project: base.project, subject: base.subject, title: id, runs: [{ run: failed.id, link }] });
  S.snap = { ...S.snap, sessions: [...S.snap.sessions, ran('s-sure', 'confirmed'), ran('s-guess', 'probable')] };
  Object.assign(S, { pipeResult: 'all', pipeProject: 'all' });
  const html = String(await route('#/pipelines'));
  assert.match(html, /aria-expanded="true"/);
  assert.match(html, /Failed/);
  assert.match(html, /href="#\/s\/s-sure"/);
  assert.match(html, /class="pipe-ses prob"[^>]*title="Probably/, 'a guessed session says probably');
  assert.match(html, /class="pipe-phases"/);
  assert.doesNotMatch(html.split('class="pipe-phases"')[1].split('</ol>')[0], /\d\.\d/, 'a phase\'s time in whole minutes');
  assert.match(html, /Open the ticket/);
  const row = html.split('<li class="pipe-i ').find((x) => x.includes('class="pipe-body"')).split('class="pipe-body"')[0];
  assert.equal((row.match(/<(a|button)\b/g) ?? []).length, 1, 'no second tab stop nested in its line');
});

test('a square of a run on another page goes to that page: every square lands somewhere', T, async () => {
  const many = Array.from({ length: 17 }, (_, i) => mk(i + 10, { id: `${base.project}/${base.subject}/bug-resolution-r${i + 10}`, started: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00Z` }));
  load(many);
  S.snap = { ...S.snap, runs: many };
  Object.assign(S, { pipeResult: 'all', pipeProject: 'all' });
  const strip = String(await route('#/pipelines')).split('class="pipe-strip"')[1].split('</ol>')[0];
  assert.equal((strip.match(/data-jump="pipe-/g) ?? []).length, 15, 'on this page: a jump');
  assert.equal((strip.match(/data-page="pipelines\|1"/g) ?? []).length, 2, 'on the next: its page');
});

test('a blocked run is not counted as waiting for you', T, () => {
  const blocked = { ...THREE[0], status: 'blocked', waiting: { gate: 'G2', since: '2026-11-01T10:30:00Z' } };
  load([blocked]);
  S.snap = { ...S.snap, runs: [blocked] };
  assert.doesNotMatch(String(rail('#/pipelines').nav), /title="runs waiting for you"/);
});

test('#/playbook-runs and #/runs say so when there are none, and the rail shows the runs that wait on Playbooks', T, async () => {
  const waits = { ...THREE[0], status: 'waiting-human', waiting: { gate: 'G5', since: '2026-11-01T10:30:00Z' } };
  load([waits]);
  S.snap = { ...S.snap, runs: [waits] };
  const nav = String(rail('#/playbook-runs').nav);
  // Plan 044 slice 3: Playbooks is a tab of Insights; the section and the tab carry its badge, nothing else does.
  const tabs = String(sectionTabs('#/playbook-runs'));
  assert.match(tabs, /href="#\/playbook-runs" class="on"/, 'its Runs tab lights Playbooks, where it links (plan 044)');
  assert.match(tabs, /href="#\/playbook-runs"[^>]*>Playbooks <span class="badge" title="runs waiting for you">1</);
  assert.match(nav, /class="nav-item active" href="#\/insights"[^]*?title="runs waiting for you">1</);
  assert.equal((nav.match(/runs waiting for you/g) ?? []).length, 1, 'one place for it in the rail');
  S.snap = { ...S.snap, runs: [] };
  assert.match(String(await route('#/playbook-runs')), /No playbook has run/);
  assert.match(String(await route('#/runs')), /No playbook has run/);
});

test('a repeated stage is one chip with its count, so no label repeats in an item', T, () => {
  const m = mergeMs([{ key: 'implemented', label: 'Implemented', count: 2 }, { key: 'implemented', label: 'Implemented' }, { key: 'reviewed', label: 'Reviewed' }]);
  assert.deepEqual(m.map((x) => [x.label, x.count ?? 1]), [['Implemented', 3], ['Reviewed', 1]]);
});

test('a last word shorter than a sentence is no result', T, () => {
  assert.equal(sentence('Sim.'), '');
  assert.equal(sentence('Pode seguir.'), '');
  assert.equal(sentence(null), '');
  assert.equal(sentence('The fix is on the branch.'), 'The fix is on the branch.');
  const says = sessionAsks({ waits: true, live: true, status: 'idle', ask: { kind: 'report', questions: [], options: [], summary: 'Sim.' } });
  assert.doesNotMatch(says, /Sim\./);
  assert.match(says, /^Finished/);
});

test('review 3: what the operator chose holds when the run the page speaks for changes', T, async () => {
  const waits = { ...THREE[0], status: 'waiting-human', waiting: { gate: 'G5', since: '2026-11-01T10:30:00Z' } };
  load([waits, THREE[1]]);
  assert.deepEqual(open(await ticket()), [['r2', 'false'], ['r1', 'true']]);
  const toOpen = /data-show="(run-[^"]*-r2)"/.exec(await ticket())[1];
  load([THREE[0], THREE[1]], [toOpen]);
  assert.deepEqual(open(await ticket()), [['r2', 'true'], ['r1', 'false']], 'r1 was answered: the r2 being read stays open');
  load([THREE[0], THREE[1]]);
  const toClose = /data-show="(run-[^"]*-r2)"/.exec(await ticket())[1];
  load(THREE, [toClose]);
  assert.deepEqual(open(await ticket()), [['r3', 'true'], ['r2', 'false'], ['r1', 'false']], 'r2 was closed: a newer run does not reopen it');
});

test('review 3: a gate passed on the way or a failed check is no verdict, and an abandoned run has none', T, () => {
  assert.equal(verdictOf({ status: 'abandoned', progress: 'ABC · verdict PASS · stopped' }), null);
  assert.equal(verdictOf({ status: 'partial', progress: 'ABC · G3 PASS · stopped' }), null);
  assert.equal(verdictOf({ status: 'done', progress: 'ABC · G5 PASS · CI FAIL' }), null);
  assert.equal(verdictOf({ status: 'done', progress: 'ABC · verdict: PASS' }).word, 'Pass');
  assert.equal(verdictOf({ status: 'done', progress: 'ABC · verdict FAIL · re-test opened as r3' }).word, 'Fail');
});

test('review 3: a guessed link says probably', T, async () => {
  load([THREE[1]]);
  const row = S.snap.subjects.find((x) => x.subject === base.subject && x.project === base.project);
  const sure = { id: 's-sure', subject: base.subject, title: 'Sure one', runs: [{ run: THREE[1].id, link: 'confirmed' }] };
  const guess = { id: 's-guess', subject: base.subject, title: 'Guessed one', runs: [{ run: THREE[1].id, link: 'probable' }] };
  const body = text(String(await runsCard(row, [THREE[1]], [sure, guess], THREE[1].id)));
  assert.match(body, /Ran by Sure one/);
  assert.match(body, /Probably ran by Guessed one/);
  assert.doesNotMatch(body, /Other work/);
});

test('review 3: a run not started sorts last, and one of unknown status is not called finished', T, async () => {
  const none = mk(2, { started: null, progress: null });
  load([THREE[0], none, mk(3, { progress: null })]);
  assert.deepEqual(open(await ticket()).map(([n]) => n), ['r3', 'r1', 'r2']);
  load([mk(1, { status: 'unknown', progress: null })]);
  Object.assign(S, { pipeResult: 'all', pipeProject: 'all' });
  assert.doesNotMatch(String(await route('#/pipelines')), /Success/);
});

test('review 3: what is on screen has no "Show" button, and Other work says it names the latest five', T, async () => {
  load([THREE[2]]);
  S.details = true;
  const detailed = await ticket();
  assert.doesNotMatch(detailed, /data-show="did-/);
  S.details = false;
  load([{ ...THREE[2], status: 'blocked', waiting: { gate: 'G2', since: '2026-11-01T10:30:00Z' } }]);
  const blocked = text(await ticket());
  assert.match(blocked, /Show stages over time/);
  assert.doesNotMatch(blocked, /Show phases/);
  load([THREE[1]]);
  const row = S.snap.subjects.find((x) => x.subject === base.subject && x.project === base.project);
  const many = Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, subject: base.subject, title: `S ${i}`, runs: [] }));
  assert.match(text(String(await runsCard(row, [THREE[1]], many, THREE[1].id))), /Other work 7 sessions, the latest 5/);
});

test('a hyper run says so on its row and lists what it assumed for the owner (plan 042)', T, async () => {
  const hyper = mk(3, { status: 'active', mode: 'hyper', assumed: [{ sheet: 'plan', item: 3, option: 'B', ts: '2026-11-03T10:05:00Z' }] });
  load([THREE[0], THREE[1], hyper], [`run-${hyper.id}`]);
  const items = (await ticket()).split('class="ritem ').slice(1);
  const row = items.find((i) => i.includes('bug-resolution-r3'));
  assert.match(row, /class="pill hyper"/);
  assert.match(text(row), /Assumed for you plan item 3: B/);
  assert.doesNotMatch(items.find((i) => i.includes('bug-resolution-r2')), /pill hyper|Assumed for you/, 'an ordinary run shows neither');
});
