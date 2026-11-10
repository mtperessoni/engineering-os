// A ticket's delivery pipeline (plan 037): seven fixed stations, where it is, who holds it, and each return a failed gate made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, deliveryOf } from './delivery.mjs';

const T = { timeout: 5000 };
const ev = (key, ts, source = 'recorded') => ({ key, ts, source, label: key });
const at = (d) => d.at;
const st = (d, key) => d.stations.find((s) => s.key === key);
const of = (o) => deliveryOf({ kind: 'ticket', milestones: { events: [] }, runs: [], stage: { stage: 'doing', holder: 'nobody', next: 'pick_up', pr: null, backflows: { count: 0, reasons: [] } }, ...o });
const round = (n, ts, high = 0, critical = 0) => ({ round: n, ts, high, critical });
const D = (h) => `2026-01-01T${String(h).padStart(2, '0')}:00:00Z`;

test('seven stations for a ticket, six for a plan or ad hoc work (no pull request)', T, () => {
  assert.deepEqual(STATIONS, ['understand', 'plan', 'build', 'review', 'test', 'pr', 'done']);
  assert.deepEqual(of({}).stations.map((s) => s.key), STATIONS);
  assert.deepEqual(of({ kind: 'plan' }).stations.map((s) => s.key), ['understand', 'plan', 'build', 'review', 'test', 'done']);
  assert.deepEqual(of({ kind: 'adhoc' }).stations.map((s) => s.key), ['understand', 'plan', 'build', 'review', 'test', 'done']);
});

test('nothing recorded: at Understand, nobody holds it, no return', T, () => {
  const d = of({});
  assert.equal(at(d), 'understand');
  assert.equal(d.holder, 'nobody');
  assert.equal(st(d, 'understand').state, 'idle');
  assert.equal(st(d, 'done').state, 'todo');
  assert.deepEqual(d.returns, []);
});

test('Understand: a bug needs its reproduction and its cause; a feature its requirements or criteria', T, () => {
  const half = of({ bug: true, milestones: { events: [ev('reproduced', D(1))] } });
  assert.equal(at(half), 'understand');
  assert.equal(st(half, 'understand').signal, 'Reproduced · no cause yet');
  const bug = of({ bug: true, milestones: { events: [ev('reproduced', D(1)), ev('diagnosed', D(2))] } });
  assert.equal(st(bug, 'understand').state, 'passed');
  assert.equal(st(bug, 'understand').signal, 'Reproduced · cause found');
  assert.equal(at(bug), 'plan');
  const feature = of({ runs: [{ id: 'f', playbook: 'feature-development', started: D(1), criteria: [{ kind: 'ticket', status: 'confirmed' }, { kind: 'ticket', status: 'unmet' }] }] });
  assert.equal(st(feature, 'understand').state, 'passed');
  assert.equal(st(feature, 'understand').signal, 'Requirements clear · 2 criteria');
  const inferred = of({ bug: true, milestones: { events: [ev('reproduced', D(1), 'inferred'), ev('diagnosed', D(2), 'inferred')] } });
  assert.equal(st(inferred, 'understand').probable, true, 'only a session suggests it');
});

test('a later station reached makes an unrecorded earlier one skipped, never passed', T, () => {
  const d = of({ milestones: { events: [ev('implemented', D(3))] }, commits: 4, stage: { stage: 'doing', holder: 'agent', next: 'watch', pr: null, backflows: { count: 0, reasons: [] } } });
  assert.equal(at(d), 'review');
  assert.equal(st(d, 'build').signal, '4 commits');
  assert.equal(st(d, 'plan').state, 'skipped');
  assert.equal(st(d, 'plan').signal, 'No plan');
  assert.equal(st(d, 'review').state, 'now', 'an agent works at the current station');
});

test('a PR, a review or a test means code exists, with no implemented milestone recorded', T, () => {
  const d = of({ stage: { stage: 'pr', holder: 'others', next: 'wait_review', pr: { number: 3, state: 'open', ci: 'green', review: 'review_required', created: D(2) }, backflows: { count: 0, reasons: [] } } });
  assert.equal(st(d, 'build').state, 'passed');
  assert.equal(st(d, 'build').signal, 'Implemented');
  assert.equal(at(d), 'pr');
});

