// Tests for tools/cockpit/progress.mjs (plan 013 slice 1). Pure functions over snapshot records: no files, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROGRESS, MILESTONES, taskOutcome, taskActivity, taskState, sessionWaits, runMilestones, sessionMilestones, taskMilestones, sessionStory, noteOf, closingOf, aliasOf, prSubjectNames, alertLifecycle } from './progress.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-07T15:00:00Z');
const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();
const DAY = 24 * 60;

/** A session record as model.mjs builds it, with the fields progress reads. */
function ses(o = {}) {
  return {
    id: o.id ?? `s-${Math.random().toString(16).slice(2, 10)}`, name: null, title: o.title ?? null,
    live: Boolean(o.live), status: o.status ?? (o.live ? 'busy' : 'ended'), status_since: o.status_since ?? null,
    project: 'a', subject: o.subject ?? 'ABC-1', relation: o.relation ?? 'worked',
    started: o.started ?? iso(120), ended: o.live ? null : (o.ended ?? iso(60)), last: o.last ?? iso(60),
    active_min: 30, checks: o.checks ?? [], commits: o.commits ?? [], pushes: o.pushes ?? 0, prs: o.prs ?? 0,
    skills: o.skills ?? [], agents: o.agents ?? [], tracker: o.tracker ?? {}, ask: o.ask ?? null, asking: o.asking ?? [],
    on_prompt: o.on_prompt ?? false,
  };
}
const run = (o = {}) => ({ id: 'a/ABC-1/r1', playbook: 'bug-resolution', status: 'active', started: iso(300), updated: iso(30), legacy: false, waiting: null, events: [], ...o });
const check = (minAgo, exit, kind = 'test') => ({ kind, ts: iso(minAgo), exit });
const commit = (minAgo, subject) => ({ sha: `c${minAgo}`, ts: iso(minAgo), ...(subject ? { subject } : {}) });

// --- outcome ----------------------------------------------------------------------------------------------------------

test('outcome: the latest closed run is confirmed and wins over notes and sessions', T, () => {
  const o = taskOutcome({ runs: [run({ status: 'done', updated: iso(10) })], notes: [{ ts: iso(20), result: 'fail' }], sessions: [ses()], now: NOW });
  assert.deepEqual([o.value, o.confidence, o.from, o.closed, o.success], ['done', 'confirmed', 'run', true, true]);
});

test('outcome: a run note decides without a closed run; ok is done, fail is failed, abandoned is kept', T, () => {
  const by = (result) => taskOutcome({ runs: [], notes: [{ ts: iso(20), result }], sessions: [ses({ started: iso(100), last: iso(30) })], now: NOW });
  assert.deepEqual([by('ok').value, by('ok').from, by('ok').confidence], ['done', 'note', 'confirmed']);
  assert.equal(by('fail').value, 'failed');
  assert.equal(by('fail').success, false);
  assert.equal(by('fail').closed, true);
  assert.equal(by('partial').value, 'partial');
  assert.equal(by('partial').success, false);
  assert.equal(by('abandoned').value, 'abandoned');
});

test('outcome: the tracker status category done closes a task that has no run or note', T, () => {
  const o = taskOutcome({ runs: [], notes: [], tracker: { status: 'Closed', category: 'done' }, sessions: [ses()], now: NOW });
  assert.deepEqual([o.value, o.from, o.confidence], ['done', 'tracker', 'confirmed']);
  const open = taskOutcome({ runs: [], notes: [], tracker: { status: 'In Progress', category: 'indeterminate' }, sessions: [ses({ last: iso(10) })], now: NOW });
  assert.equal(open.from, 'sessions');
});

test('outcome from sessions is probable: delivered with a commit or PR, no_result after 24 h, open while live', T, () => {
  assert.deepEqual(Object.values(pick(taskOutcome({ runs: [], notes: [], sessions: [ses({ commits: [commit(70)] })], now: NOW }))), ['delivered', 'probable', true, true]);
  assert.equal(taskOutcome({ runs: [], notes: [], sessions: [ses({ prs: 1 })], now: NOW }).value, 'delivered');
  assert.equal(taskOutcome({ runs: [], notes: [], sessions: [ses({ last: iso(25 * 60), started: iso(26 * 60) })], now: NOW }).value, 'no_result');
  assert.equal(taskOutcome({ runs: [], notes: [], sessions: [ses({ last: iso(60) })], now: NOW }).value, 'open');
  assert.equal(taskOutcome({ runs: [], notes: [], sessions: [ses({ live: true, commits: [commit(5)] })], now: NOW }).value, 'open');
});
const pick = (o) => ({ value: o.value, confidence: o.confidence, closed: o.closed, success: o.success });

test('outcome: an open run stays open even with commits in its sessions', T, () => {
  const o = taskOutcome({ runs: [run({ status: 'active' })], notes: [], sessions: [ses({ commits: [commit(70)] })], now: NOW });
  assert.deepEqual([o.value, o.from, o.closed], ['open', 'run', false]);
});

test('outcome: a session that worked on the task after its outcome reopens it, keeping the earlier one', T, () => {
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(300), result: 'ok' }], sessions: [ses({ started: iso(400), last: iso(310) }), ses({ started: iso(100), last: iso(50) })], now: NOW });
  assert.equal(o.value, 'open');
  assert.equal(o.previous.value, 'done');
  assert.equal(o.reopened, true);
});

