// Tests for tools/cockpit/shared/orchestrate.mjs (plan 016 slice 1). Pure functions over page-snapshot records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIGHTS, NEEDS, ANSWER, REVIEW, lightOf, seenKey, topicOf, orchestrate, newlyNeeding } from './orchestrate.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-07T15:00:00Z');
const at = (minAgo) => NOW - minAgo * 60000;
const iso = (minAgo) => new Date(at(minAgo)).toISOString();

/** A light session as the page snapshot carries it. */
function ses(o = {}) {
  const live = o.live ?? true;
  return {
    id: o.id ?? 's1', name: null, title: o.title ?? null, live,
    status: o.status ?? (live ? 'idle' : 'ended'), status_since: o.status_since ?? at(5),
    project: o.project ?? 'core', subject: 'subject' in o ? o.subject : 'plan-010',
    started: iso(60), ended: live ? null : (o.ended ?? iso(30)), last: o.last ?? (live ? iso(1) : iso(30)),
    asking: o.asking ?? [], ask: o.ask ?? null, runs: o.runs ?? [], relation: 'worked', on_prompt: o.on_prompt ?? false,
  };
}
const subjects = [
  { project: 'core', subject: 'plan-010', kind: 'plan', title: '010 Orchestrator cockpit' },
  { project: 'core', subject: 'plan-013', kind: 'plan', title: '013 Task progress' },
  { project: 'core', subject: 'adhoc-core-2026-11-07', kind: 'adhoc', title: null },
  { project: 'a', subject: 'ABC-1', kind: 'ticket', title: 'Fix login' },
  { project: 'a', subject: 'WIP-ABC-1-login', kind: 'branch', title: null },
];

// --- light ------------------------------------------------------------------------------------------------------------

test('plan 023: a prompt in its tab is the light "waiting", first of all; answer and review are counted apart', T, () => {
  assert.equal(LIGHTS[0], 'waiting', 'the most urgent light');
  assert.deepEqual([...ANSWER], ['waiting', 'question', 'decision']);
  assert.deepEqual([...REVIEW], ['problem', 'check', 'pending', 'report']);
  assert.ok([...ANSWER, ...REVIEW].every((l) => NEEDS.has(l)), 'a need of either kind is still announced');
  assert.equal(lightOf(ses({ on_prompt: true }), { now: NOW }), 'waiting');
  assert.equal(lightOf({ ...ses({ on_prompt: true }), closed: { result: 'ok', ts: iso(10), title: 'done' } }, { now: NOW }), 'waiting', 'a closing note does not hide a prompt');
  assert.equal(lightOf(ses({ on_prompt: true, status: 'busy' }), { now: NOW }), 'busy');
  assert.equal(lightOf(ses({ on_prompt: true, status_since: at(13 * 60) }), { now: NOW }), 'dormant');
  // Slice 3: one rule with the model: what the model says waits (sessionWaits: a run in a waiting status, a slice stopped
  // partly done) is to answer, never a review.
  assert.equal(lightOf({ ...ses(), waits: true }, { now: NOW }), 'decision');
  // Review 1 of slices 3-4: a session closed by its own note stays closed when the task waits through a sibling.
  assert.equal(lightOf({ ...ses(), waits: true, closed: { result: 'ok', ts: iso(10), title: 'slice 1' } }, { now: NOW }), 'closed');
  const snap = { subjects, runs: [], sessions: [
    ses({ id: 'p', on_prompt: true }), ses({ id: 'q', ask: { kind: 'question', questions: ['Which?'], options: [] } }),
    ses({ id: 'r' }), ses({ id: 'c', ask: { kind: 'report', questions: [], options: [], summary: 'Done' } }), ses({ id: 'b', status: 'busy' }),
  ] };
  const c = orchestrate(snap, { now: NOW }).counts;
  assert.deepEqual([c.answer, c.review, c.busy, c.needs], [2, 2, 1, 4]);
});