test('a review round with a High open sends it back to Build; a clean round closes the return and keeps its count', T, () => {
  const events = [ev('implemented', D(1))];
  const open = of({ milestones: { events }, runs: [{ id: 'r', started: D(0), reviews: [round(1, D(2), 2)] }] });
  assert.equal(at(open), 'build');
  assert.equal(st(open, 'review').state, 'failed');
  assert.deepEqual(open.returns.map((r) => [r.from, r.to, r.count, r.open]), [['review', 'build', 1, true]]);
  const closed = of({ milestones: { events: [...events, ev('implemented', D(3))] }, runs: [{ id: 'r', started: D(0), reviews: [round(1, D(2), 2), round(2, D(4))] }] });
  assert.equal(at(closed), 'test');
  assert.equal(st(closed, 'review').state, 'passed');
  assert.equal(st(closed, 'review').signal, '2 rounds · 0 open');
  assert.deepEqual(closed.returns.map((r) => [r.from, r.count, r.open]), [['review', 1, false]]);
});

test('a failed test sends it back; Review must pass again only once commits came after its last round', T, () => {
  const runs = [{ id: 'r', started: D(0), reviews: [round(1, D(2))] }, { id: 't', started: D(3), updated: D(4), verdict: 'FAIL', criteria: [{ kind: 'ticket', status: 'confirmed' }, { kind: 'ticket', status: 'unmet' }] }];
  const fresh = of({ milestones: { events: [ev('implemented', D(1))] }, runs });
  assert.equal(at(fresh), 'build');
  assert.equal(st(fresh, 'test').state, 'failed');
  assert.equal(st(fresh, 'test').signal, 'Failed · 1/2 criteria');
  assert.equal(st(fresh, 'review').state, 'passed', 'no fix yet: the review still speaks');
  const fixing = of({ milestones: { events: [ev('implemented', D(1)), ev('implemented', D(5))] }, runs });
  assert.equal(st(fixing, 'review').state, 'redo');
});

test('a blocked test fails its station without a return; a regression after a pass reopens Test', T, () => {
  const blocked = of({ milestones: { events: [ev('implemented', D(1))] }, runs: [{ id: 't', started: D(2), updated: D(3), verdict: 'BLOCKED' }] });
  assert.equal(at(blocked), 'test');
  assert.equal(st(blocked, 'test').state, 'failed');
  assert.equal(st(blocked, 'test').signal, 'Blocked');
  assert.deepEqual(blocked.returns, []);
  const red = of({ milestones: { events: [ev('implemented', D(1)), ev('regressed', D(5))] }, runs: [{ id: 't', started: D(2), updated: D(3), verdict: 'PASS' }] });
  assert.equal(at(red), 'build');
  assert.equal(st(red, 'test').signal, 'Red after a retest');
  assert.deepEqual(red.returns.map((r) => [r.from, r.open]), [['test', true]]);
});

test('a retest the run recorded closes a return a session inferred; a retest only inferred does not', T, () => {
  const recorded = of({ milestones: { events: [ev('implemented', D(1)), ev('regressed', D(3), 'inferred'), ev('verified', D(4))] } });
  assert.notEqual(at(recorded), 'build');
  assert.deepEqual(recorded.returns.map((r) => [r.from, r.open]), [['test', false]]);
  assert.equal(st(recorded, 'test').state, 'passed');
  const inferredOnly = of({ milestones: { events: [ev('implemented', D(1)), ev('regressed', D(3), 'inferred'), ev('verified', D(4), 'inferred')] } });
  assert.equal(at(inferredOnly), 'build');
  assert.deepEqual(inferredOnly.returns.map((r) => [r.from, r.open]), [['test', true]]);
});

test('two recorded retests folded into one milestone close a return opened between them', T, () => {
  const folded = { ...ev('verified', D(3)), count: 2, ts_end: D(5) };
  const d = of({ milestones: { events: [ev('implemented', D(1)), folded, ev('regressed', D(4), 'inferred')] } });
  assert.notEqual(at(d), 'build');
  assert.deepEqual(d.returns.map((r) => [r.from, r.open]), [['test', false]]);
});