test('plan 017 D1: the same session committing well after its closing note reopens the task', T, () => {
  // Plan 012: a partial note after slice 1, then slices 2-4 committed by the same, still running, session.
  const s = ses({ live: true, status: 'busy', started: iso(400), last: iso(1), commits: [commit(300), commit(120), commit(60)] });
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(301), result: 'partial' }], sessions: [s], now: NOW });
  assert.deepEqual([o.value, o.closed, o.reopened, o.previous.value], ['open', false, true, 'partial']);
  const m = taskMilestones({ sessions: [s], outcome: o });
  assert.equal(m.events.some((e) => e.key === 'closed'), false);
});

test('plan 017 D1: the commit that follows its own note, and an idle session after it, keep the task closed', T, () => {
  const s = ses({ live: true, status: 'idle', status_since: iso(28), started: iso(200), last: iso(28), commits: [commit(100), commit(30)] });
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(31), result: 'ok' }], sessions: [s], now: NOW });
  assert.deepEqual([o.value, o.closed], ['done', true]);
  // A partial note with nothing after it is truthfully partly done (plan 017 D2).
  const p = taskOutcome({ runs: [], notes: [{ ts: iso(31), result: 'partial' }], sessions: [{ ...s, commits: [commit(100)] }], now: NOW });
  assert.deepEqual([p.value, p.closed], ['partial', true]);
  // A done note says nothing is left: a later commit of its session is a follow-up or housekeeping (plan 013's session
  // committed an unrelated PRD 40 min after its "ok" note), not the task going on.
  const d = taskOutcome({ runs: [], notes: [{ ts: iso(100), result: 'ok' }], sessions: [{ ...s, commits: [commit(120), commit(30)] }], now: NOW });
  assert.deepEqual([d.value, d.closed], ['done', true]);
});

test('plan 017 D3: the stepper names a reached close by its outcome, and keeps "Done" as the goal', T, () => {
  const s = ses({ started: iso(200), last: iso(40), commits: [commit(100)] });
  const label = (result) => {
    const o = taskOutcome({ runs: [], notes: [{ ts: iso(35), result }], sessions: [s], now: NOW });
    return taskMilestones({ sessions: [s], outcome: o }).stepper.find((x) => x.key === 'closed').label;
  };
  assert.deepEqual(['ok', 'partial', 'fail', 'abandoned'].map(label), ['Done', 'Partly done', 'Failed', 'Abandoned']);
  const open = taskMilestones({ sessions: [ses({ live: true, commits: [commit(100)] })], outcome: null }).stepper.find((x) => x.key === 'closed');
  assert.deepEqual([open.label, open.reached], ['Done', false]);
});

test('outcome: a session that only mentioned the task neither reopens nor delivers it', T, () => {
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(300), result: 'ok' }], sessions: [ses({ started: iso(100), relation: 'mentioned', commits: [commit(90)] })], now: NOW });
  assert.equal(o.value, 'done');
});

test('review r1: a tracker close carries its time, so a later session reopens it', T, () => {
  const t = { status: 'Done', category: 'done', ts: iso(300) };
  const closed = taskOutcome({ runs: [], notes: [], tracker: t, sessions: [ses({ started: iso(400), last: iso(300) })], now: NOW });
  assert.deepEqual([closed.value, closed.since], ['done', iso(300)]);
  const reopened = taskOutcome({ runs: [], notes: [], tracker: t, sessions: [ses({ started: iso(400), last: iso(300) }), ses({ started: iso(100), last: iso(50) })], now: NOW });
  assert.equal(reopened.reopened, true);
});

test('review r1: a live session asleep for days is not activity; its commits deliver the task', T, () => {
  const asleep = ses({ live: true, status: 'idle', status_since: iso(3 * DAY), started: iso(3 * DAY + 120), last: iso(3 * DAY), commits: [commit(3 * DAY + 30)] });
  assert.equal(taskOutcome({ runs: [], notes: [], sessions: [asleep], now: NOW }).value, 'delivered');
  assert.equal(taskState({ runs: [], notes: [], sessions: [asleep], now: NOW }).column, 'finished');
  const old = { ...asleep, status_since: iso(20 * DAY), started: iso(20 * DAY + 60), last: iso(20 * DAY), commits: [commit(20 * DAY + 30)] };
  assert.equal(taskState({ runs: [], notes: [], sessions: [old], now: NOW }).column, 'history');
});

test('review r1: a null note line breaks nothing', T, () => {
  assert.doesNotThrow(() => taskState({ runs: [], notes: [null, 'x', { ts: iso(5), result: 'ok' }], sessions: [ses()], now: NOW }));
  assert.equal(noteOf(ses(), [null, 7]), null);
});

// --- activity and board -----------------------------------------------------------------------------------------------

test('activity: running beats waiting beats quiet; an old idle session is dormant, not waiting', T, () => {
  const question = { kind: 'question', questions: ['Sigo?'], options: [] };
  assert.equal(taskActivity({ sessions: [ses({ live: true, status: 'busy' }), ses({ live: true, status: 'idle', status_since: iso(40) })], runs: [], now: NOW }).value, 'running');
  assert.equal(taskActivity({ sessions: [ses({ live: true, status: 'idle', status_since: iso(40), ask: question })], runs: [], now: NOW }).value, 'waiting');
  // Owner, 2026-11-07: a session that finished its turn and asks nothing does not wait for the owner.
  assert.equal(taskActivity({ sessions: [ses({ live: true, status: 'idle', status_since: iso(40) })], runs: [], now: NOW }).value, 'idle');
  assert.equal(taskActivity({ sessions: [ses({ live: true, status: 'idle', status_since: iso(13 * 60) })], runs: [], now: NOW }).value, 'quiet');
  assert.equal(taskActivity({ sessions: [], runs: [run({ status: 'waiting-human', waiting: { gate: 'G2' } })], now: NOW }).value, 'waiting');
  assert.equal(taskActivity({ sessions: [ses()], runs: [], now: NOW }).value, 'quiet');
});