test('light: what an open session needs, from its ask, its question or its waiting run', T, () => {
  const o = { now: NOW, runs: [{ id: 'core/plan-010/r1', waiting: { gate: 'G1' } }] };
  assert.equal(lightOf(ses({ status: 'busy' }), o), 'busy');
  assert.equal(lightOf(ses({ ask: { kind: 'question', questions: ['Which?'], options: [] } }), o), 'question');
  assert.equal(lightOf(ses({ asking: ['Which?'] }), o), 'question');
  assert.equal(lightOf(ses({ ask: { kind: 'decision', questions: [], options: ['1. a'] } }), o), 'decision');
  assert.equal(lightOf(ses({ runs: [{ run: 'core/plan-010/r1', link: 'confirmed' }] }), o), 'decision');
  assert.equal(lightOf(ses({ ask: { kind: 'report', questions: [], options: [], summary: 'Done' } }), o), 'report');
  assert.equal(lightOf(ses(), o), 'report', 'an idle session without an ask finished its turn');
  assert.equal(lightOf(ses({ live: false }), o), 'ended');
});

test('light: an idle session older than dormantHours is dormant, whatever it asked', T, () => {
  const s = ses({ status_since: at(13 * 60), ask: { kind: 'question', questions: ['?'], options: [] } });
  assert.equal(lightOf(s, { now: NOW }), 'dormant');
  assert.equal(lightOf(s, { now: NOW, dormantHours: 24 }), 'question');
});

test('light: a seen mark holds only while the state is unchanged', T, () => {
  const s = ses({ ask: { kind: 'decision', questions: [], options: [] } });
  assert.equal(lightOf(s, { now: NOW, seen: new Set([seenKey(s)]) }), 'seen');
  assert.equal(lightOf({ ...s, status_since: at(1) }, { now: NOW, seen: new Set([seenKey(s)]) }), 'decision');
  assert.equal(lightOf(ses({ status: 'busy' }), { now: NOW, seen: new Set([seenKey(ses({ status: 'busy' }))]) }), 'busy', 'only a need can be seen');
});

test('light: the order of urgency, needs first', T, () => {
  assert.deepEqual(LIGHTS, ['waiting', 'question', 'decision', 'problem', 'check', 'pending', 'report', 'busy', 'process', 'seen', 'dormant', 'closed', 'ended']);
  assert.deepEqual([...NEEDS], ['waiting', 'question', 'decision', 'problem', 'check', 'pending', 'report']);
});

test('light (plan 018): a live session its closing note closed is closed, unless it works or a pending ask or gate waits', T, () => {
  const closed = { result: 'ok', ts: iso(6) };
  const o = { now: NOW, runs: [{ id: 'core/plan-010/r1', waiting: { gate: 'G1' } }] };
  assert.equal(lightOf({ ...ses(), closed }, o), 'closed', 'a finished turn after its closing note');
  assert.equal(lightOf({ ...ses({ ask: { kind: 'decision', questions: [], options: ['1. a'] } }), closed }, o), 'decision', 'it asks for a decision after its note: waiting is not done');
  assert.equal(lightOf({ ...ses({ ask: { kind: 'question', questions: ['Push?'], options: [] } }), closed }, o), 'question', 'a question in its last text');
  assert.equal(lightOf({ ...ses({ ask: { kind: 'report', questions: [], options: [], summary: 'Done' } }), closed }, o), 'closed', 'a plain report after the note closes');
  assert.equal(lightOf({ ...ses(), prs: 1, closed }, o), 'closed');
  assert.equal(lightOf({ ...ses({ status_since: at(13 * 60) }), closed }, o), 'closed', 'closed says more than asleep');
  assert.equal(lightOf({ ...ses({ status: 'busy' }), closed }, o), 'busy');
  assert.equal(lightOf({ ...ses({ asking: ['Which?'] }), closed }, o), 'question', 'a pending AskUserQuestion wins');
  assert.equal(lightOf({ ...ses({ runs: [{ run: 'core/plan-010/r1', link: 'confirmed' }] }), closed }, o), 'decision', 'a run at a gate wins');
  assert.equal(lightOf({ ...ses({ live: false }), closed }, o), 'ended');
});

