// Runs as a timeline (plan 026 slice 5, for plan 025 slice 3 and plan 024 slices 2 to 4): stacked on the ticket, and
// #/runs across projects. Offline, over the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { S } from '../state.js';
import { route } from '../routes.js';
import { rail } from './rail.js';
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

test('#/runs lists every run by what it needs, links each to its ticket, and filters by playbook', T, async () => {
  const waits = { ...THREE[0], status: 'waiting-human', waiting: { gate: 'G5', since: '2026-11-01T10:30:00Z' } };
  const other = mk(4, { subject: 'ABC-99', playbook: 'ticket-tester', id: `${base.project}/ABC-99/ticket-tester-r4`, folder: 'ticket-tester-r4' });
  load([waits, THREE[1], THREE[2], other]);
  const html = String(await route('#/runs'));
  for (const r of S.snap.runs) assert.ok(html.includes(`#/r/${encodeURIComponent(r.id)}`), `lists ${r.id}`);
  const headings = [...html.matchAll(/<h2>([^<]+)/g)].map((m) => m[1]);
  assert.deepEqual(headings.slice(0, 3), ['Waiting for you', 'Running', 'Finished']);
  assert.ok(html.indexOf(encodeURIComponent(waits.id)) < html.indexOf(encodeURIComponent(THREE[1].id)), 'what waits first');
  assert.match(html, /href="#\/runs\/ticket-tester"/, 'a filter is a plain link');
  const only = String(await route('#/runs/ticket-tester'));
  assert.ok(only.includes(encodeURIComponent(other.id)));
  assert.ok(!only.includes(encodeURIComponent(THREE[1].id)));
  assert.match(only, /href="#\/runs\/ticket-tester"[^>]*aria-current="true"/);
});

test('#/runs says so when there are none, and the rail shows what waits', T, async () => {
  const waits = { ...THREE[0], status: 'waiting-human', waiting: { gate: 'G5', since: '2026-11-01T10:30:00Z' } };
  load([waits]);
  S.snap = { ...S.snap, runs: [waits] };
  const nav = String(rail('#/runs').nav);
  assert.match(nav, /class="nav-item active" href="#\/runs"/);
  assert.match(nav, /href="#\/runs"[\s\S]*?class="badge"[^>]*>1</);
  S.snap = { ...S.snap, runs: [] };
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

test('review 3: a guessed link says probably, and no run line nests a second tab stop', T, async () => {
  load([THREE[1]]);
  const row = S.snap.subjects.find((x) => x.subject === base.subject && x.project === base.project);
  const sure = { id: 's-sure', subject: base.subject, title: 'Sure one', runs: [{ run: THREE[1].id, link: 'confirmed' }] };
  const guess = { id: 's-guess', subject: base.subject, title: 'Guessed one', runs: [{ run: THREE[1].id, link: 'probable' }] };
  const body = text(String(await runsCard(row, [THREE[1]], [sure, guess], THREE[1].id)));
  assert.match(body, /Ran by Sure one/);
  assert.match(body, /Probably ran by Guessed one/);
  assert.doesNotMatch(body, /Other work/);
  load([{ ...THREE[2], timeline: full.timeline }]);
  const line = /<a class="rline"[\s\S]*?<\/a>/.exec(String(await route('#/runs')))[0];
  assert.doesNotMatch(line, /tabindex/);
  assert.match(line, /class="steps" role="img" aria-label="[^"]*phase \d+ of \d+/);
});

test('review 3: a run not started sorts last, and one of unknown status is not called finished', T, async () => {
  const none = mk(2, { started: null, progress: null });
  load([THREE[0], none, mk(3, { progress: null })]);
  assert.deepEqual(open(await ticket()).map(([n]) => n), ['r3', 'r1', 'r2']);
  load([mk(1, { status: 'unknown', progress: null })]);
  const html = String(await route('#/runs'));
  assert.deepEqual([...html.matchAll(/<h2>([^<]+)/g)].map((m) => m[1]).slice(0, 1), ['Running']);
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