test('board column: running, needs you, stalled, finished, and history after the horizon whatever the outcome', T, () => {
  const col = (o) => taskState({ runs: [], notes: [], sessions: [], now: NOW, ...o }).column;
  assert.equal(col({ sessions: [ses({ live: true })] }), 'running');
  assert.equal(col({ sessions: [ses({ live: true, status: 'idle', status_since: iso(40), ask: { kind: 'decision', questions: [], options: ['a', 'b'] } })] }), 'waiting');
  assert.equal(col({ sessions: [ses({ live: true, status: 'idle', status_since: iso(40), ask: { kind: 'report', questions: [], options: [], summary: 'Pronto.' } })] }), 'stalled');
  assert.equal(col({ sessions: [ses({ last: iso(2 * DAY), started: iso(2 * DAY + 60) })] }), 'stalled');
  assert.equal(col({ sessions: [ses({ commits: [commit(70)] })] }), 'finished');
  assert.equal(col({ sessions: [ses({ last: iso(20 * DAY), started: iso(20 * DAY + 60) })] }), 'history');
  assert.equal(col({ sessions: [ses({ last: iso(20 * DAY), started: iso(20 * DAY + 60), commits: [commit(20 * DAY + 10)] })] }), 'history');
  assert.equal(PROGRESS.horizonDays, 4); // owner, 2026-11-11: shared/settle.mjs BOARD
  assert.equal(col({ sessions: [ses({ last: iso(5 * DAY), started: iso(5 * DAY + 60) })] }), 'history');
});

// Owner, 2026-11-07: "if it is defined as done, it is done". Plans 010 and 012 sat in "waiting for you" with an ok note
// because their sessions' VS Code tabs stayed open, idle, after a final report that asked nothing.
test('done is done: an ok note and an idle session that only reports is finished, not waiting', T, () => {
  const report = ses({ live: true, status: 'idle', status_since: iso(5), started: iso(200), last: iso(5), ask: { kind: 'report', questions: [], options: [], summary: 'Run encerrada.' } });
  const st = taskState({ runs: [], notes: [{ ts: iso(8), result: 'ok' }], sessions: [report], now: NOW });
  assert.deepEqual([st.outcome.value, st.activity.value, st.column], ['done', 'idle', 'finished']);
  // The owner wrote after the note and the session replied with a report, no new note (plan 010): the task's outcome
  // does not read owner_last (only the session's closed light, closingOf, does), so the task stays done.
  const after = taskState({ runs: [], notes: [{ ts: iso(30), result: 'ok' }], sessions: [{ ...report, owner_last: iso(10) }], now: NOW });
  assert.equal(after.column, 'finished');
  // Plan 029: a task's partial note no longer makes a session wait: its own note says, conclusionOf, and its light is pending.
  const partial = taskState({ runs: [], notes: [{ ts: iso(8), result: 'partial' }], sessions: [report], now: NOW });
  assert.deepEqual([partial.activity.value, partial.column], ['idle', 'finished']);
});

test('sessionWaits: a live, awake, idle session waits when it asks or a run of it waits at a gate', T, () => {
  const idle = (o = {}) => ses({ live: true, status: 'idle', status_since: iso(5), last: iso(5), ...o });
  const ask = (kind) => ({ kind, questions: kind === 'report' ? [] : ['Sigo?'], options: [], summary: 'x' });
  const done = { value: 'done', closed: true }, partial = { value: 'partial', closed: true };
  assert.equal(sessionWaits(idle({ ask: ask('question') }), { now: NOW }), true);
  assert.equal(sessionWaits(idle({ ask: ask('decision') }), { now: NOW }), true);
  assert.equal(sessionWaits(idle({ ask: ask('report'), asking: ['Which one?'] }), { now: NOW }), true, 'a pending AskUserQuestion');
  assert.equal(sessionWaits(idle({ ask: ask('report') }), { now: NOW }), false);
  assert.equal(sessionWaits(idle({ ask: ask('report') }), { now: NOW, outcome: done }), false);
  assert.equal(sessionWaits(idle({ ask: ask('report') }), { now: NOW, outcome: partial }), false, 'plan 029: its own note says, not the task');
  assert.equal(sessionWaits(idle({ ask: null }), { now: NOW }), false);
  assert.equal(sessionWaits(idle({ ask: null, on_prompt: true }), { now: NOW }), true, 'stopped on a prompt in its tab (plan 023)');
  const gate = run({ id: 'r9', status: 'waiting-human', waiting: { gate: 'G2' } });
  assert.equal(sessionWaits({ ...idle({ ask: ask('report') }), runs: [{ run: 'r9', link: 'confirmed' }] }, { now: NOW, runs: [gate] }), true, 'its run waits at a gate');
  assert.equal(sessionWaits({ ...idle({ ask: ask('report') }), runs: [{ run: 'r9', link: 'probable' }] }, { now: NOW, runs: [gate] }), false, 'a guessed link is no gate of its own (plan 026)');
  assert.equal(sessionWaits(idle({ ask: ask('question'), status: 'busy' }), { now: NOW }), false, 'busy');
  assert.equal(sessionWaits(idle({ ask: ask('question'), status_since: iso(13 * 60) }), { now: NOW }), false, 'asleep');
  assert.equal(sessionWaits(ses({ ask: ask('question') }), { now: NOW }), false, 'ended');
});