test('orchestrate (plan 018): closed rows fold with the ended ones and are not needs; a topic with only closed rows has no open row', T, () => {
  const closed = { result: 'ok', ts: iso(6) };
  const o = orchestrate({ sessions: [
    { ...ses({ id: 'a1' }), closed },
    ses({ id: 'a2', subject: 'plan-013' }),
  ], subjects }, { now: NOW });
  const g10 = o.groups.find((g) => g.subject === 'plan-010');
  assert.deepEqual(g10.rows, []);
  assert.deepEqual(g10.ended.map((r) => [r.id, r.light]), [['a1', 'closed']]);
  assert.equal(g10.light, 'closed');
  assert.equal(o.counts.closed, 1);
  assert.equal(o.counts.needs, 1, 'only plan-013 needs the owner');
  assert.equal(o.counts.live, 2);
  assert.deepEqual(o.groups.map((g) => g.subject), ['plan-013', 'plan-010'], 'the closed topic sorts last');
});

test('light: a finished turn is a result to check when the session opened a PR or its task PR is green or approved', T, () => {
  const pr = (o) => ({ number: 7, state: 'open', ci: 'none', review: 'none', ...o });
  assert.equal(lightOf({ ...ses(), prs: 1 }, { now: NOW }), 'check', 'it opened a PR');
  assert.equal(lightOf(ses(), { now: NOW, prs: [pr({ ci: 'green' })] }), 'check', 'the task PR is green');
  assert.equal(lightOf(ses(), { now: NOW, prs: [pr({ review: 'approved' })] }), 'check', 'the task PR is approved');
  assert.equal(lightOf(ses(), { now: NOW, prs: [pr({ ci: 'pending' })] }), 'report', 'CI still running: nothing to check yet');
  assert.equal(lightOf(ses(), { now: NOW, prs: [pr({ state: 'merged', ci: 'green' })] }), 'report', 'a merged PR is not a result to check');
  assert.equal(lightOf({ ...ses({ ask: { kind: 'question', questions: ['?'], options: [] } }), prs: 1 }, { now: NOW }), 'question', 'a question still wins');
  const s = { ...ses(), prs: 1 };
  assert.equal(lightOf(s, { now: NOW, seen: new Set([seenKey(s)]) }), 'seen');
});

test('orchestrate: alias, stage and PRs come from the subject rows unless the caller overrides them', T, () => {
  const rows = [
    { project: 'a', subject: 'ABC-1', kind: 'ticket', title: 'Fix login', stage: { stage: 'pr' },
      remote: { prs: [{ state: 'open', ci: 'green', review: 'none' }] } },
    { project: 'a', subject: 'WIP-ABC-1-login', kind: 'branch', title: null, alias_of: 'ABC-1' },
  ];
  const o = orchestrate({ sessions: [ses({ project: 'a', subject: 'WIP-ABC-1-login' })], subjects: rows }, { now: NOW });
  assert.deepEqual(o.groups.map((g) => [g.key, g.stage?.stage, g.rows[0].light]), [['a/ABC-1', 'pr', 'check']]);
});

// --- topic ------------------------------------------------------------------------------------------------------------

test('topic: the subject with its title and kind; every ad hoc subject of a project is one group', T, () => {
  const rows = new Map(subjects.map((r) => [`${r.project}/${r.subject}`, r]));
  assert.deepEqual(topicOf(ses(), { rows }), { key: 'core/plan-010', project: 'core', subject: 'plan-010', kind: 'plan', title: '010 Orchestrator cockpit' });
  assert.deepEqual(topicOf(ses({ subject: 'adhoc-core-2026-11-07' }), { rows }),
    { key: 'core/adhoc', project: 'core', subject: null, kind: 'adhoc', title: null });
  assert.equal(topicOf(ses({ subject: null }), { rows }).key, 'core/adhoc', 'no subject is ad hoc');
  assert.equal(topicOf(ses({ subject: 'adhoc-x' }), { rows }).key, 'core/adhoc', 'an unknown ad hoc key by its name');
  assert.equal(topicOf(ses({ subject: 'plan-099' }), { rows }).title, null, 'an unknown subject keeps its key and no title');
});