test('a new test run reproducing the bug again is no return: only a failed gate is', T, () => {
  const events = ['reproduced', 'diagnosed', 'implemented', 'reproduced', 'verified', 'reproduced', 'verified'].map((k, i) => ev(k, D(i + 1)));
  const d = of({ bug: true, milestones: { events } });
  assert.deepEqual(d.returns, []);
});

test('a PR open and approved waits for your merge, even when a closing note says the work is done', T, () => {
  const pr = { number: 7, state: 'open', ci: 'green', review: 'approved', created: D(6) };
  const runs = [{ id: 't', started: D(4), updated: D(5), verdict: 'PASS' }];
  const d = of({ milestones: { events: [ev('implemented', D(1))] }, runs, stage: { stage: 'closed', holder: null, next: null, pr, backflows: { count: 0, reasons: [] } } });
  assert.equal(at(d), 'pr');
  assert.equal(d.holder, 'you');
  assert.equal(d.next, 'merge');
  assert.equal(st(d, 'pr').state, 'wait');
  assert.equal(st(d, 'pr').signal, '#7 · CI green · approved');
  assert.equal(st(d, 'done').state, 'todo');
  assert.equal(st(d, 'done').signal, 'Not merged');
  assert.equal(d.since, D(6));
});

test('changes requested and red CI send it back from the pull request; a merge is Done', T, () => {
  const pr = { number: 9, state: 'open', ci: 'red', review: 'changes_requested', created: D(2), updated: D(4) };
  const back = of({ milestones: { events: [ev('implemented', D(1))] }, stage: { stage: 'pr', holder: 'you', next: 'fix_ci', pr, backflows: { count: 1, reasons: [{ kind: 'changes_requested', ts: D(3), pr: 9 }] } } });
  assert.equal(at(back), 'build');
  assert.equal(st(back, 'pr').state, 'failed');
  assert.deepEqual(back.returns.map((r) => [r.from, r.count, r.open]), [['pr', 2, true]]);
  const merged = of({ milestones: { events: [ev('implemented', D(1))] }, stage: { stage: 'merged', holder: null, next: null, pr: { number: 9, state: 'merged', merged: D(8) }, backflows: { count: 0, reasons: [] } } });
  assert.equal(at(merged), 'done');
  assert.equal(st(merged, 'done').state, 'passed');
  assert.equal(st(merged, 'done').passedAt, D(8), 'when it passed: the clock of the Health tab');
  assert.equal(st(back, 'pr').passedAt, null, 'a failed station has not passed');
  assert.equal(merged.holder, null);
});

test('a push with no PR synced makes the pull request probable; a plan closes without one', T, () => {
  const pushed = of({ milestones: { events: [ev('implemented', D(1)), ev('shipped', D(2), 'inferred')] } });
  assert.equal(at(pushed), 'pr');
  assert.equal(st(pushed, 'pr').probable, true);
  assert.equal(st(pushed, 'pr').signal, 'Pushed · no PR synced');
  const plan = of({ kind: 'plan', milestones: { events: [ev('started', D(0)), ev('implemented', D(1))] }, stage: { stage: 'closed', holder: null, next: null, pr: null, backflows: { count: 0, reasons: [] } } });
  assert.equal(at(plan), 'done');
  assert.equal(st(plan, 'done').signal, 'Closed');
});

test('a criteria matrix that is missing or in another shape counts nothing and breaks nothing', T, () => {
  for (const criteria of [null, { rows: 3 }, 'x']) {
    const d = of({ runs: [{ id: 't', playbook: 'feature-development', started: D(1), updated: D(2), verdict: 'PASS', criteria }] });
    assert.equal(st(d, 'test').signal, 'Passed');
  }
});

test('a feature whose run recorded criteria in another shape still has its requirements', T, () => {
  const d = of({ runs: [{ id: 'f', playbook: 'feature-development', started: D(1), criteria: { rows: 3 } }] });
  assert.equal(st(d, 'understand').state, 'passed');
  assert.equal(st(d, 'understand').signal, 'Requirements clear');
});