test('alias: a branch or PR subject naming a ticket that is a subject joins it; anything else keeps its own key', T, () => {
  const tickets = new Set(['XYZ-5423', 'ABC-1']);
  assert.equal(aliasOf('WIP-fix-xyz-5423-side-panel', tickets), 'XYZ-5423');
  assert.equal(aliasOf('pr-webapp-5879', tickets), null);
  assert.equal(aliasOf('WIP-feature-x', tickets), null);
  assert.equal(aliasOf('XYZ-5423', tickets), null); // a ticket is never an alias
  assert.equal(aliasOf('plan-013', tickets), null);
  // review r1: a PR subject's repo name can spell a key (pr-shop-client-42 holds CLIENT-42); PRs are never aliases.
  assert.equal(aliasOf('pr-shop-client-42', new Set(['CLIENT-42'])), null);
  // Plan 028: a PR joins a task by a fact, never by its name. Its names as a subject: the repository's name and its key.
  const repos = [{ key: 'fe', name: 'shop-client' }, { key: 'bff', name: 'Graph_QL' }];
  assert.deepEqual(prSubjectNames({ repo: 'acme/shop-client', number: 42 }, repos), ['pr-shop-client-42', 'pr-fe-42']);
  assert.deepEqual(prSubjectNames({ repo: 'acme/graph_ql', number: 7 }, repos), ['pr-graph-ql-7', 'pr-bff-7']);
  assert.deepEqual(prSubjectNames({ repo: 'acme/other', number: 1 }, repos), ['pr-other-1'], 'an unregistered repository has its name only');
});

// --- milestones -------------------------------------------------------------------------------------------------------

test('vocabulary: milestones are ordered and each has a plain label', T, () => {
  const keys = MILESTONES.map((m) => m.key);
  assert.deepEqual(keys.slice(0, 11), ['started', 'understood', 'reproduced', 'diagnosed', 'planned', 'approved', 'implemented', 'verified', 'reviewed', 'shipped', 'closed']);
  assert.ok(MILESTONES.every((m) => m.label && m.done));
});

test('run milestones: gates map through the playbook, a waiting go-ahead is the plan, explicit fields win', T, () => {
  const r = run({ events: [
    { ts: iso(290), kind: 'gate', id: 'G1', result: 'pass', evidence: 'E-G1' },
    { ts: iso(250), kind: 'gate', id: 'G2', result: 'waiting', evidence: 'E-S15', sheet: 'go-ahead' },
    { ts: iso(200), kind: 'gate', id: 'G2', result: 'pass', evidence: 'E-G2' },
    { ts: iso(150), kind: 'side_effect', action: 'commit', target: 'abc', host_id: 'x' },
    { ts: iso(120), kind: 'review', round: 1, critical: 0, high: 0, medium: 1, low: 0, result: 'pass' },
    { ts: iso(100), kind: 'gate', id: 'G4', result: 'pass', evidence: 'E-G4' },
    { ts: iso(90), kind: 'step', step: 'S13', result: 'ok', milestone: 'diagnosed', summary: 'Null customer id from the profile API' },
    { ts: iso(80), kind: 'gate', id: 'G9', result: 'fail', evidence: 'x' },
  ] });
  const ms = runMilestones(r);
  assert.deepEqual(ms.map((m) => m.key), ['reproduced', 'planned', 'approved', 'implemented', 'reviewed', 'verified', 'diagnosed']);
  assert.ok(ms.every((m) => m.source === 'recorded' && m.run === r.id));
  assert.equal(ms.find((m) => m.key === 'diagnosed').text, 'Null customer id from the profile API');
});

test('run milestones: a closed run adds closed with its status', T, () => {
  const ms = runMilestones(run({ status: 'partial', updated: iso(5), events: [] }));
  assert.deepEqual(ms.map((m) => [m.key, m.ts]), [['closed', iso(5)]]);
  assert.match(ms[0].text, /partly/i);
});

test('run milestones: a ticket test marks its plan and its proven criteria (plan 019)', T, () => {
  const ms = runMilestones(run({ playbook: 'ticket-tester', events: [
    { ts: iso(200), kind: 'gate', id: 'G-PLAN', result: 'pass', evidence: 'E-G-PLAN' },
    { ts: iso(150), kind: 'gate', id: 'G-BUILD', result: 'pass', evidence: 'E-G-BUILD' },
    { ts: iso(100), kind: 'gate', id: 'G-AC', result: 'pass', evidence: 'E-G-AC' },
  ] }));
  assert.deepEqual(ms.map((m) => m.key), ['planned', 'verified']);
});