test('topic: a branch or PR subject joins its ticket when the alias says so', T, () => {
  const rows = new Map(subjects.map((r) => [`${r.project}/${r.subject}`, r]));
  const aliasOf = (project, subject) => (subject === 'WIP-ABC-1-login' ? 'ABC-1' : null);
  const t = topicOf(ses({ project: 'a', subject: 'WIP-ABC-1-login' }), { rows, aliasOf });
  assert.deepEqual(t, { key: 'a/ABC-1', project: 'a', subject: 'ABC-1', kind: 'ticket', title: 'Fix login' });
});

// --- orchestrate ------------------------------------------------------------------------------------------------------

test('orchestrate: groups by topic, the group needing you longest first, its rows in urgency order', T, () => {
  const sessions = [
    ses({ id: 'busy13', subject: 'plan-013', status: 'busy', status_since: at(3) }),
    ses({ id: 'q10', subject: 'plan-010', ask: { kind: 'question', questions: ['?'], options: [] }, status_since: at(10) }),
    ses({ id: 'd10', subject: 'plan-010', ask: { kind: 'decision', questions: [], options: [] }, status_since: at(40) }),
    ses({ id: 'r-ad', subject: 'adhoc-core-2026-11-07', status_since: at(55), title: 'Rules of the tracker' }),
    ses({ id: 'end10', subject: 'plan-010', live: false, last: iso(90) }),
    ses({ id: 'old', subject: 'plan-013', live: false, ended: '2026-11-06T10:00:00Z', last: '2026-11-06T10:00:00Z' }),
  ];
  const o = orchestrate({ sessions, subjects, runs: [] }, { now: NOW, since: Date.parse('2026-11-07T00:00:00Z') });
  assert.deepEqual(o.groups.map((g) => g.key), ['core/plan-010', 'core/adhoc', 'core/plan-013']);
  const g = o.groups[0];
  assert.deepEqual(g.rows.map((r) => r.id), ['q10', 'd10'], 'question before decision, then the oldest wait');
  assert.deepEqual(g.ended.map((r) => r.id), ['end10'], "today's ended sessions sit apart");
  assert.equal(g.light, 'question');
  assert.equal(g.since, at(40), 'the longest wait in the group');
  assert.equal(o.groups[2].ended.length, 0, 'a session that ended before `since` is left out');
  assert.deepEqual(o.counts, { waiting: 0, question: 1, decision: 1, problem: 0, check: 0, pending: 0, report: 1, busy: 1, process: 0, seen: 0, dormant: 0, closed: 0, ended: 1, needs: 3, answer: 2, review: 1, live: 4 });
});

test('orchestrate: groups go by urgency; a group of only ended sessions comes last', T, () => {
  const sessions = [
    ses({ id: 'q', subject: 'plan-010', ask: { kind: 'question', questions: ['?'], options: [] } }),
    ses({ id: 'b', subject: 'plan-013', status: 'busy' }),
    ses({ id: 'e', project: 'a', subject: 'ABC-1', live: false, last: iso(5) }),
  ];
  const o = orchestrate({ sessions, subjects, runs: [] }, { now: NOW, since: at(600) });
  assert.deepEqual(o.groups.map((g) => g.key), ['core/plan-010', 'core/plan-013', 'a/ABC-1']);
  assert.equal(o.groups[2].light, 'ended');
});

test('orchestrate: a seen session leaves the count of needs and sorts after the busy ones', T, () => {
  const d = ses({ id: 'd', subject: 'plan-010', ask: { kind: 'decision', questions: [], options: [] } });
  const sessions = [d, ses({ id: 'b', subject: 'plan-013', status: 'busy' })];
  const o = orchestrate({ sessions, subjects, runs: [] }, { now: NOW, seen: new Set([seenKey(d)]) });
  assert.equal(o.counts.needs, 0);
  assert.equal(o.counts.seen, 1);
  assert.deepEqual(o.groups.map((g) => g.key), ['core/plan-013', 'core/plan-010']);
});