test('the same event repeated in a row at a station folds into one with its count', T, () => {
  const d = of({ milestones: { events: [ev('implemented', D(1)), ev('verified', D(2), 'inferred'), ev('verified', D(3), 'inferred'), ev('verified', D(4), 'inferred')] } });
  const events = st(d, 'test').events;
  assert.equal(events.length, 1);
  assert.equal(events[0].count, 3);
  assert.equal(events[0].ts, D(4), 'when it last happened');
});

test('each station keeps its own events, a return among them', T, () => {
  const d = of({ milestones: { events: [ev('implemented', D(1))] }, runs: [{ id: 'r', started: D(0), reviews: [round(1, D(2), 1)] }] });
  const words = st(d, 'review').events.map((e) => [e.kind, e.word]);
  assert.deepEqual(words, [['return', 'Round 1: 1 High · back to Build']]);
  assert.ok(st(d, 'build').events.length >= 1);
});

test('review 1: a new PR open and passing closes the return of a PR closed before it; a merge closes it too', T, () => {
  const backflows = { count: 1, reasons: [{ kind: 'pr_closed', ts: D(2), pr: 1 }] };
  const again = of({ milestones: { events: [ev('implemented', D(1))] }, stage: { stage: 'pr', holder: 'you', next: 'merge', pr: { number: 2, state: 'open', ci: 'green', review: 'approved', created: D(3), updated: D(4) }, backflows } });
  assert.equal(at(again), 'pr');
  assert.deepEqual(again.returns.map((r) => [r.from, r.count, r.open]), [['pr', 1, false]]);
  assert.deepEqual(st(again, 'pr').events.map((e) => e.word), ['#1 closed without merge · back to Build', '#2 opened'], 'the passing gate adds no event of its own');
  const merged = of({ milestones: { events: [ev('implemented', D(1))] }, stage: { stage: 'merged', holder: null, next: null, pr: { number: 2, state: 'merged', created: D(3), merged: D(5) }, backflows } });
  assert.equal(at(merged), 'done');
  assert.equal(merged.open, 0, 'done carries no open return');
});

test('review 1: a regression after the merge reopens the work; a return left open before the merge closes with it', T, () => {
  const pr = { number: 3, state: 'merged', created: D(2), merged: D(4) };
  const red = of({ milestones: { events: [ev('implemented', D(1)), ev('regressed', D(6))] }, stage: { stage: 'merged', holder: null, next: null, pr, backflows: { count: 0, reasons: [] } } });
  assert.equal(at(red), 'build');
  assert.equal(st(red, 'test').state, 'failed');
  assert.equal(st(red, 'done').state, 'todo');
  assert.equal(red.open, 1);
  const before = of({ milestones: { events: [ev('implemented', D(1)), ev('regressed', D(3))] }, stage: { stage: 'merged', holder: null, next: null, pr, backflows: { count: 0, reasons: [] } } });
  assert.equal(at(before), 'done');
  assert.equal(before.open, 0);
  assert.equal(before.returned, 1, 'the return still counts');
});

test('review 1: a round with no time of its own takes its run\'s, so the newest round speaks', T, () => {
  const runs = [{ id: 'a', started: D(1), updated: D(2), reviews: [round(1, D(2), 1)] }, { id: 'b', started: D(4), updated: D(6), reviews: [{ round: 2, high: 0, critical: 0 }] }];
  const d = of({ milestones: { events: [ev('implemented', D(0)), ev('implemented', D(3))] }, runs });
  assert.equal(st(d, 'review').state, 'passed');
  assert.equal(st(d, 'review').signal, '2 rounds · 0 open');
});

test('review 1: odd shapes break nothing: runs null, reviews an object, a null round or criterion', T, () => {
  for (const runs of [null, [null], [{ id: 'x', started: D(1), reviews: { round: 1 } }], [{ id: 'y', started: D(1), reviews: [null] }], [{ id: 'z', started: D(1), updated: D(2), verdict: 'PASS', criteria: [null, { kind: 'ticket', status: 'confirmed' }] }]]) {
    assert.doesNotThrow(() => of({ runs }), JSON.stringify(runs));
  }
  assert.equal(st(of({ runs: [{ id: 'z', started: D(1), updated: D(2), verdict: 'PASS', criteria: [null, { kind: 'ticket', status: 'confirmed' }] }] }), 'test').signal, 'Passed · 1/1 criteria');
});