test('session milestones: start, red before the change, commits, green after, review, push and PR, inferred', T, () => {
  const s = ses({ id: 's1', started: iso(200), last: iso(20),
    checks: [check(180, 1), check(150, 1), check(100, 0), check(90, 0, 'lint')],
    commits: [commit(120, 'Fix locale in RA breakdown'), commit(110)], pushes: 1, prs: 1,
    skills: [{ name: 'review-pr', result: 'ok' }, { name: 'write-tests', result: 'error' }],
    tracker: { 'ABC-1': { title: 'x' } } });
  const ms = sessionMilestones(s, 'ABC-1', { bug: true });
  assert.deepEqual(ms.map((m) => m.key), ['started', 'reproduced', 'implemented', 'verified', 'reviewed', 'shipped']);
  assert.ok(ms.every((m) => m.source === 'inferred' && m.session === 's1'));
  assert.match(ms.find((m) => m.key === 'started').text, /tracker/i);
  assert.match(ms.find((m) => m.key === 'implemented').text, /2 commits.*Fix locale/);
  assert.equal(ms.find((m) => m.key === 'reviewed').text, 'Pull request reviewed');
  assert.match(ms.find((m) => m.key === 'shipped').text, /PR/);
  // Not a bug: a red check before the commit is test-first, not a reproduction; the commit line says it.
  const feat = sessionMilestones(s, 'ABC-1');
  assert.ok(!feat.some((m) => m.key === 'reproduced'));
  assert.match(feat.find((m) => m.key === 'implemented').text, /after a failing check/);
});

test('session milestones: no red before a commit is no reproduction; red after a green retest is a regression', T, () => {
  const ms = sessionMilestones(ses({ checks: [check(100, 0), check(60, 0), check(30, 1)], commits: [commit(90)] }), 'ABC-1');
  assert.ok(!ms.some((m) => m.key === 'reproduced'));
  assert.ok(!ms.some((m) => m.key === 'verified'));
  assert.equal(ms.at(-1).key, 'regressed');
  // review r1: red with no green retest after the change is no regression; nor is a red a later commit followed.
  const noRetest = sessionMilestones(ses({ checks: [check(100, 0), check(30, 1)], commits: [commit(90)] }), 'ABC-1');
  assert.ok(!noRetest.some((m) => m.key === 'regressed'));
  const testFirst = sessionMilestones(ses({ checks: [check(60, 1)], commits: [commit(90), commit(30)] }), 'ABC-1');
  assert.ok(!testFirst.some((m) => m.key === 'regressed'));
});

test('session milestones: a session that only mentioned the task yields nothing', T, () => {
  assert.deepEqual(sessionMilestones(ses({ relation: 'mentioned', commits: [commit(10)] }), 'ABC-1'), []);
});

test('task milestones: merged in time order, the stepper marks the reached stages and the furthest one', T, () => {
  const t = taskMilestones({
    runs: [run({ events: [{ ts: iso(250), kind: 'gate', id: 'G2', result: 'pass', evidence: 'E-G2' }] })],
    sessions: [ses({ id: 's1', started: iso(300), last: iso(200), commits: [commit(210)] })],
    outcome: { value: 'open', closed: false }, subject: 'ABC-1',
  });
  assert.deepEqual(t.events.map((m) => m.key), ['started', 'approved', 'implemented']);
  const reached = t.stepper.filter((x) => x.reached).map((x) => x.key);
  assert.deepEqual(reached, ['started', 'approved', 'implemented']);
  assert.equal(t.current, 'implemented');
  assert.equal(t.stepper.at(-1).key, 'closed');
  assert.equal(t.stepper.at(-1).reached, false);
});

const states = (t) => t.stepper.map((x) => `${x.key}:${x.state}`).join(' ');

test('task stepper: the whole path of a bug, the latest stage is current, stages reached before the work went back are earlier', T, () => {
  // A session implemented and pushed two days ago; a run then went back to reproduce, diagnose and plan, and waits at G2.
  const t = taskMilestones({
    runs: [run({ status: 'waiting-human', events: [
      { ts: iso(290), kind: 'gate', id: 'G1', result: 'pass' },
      { ts: iso(200), kind: 'step', id: 'S9', milestone: 'diagnosed', summary: 'Cause found' },
      { ts: iso(190), kind: 'gate', id: 'G2', result: 'waiting' },
    ] })],
    sessions: [ses({ id: 's1', started: iso(3000), ended: iso(2970), last: iso(2970), checks: [check(2990, 1)], commits: [commit(2980)], pushes: 1 })],
    outcome: { value: 'open', closed: false }, subject: 'ABC-1', bug: true,
  });
  assert.equal(t.current, 'planned');
  assert.equal(states(t), 'started:done reproduced:done diagnosed:done planned:current approved:todo implemented:earlier verified:todo '
    + 'reviewed:todo shipped:earlier closed:todo');
});

test('task stepper: a task that is no bug has no reproduce or diagnose stage; a stage before the current one never recorded is skipped', T, () => {
  const t = taskMilestones({ sessions: [ses({ id: 's1', started: iso(300), last: iso(200), commits: [commit(210)] })], outcome: null, subject: 'ABC-1' });
  assert.equal(states(t), 'started:done understood:skipped planned:skipped approved:skipped implemented:current verified:todo reviewed:todo '
    + 'shipped:todo closed:todo');
  // A stage off the usual path that was reached still shows (a feature reproduced as a bug).
  const odd = taskMilestones({ sessions: [ses({ id: 's2', started: iso(300), last: iso(200), checks: [check(250, 1)], commits: [commit(210)] })], outcome: null, subject: 'ABC-1', bug: true });
  assert.ok(odd.stepper.some((x) => x.key === 'reproduced' && x.state === 'done'));
  assert.ok(!odd.stepper.some((x) => x.key === 'understood'));
});