test('orchestrate: the stage of each group comes from the caller, read once per group', T, () => {
  const calls = [];
  const stageOf = (project, subject) => { calls.push(subject); return subject === 'plan-010' ? { current: 'implemented' } : null; };
  const sessions = [ses({ id: 'a', subject: 'plan-010' }), ses({ id: 'b', subject: 'plan-010', status: 'busy' }), ses({ id: 'c', subject: 'adhoc-x' })];
  const o = orchestrate({ sessions, subjects, runs: [] }, { now: NOW, stageOf });
  assert.deepEqual(o.groups.find((g) => g.key === 'core/plan-010').stage, { current: 'implemented' });
  assert.equal(o.groups.find((g) => g.key === 'core/adhoc').stage, null, 'ad hoc work has no stage');
  assert.deepEqual(calls, ['plan-010']);
});

test('orchestrate: an empty snapshot gives no groups and zero counts', T, () => {
  const o = orchestrate({}, { now: NOW });
  assert.deepEqual(o.groups, []);
  assert.equal(o.counts.needs, 0);
});

// --- transitions ------------------------------------------------------------------------------------------------------

test('newlyNeeding: the sessions that started needing you since the previous snapshot', T, () => {
  const before = orchestrate({ sessions: [ses({ id: 'a', status: 'busy' }), ses({ id: 'b', status_since: at(20) })], subjects }, { now: NOW });
  const later = [ses({ id: 'a', status_since: at(0) }), ses({ id: 'b', status_since: at(20) }), ses({ id: 'c', status: 'busy' })];
  const after = orchestrate({ sessions: later, subjects }, { now: NOW });
  assert.deepEqual(newlyNeeding(before, after).map((r) => r.id), ['a'], 'b was already waiting; c is busy');
  assert.deepEqual(newlyNeeding(null, after), [], 'the first snapshot announces nothing');
});

test('words: every light has its class, icon, label and meaning in vocab.mjs', T, async () => {
  const { LIGHT_WORDS } = await import('./vocab.mjs');
  for (const l of LIGHTS) assert.equal(LIGHT_WORDS[l]?.length, 4, l);
});

test('review: a PR the session opened stops being a result to check once the task PRs are all merged or closed', T, () => {
  const s = { ...ses(), prs: 1 };
  assert.equal(lightOf(s, { now: NOW, prs: [{ state: 'merged', ci: 'green', review: 'approved' }] }), 'report');
  assert.equal(lightOf(s, { now: NOW, prs: [{ state: 'closed', ci: 'none', review: 'none' }] }), 'report');
  assert.equal(lightOf(s, { now: NOW, prs: [] }), 'check', 'no code host facts: its own PR count speaks');
});

test('review: newlyNeeding ignores a light that moves between needs while the session state is unchanged', T, () => {
  const s = ses({ id: 'a', status_since: at(60) });
  const rows = (prs) => [{ project: 'core', subject: 'plan-010', kind: 'plan', title: 'x', remote: { prs } }];
  const green = orchestrate({ sessions: [s], subjects: rows([{ state: 'open', ci: 'green', review: 'none' }]) }, { now: NOW });
  const pending = orchestrate({ sessions: [s], subjects: rows([{ state: 'open', ci: 'pending', review: 'none' }]) }, { now: NOW });
  assert.equal(green.groups[0].rows[0].light, 'check');
  assert.equal(pending.groups[0].rows[0].light, 'report');
  assert.deepEqual(newlyNeeding(green, pending), []);
});

test('light (plan 026): only a confirmed link makes a run\'s gate this session\'s decision; a probable one is a guess', T, () => {
  const o = { now: NOW, runs: [{ id: 'core/plan-010/r1', waiting: { gate: 'G1' } }] };
  assert.equal(lightOf(ses({ runs: [{ run: 'core/plan-010/r1', link: 'confirmed' }] }), o), 'decision');
  assert.notEqual(lightOf(ses({ runs: [{ run: 'core/plan-010/r1', link: 'probable' }] }), o), 'decision');
  const closed = { ts: iso(5), result: 'ok' };
  assert.equal(lightOf({ ...ses({ runs: [{ run: 'core/plan-010/r1', link: 'probable' }] }), closed }, o), 'closed', 'a guessed gate does not reopen what its note closed');
});