test('task stepper (review 1 #1): a stage timed only by its session end does not outrun the run or the close', T, () => {
  // The run pushed at G5 and closed; its host session ended after it, so its inferred `shipped` is timed later.
  const closedRun = run({ status: 'done', updated: iso(100), events: [{ ts: iso(110), kind: 'gate', id: 'G5', result: 'pass' }] });
  const host = ses({ id: 'h', started: iso(300), ended: iso(90), last: iso(90), pushes: 1 });
  const done = taskMilestones({ runs: [closedRun], sessions: [host], outcome: { value: 'done', closed: true, success: true, confidence: 'confirmed', from: 'run', since: iso(100) }, subject: 'ABC-1', bug: true });
  assert.equal(done.current, 'closed');
  assert.equal(done.stepper.find((x) => x.key === 'shipped').state, 'done');
  // A live session that pushed long ago keeps moving its `last`; its run is back at planning.
  const live = ses({ id: 'l', live: true, status: 'busy', started: iso(3000), last: iso(1), commits: [commit(2980)], pushes: 1 });
  const back = taskMilestones({ runs: [run({ events: [{ ts: iso(200), kind: 'step', milestone: 'diagnosed' }, { ts: iso(190), kind: 'gate', id: 'G2', result: 'waiting' }] })],
    sessions: [live], outcome: { value: 'open', closed: false }, subject: 'ABC-1', bug: true });
  assert.equal(back.current, 'planned');
  assert.equal(back.stepper.find((x) => x.key === 'shipped').state, 'earlier');
  // Review 2 #1: closed, then its host session asked a question (waiting): the close still stands.
  const waiting = { value: 'waiting', closed: false, previous: { value: 'done', closed: true, success: true, since: iso(100) } };
  const asked = taskMilestones({ runs: [closedRun], sessions: [{ ...host, live: true, status: 'idle', last: iso(5) }], outcome: waiting, subject: 'ABC-1', bug: true });
  assert.equal(asked.current, 'closed');
  // Review 2 #2: an old run left active does not mute the stages of later sessions; only the latest run counts.
  const stale = run({ id: 'a/ABC-1/r0', started: iso(5000), events: [{ ts: iso(4900), kind: 'gate', id: 'G1', result: 'pass' }] });
  const later = taskMilestones({ runs: [stale, closedRun], sessions: [host], outcome: { value: 'open', closed: false }, subject: 'ABC-1', bug: true });
  assert.equal(later.current, 'shipped');
});

test('task stepper (review 1 #2, #4): an untimed event is never current; the current stage shows when it was reached last', T, () => {
  const t = taskMilestones({ runs: [run({ events: [{ kind: 'step', milestone: 'diagnosed' }] })],
    sessions: [ses({ id: 's1', started: iso(300), last: iso(50), commits: [commit(200), commit(60)] })], outcome: null, subject: 'ABC-1', bug: true });
  assert.equal(t.current, 'implemented');
  const again = taskMilestones({ runs: [run({ events: [{ ts: iso(250), kind: 'step', milestone: 'implemented' }, { ts: iso(240), kind: 'step', milestone: 'diagnosed' }, { ts: iso(100), kind: 'step', milestone: 'implemented' }] })],
    sessions: [], outcome: null, subject: 'ABC-1', bug: true });
  assert.deepEqual([again.current, again.stepper.find((x) => x.key === 'implemented').ts], ['implemented', iso(100)]);
});

test('task stepper: a closed task is all done up to its close, the close current', T, () => {
  const s = ses({ started: iso(200), last: iso(40), commits: [commit(100)] });
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(35), result: 'ok' }], sessions: [s], now: NOW });
  const t = taskMilestones({ sessions: [s], outcome: o });
  assert.equal(t.current, 'closed');
  assert.equal(t.stepper.at(-1).state, 'current');
  assert.ok(t.stepper.slice(0, -1).every((x) => x.state === 'done' || x.state === 'skipped'));
});

// --- story --------------------------------------------------------------------------------------------------------------

test('note of a session: the note written while it ran or within 10 minutes of its end', T, () => {
  const notes = [{ ts: iso(500), result: 'ok' }, { ts: iso(55), result: 'partial', title: 'Locale fix', did: 'Fixed the date format' }];
  assert.equal(noteOf(ses({ started: iso(120), ended: iso(60) }), notes).result, 'partial');
  assert.equal(noteOf(ses({ started: iso(30), ended: iso(10) }), notes), null);
  // A note that names its session belongs to that session only, whatever the time.
  const named = [{ ts: iso(55), result: 'ok', session: 'other-session' }, { ts: iso(5000), result: 'partial', session: 'mine-1234' }];
  assert.equal(noteOf(ses({ id: 'mine-1234', started: iso(120), ended: iso(60) }), named).result, 'partial');
  assert.equal(noteOf(ses({ id: 'third', started: iso(120), ended: iso(60) }), named), null);
});

test('closing (plan 018): a live session is closed by its own latest note, ok, fail or abandoned, the owner silent since', T, () => {
  const s = (o = {}) => ({ ...ses({ id: 'mine-1234', started: iso(120) }), live: true, owner_last: iso(30), ...o });
  const note = (minAgo, result, o = {}) => ({ ts: iso(minAgo), result, session: 'mine-1234', title: 'Slice 2', ...o });
  assert.deepEqual(closingOf(s(), [note(10, 'ok')]), { result: 'ok', ts: iso(10), title: 'Slice 2' });
  assert.equal(closingOf(s(), [note(10, 'abandoned')]).result, 'abandoned');
  assert.equal(closingOf(s(), [note(10, 'fail')]).result, 'fail');
  assert.equal(closingOf(s(), [note(10, 'partial')]), null, 'a plan left partly done is not finished');
  assert.equal(closingOf(s(), [note(20, 'ok'), note(10, 'partial')]), null, 'the latest note counts');
  assert.equal(closingOf(s({ owner_last: iso(5) }), [note(10, 'ok')]), null, 'the owner wrote after the note: reopened');
  assert.equal(closingOf(s({ owner_last: null }), [note(10, 'ok')]).result, 'ok', 'no owner message known');
  assert.equal(closingOf(s(), [note(10, 'ok', { session: 'other-session' })]), null, 'another session\'s note');
  assert.equal(closingOf(s(), [{ ts: iso(10), result: 'ok' }]), null, 'a note without a session closes no live session');
  assert.equal(closingOf(s(), [note(10, 'ok', { session: 'mine-123' })]).result, 'ok', 'an 8-character prefix names it');
  assert.equal(closingOf(s({ live: false }), [note(10, 'ok')]), null, 'an ended session is ended, not closed');
});

test('plan 030: the facts say the last check and the overall count, without calling a mostly red session green', T, () => {
  const out = sessionStory(ses({ checks: [{ exit: 1 }, { exit: 1 }, { exit: 0 }] }), {});
  assert.match(out.body, /Last check green, 1 of 3 green overall/);
});

test('story: the note title and did win; else the first commit subject; else a phrase of its milestones; the title last', T, () => {
  const ms = (keys) => keys.map((key) => ({ key }));
  const a = sessionStory(ses({ title: 'Engineering OS slice' }), { note: { title: 'Locale fix', did: 'Fixed the date format' }, milestones: ms(['implemented']) });
  assert.deepEqual([a.headline, a.body, a.from], ['Locale fix', 'Fixed the date format', 'note']);
  const b = sessionStory(ses({ commits: [commit(90, 'Fix locale in RA breakdown')] }), { milestones: ms(['implemented']) });
  assert.deepEqual([b.headline, b.from], ['Fix locale in RA breakdown', 'commit']);
  const c = sessionStory(ses({ title: 'webapp pull request 5879' }), { milestones: ms(['started', 'reproduced', 'implemented', 'verified']) });
  assert.equal(c.headline, 'Reproduced, implemented and retested');
  assert.equal(c.from, 'milestones');
  const d = sessionStory(ses({ title: 'webapp pull request 5879' }), { milestones: ms(['started']) });
  assert.deepEqual([d.headline, d.from], ['webapp pull request 5879', 'title']);
  const e = sessionStory(ses({ title: null }), { milestones: [] });
  assert.deepEqual([e.headline, e.from], ['Investigation only (no edits)', 'facts']);
  const f = sessionStory({ ...ses({ title: null }), edits: 4 }, { milestones: [] });
  assert.equal(f.headline, '4 edits, nothing committed');
  const g = sessionStory(ses({ title: null, skills: [{ name: 'review-pr', result: 'ok' }, { name: 'review-pr', result: 'ok' }] }), { milestones: [] });
  assert.equal(g.headline, 'Ran review-pr');
});

// --- alerts -------------------------------------------------------------------------------------------------------------

test('alerts: quality ones leave the list, resource ones stay, a closed task or a later green check resolves the rest', T, () => {
  const alerts = [
    { id: 'ALR-FRICTION', severity: 'low', project: 'a', subject: 'ABC-1', session: 's1', since: iso(100) },
    { id: 'ALR-WORKTREE', severity: 'medium', project: 'a', subject: 'ABC-2', since: iso(5 * DAY) },
    { id: 'ALR-RED', severity: 'high', project: 'a', subject: 'ABC-1', session: 's1', since: iso(100) },
    { id: 'ALR-RED', severity: 'high', project: 'a', subject: 'ABC-3', session: 's3', since: iso(100) },
    { id: 'ALR-AGENT', severity: 'high', project: 'a', subject: 'ABC-2', session: 's2', since: iso(100) },
  ];
  const tasks = new Map([
    ['a/ABC-1', { sessions: [ses({ id: 's1', started: iso(200), last: iso(100) }), ses({ id: 's4', started: iso(80), last: iso(40), checks: [check(50, 0)] })], outcome: { closed: false } }],
    ['a/ABC-2', { sessions: [ses({ id: 's2' })], outcome: { closed: true, confidence: 'confirmed', since: iso(50) } }],
    ['a/ABC-3', { sessions: [ses({ id: 's3' })], outcome: { closed: false } }],
    // review r1: a probable outcome's time is only the last activity, never a closing event: it resolves nothing.
    ['a/ABC-4', { sessions: [ses({ id: 's5' })], outcome: { closed: true, confidence: 'probable', since: iso(20) } }],
  ]);
  alerts.push({ id: 'ALR-RED', severity: 'high', project: 'a', subject: 'ABC-4', session: 's5', since: iso(100) });
  const r = alertLifecycle(alerts, tasks);
  assert.deepEqual(r.alerts.map((a) => `${a.id} ${a.subject}`), ['ALR-WORKTREE ABC-2', 'ALR-RED ABC-3', 'ALR-RED ABC-4']);
  assert.deepEqual(r.quality.map((a) => a.id), ['ALR-FRICTION']);
  assert.deepEqual(r.resolved.map((a) => [a.id, a.subject, a.resolved_by]), [['ALR-RED', 'ABC-1', 'a later green check'], ['ALR-AGENT', 'ABC-2', 'the task closed']]);
});

// --- owner 2026-11-07: "Done is when it implemented everything and asks me nothing" ----------------------------------

test('waiting: an ok note followed by a live session that asks the owner is waiting for an answer, not done', T, () => {
  const asks = (kind, o = {}) => ses({ live: true, status: 'idle', status_since: iso(5), started: iso(200), last: iso(5), ask: { kind, questions: ['Posso seguir?'], options: [] }, ...o });
  const by = (s) => taskOutcome({ runs: [], notes: [{ ts: iso(8), result: 'ok' }], sessions: [s], now: NOW });
  for (const kind of ['question', 'decision']) {
    const o = by(asks(kind));
    assert.deepEqual([o.value, o.closed, o.success, o.previous?.value], ['waiting', false, false, 'done'], kind);
  }
  assert.equal(by(asks('report', { asking: ['Which one?'] })).value, 'waiting', 'a pending AskUserQuestion asks too');
  assert.equal(by(asks('report', { on_prompt: true })).value, 'waiting', 'stopped on a prompt in its tab after the note (plan 023)');
  assert.equal(by(asks('report')).value, 'done', 'a plain report after the note closes');
  assert.equal(by(asks('question', { status: 'busy' })).value, 'open', 'back at work after the note: in progress (owner, 2026-11-07)');
  assert.equal(by(asks('question', { status_since: iso(20), last: iso(20) })).value, 'done', 'asked before the note');
  const asleep = asks('question', { status_since: iso(20 * 60), last: iso(20 * 60) });
  assert.equal(taskOutcome({ runs: [], notes: [{ ts: iso(20 * 60 + 3), result: 'ok' }], sessions: [asleep], now: NOW }).value, 'waiting', 'asleep for hours, still waiting');
  const m = taskMilestones({ sessions: [asks('question')], outcome: by(asks('question')) });
  assert.equal(m.events.some((e) => e.key === 'closed'), false);
  assert.equal(taskState({ runs: [], notes: [{ ts: iso(8), result: 'ok' }], sessions: [asks('decision')], now: NOW }).column, 'waiting');
});

test('review 1 #8: a reopened task whose sessions all ended falls back to what they did', T, () => {
  const s = ses({ started: iso(400), last: iso(30), ended: iso(30), commits: [commit(300), commit(60)] });
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(301), result: 'partial' }], sessions: [s], now: NOW });
  assert.deepEqual([o.value, o.confidence, o.reopened, o.previous.value], ['delivered', 'probable', true, 'partial']);
  const live = taskOutcome({ runs: [], notes: [{ ts: iso(301), result: 'partial' }], sessions: [{ ...s, live: true, status: 'busy', ended: null }], now: NOW });
  assert.deepEqual([live.value, live.reopened], ['open', true]);
});

test('plan 028 D7: a session busy since before its closing note leaves the task closed: it writes that note while busy', T, () => {
  const s = ses({ live: true, status: 'busy', status_since: iso(70), started: iso(200), last: iso(1) });
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(60), result: 'ok' }], sessions: [s], now: NOW });
  assert.deepEqual([o.value, o.closed, o.reopened], ['done', true, undefined]);
});

test('a partial note followed by a session busy on the task reopens it (plan 018 read "closed" while slice 2 ran)', T, () => {
  const s = ses({ live: true, status: 'busy', status_since: iso(10), started: iso(200), last: iso(1), commits: [commit(100)] });
  const o = taskOutcome({ runs: [], notes: [{ ts: iso(60), result: 'partial' }], sessions: [s], now: NOW });
  assert.deepEqual([o.value, o.reopened], ['open', true]);
  const ok = taskOutcome({ runs: [], notes: [{ ts: iso(60), result: 'ok' }], sessions: [s], now: NOW });
  // Owner, 2026-11-07: a session back at work after its ok note is in progress, not done.
  assert.deepEqual([ok.value, ok.reopened, ok.previous.value], ['open', true, 'done']);
  // The turn that wrote the note started before it: still busy finishing that turn, the task stays done.
  const same = taskOutcome({ runs: [], notes: [{ ts: iso(60), result: 'ok' }], sessions: [{ ...s, status_since: iso(70) }], now: NOW });
  assert.equal(same.value, 'done');
  assert.equal(taskState({ runs: [], notes: [{ ts: iso(60), result: 'ok' }], sessions: [s], now: NOW }).column, 'running');
});

test('plan 017 review: a task waiting for an answer sits in the waiting column, even when its session is asleep', T, () => {
  const asleep = ses({ live: true, status: 'idle', status_since: iso(20 * 60), started: iso(21 * 60), last: iso(20 * 60), ask: { kind: 'question', questions: ['Sigo?'], options: [] } });
  const st = taskState({ runs: [], notes: [{ ts: iso(20 * 60 + 3), result: 'ok' }], sessions: [asleep], now: NOW });
  assert.deepEqual([st.outcome.value, st.column], ['waiting', 'waiting']);
});
