// Tests for tools/cockpit/shared/topics.mjs and the "recent only" filter of orchestrate (owner request, 2026-11-08).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isResolved, orchestrate } from './orchestrate.mjs';
import { recentSubject, topicActivity, topicKeyOfRow, topicsOf } from './topics.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-08T15:00:00Z');
const H = 3600000;
const iso = (hoursAgo) => new Date(NOW - hoursAgo * H).toISOString();

/** A light session as the page snapshot carries it; `h` is how many hours ago it was last active. */
function ses(id, subject, h, o = {}) {
  const live = o.live ?? false;
  return {
    id, name: null, title: null, live, status: o.status ?? (live ? 'idle' : 'ended'), status_since: iso(h),
    project: o.project ?? 'core', subject, started: iso(h + 1), ended: live ? null : iso(h), last: iso(h),
    asking: [], ask: o.ask ?? null, runs: [], relation: 'worked',
  };
}
const subjects = [
  { project: 'core', subject: 'plan-1', kind: 'plan', title: 'One', last: iso(1) },
  { project: 'core', subject: 'plan-2', kind: 'plan', title: 'Two', last: iso(30) },
  { project: 'core', subject: 'plan-3', kind: 'plan', title: 'Three', last: iso(100) },
  { project: 'core', subject: 'adhoc-core-2026-11-08', kind: 'adhoc', title: null, last: iso(3) },
];

// --- resolved marks --------------------------------------------------------------------------------------------------

test('resolved: a mark holds until the topic is active again after it', T, () => {
  const marks = new Map([['core/plan-1', NOW - 2 * H]]);
  assert.equal(isResolved(marks, 'core/plan-1', NOW - 3 * H), true, 'last activity before the mark');
  assert.equal(isResolved(marks, 'core/plan-1', NOW - 2 * H), true, 'the activity the owner saw when marking');
  assert.equal(isResolved(marks, 'core/plan-1', NOW - 1 * H), false, 'worked on again: it comes back');
  assert.equal(isResolved(marks, 'core/plan-2', NOW - 9 * H), false, 'never marked');
  assert.equal(isResolved(null, 'core/plan-1', 0), false);
});

// --- orchestrate, recent only ----------------------------------------------------------------------------------------

test('orchestrate recent: keeps open sessions active in the window and sessions ended in it; drops the rest', T, () => {
  const snap = { subjects, sessions: [
    ses('live-new', 'plan-1', 1, { live: true }),
    ses('live-old', 'plan-3', 30, { live: true }), // asleep for 30 h: out
    ses('ended-new', 'plan-2', 20), // ended 20 h ago: in, though before midnight
    ses('ended-old', 'plan-2', 30), // out
  ] };
  const o = orchestrate(snap, { now: NOW, recentHours: 24 });
  const ids = o.groups.flatMap((g) => [...g.rows, ...g.ended]).map((r) => r.id).sort();
  assert.deepEqual(ids, ['ended-new', 'live-new']);
  assert.equal(o.counts.live, 1, 'the counts are over what is shown');
  assert.equal(o.counts.dormant, 0);
  assert.equal(o.hidden.sessions, 1, 'the open session it hid');
  const all = orchestrate(snap, { now: NOW });
  assert.ok(all.groups.flatMap((g) => g.rows).some((r) => r.id === 'live-old'), 'without the filter every open session shows');
});

test('orchestrate recent: a topic the owner resolved is hidden until new activity', T, () => {
  const snap = { subjects, sessions: [ses('a', 'plan-1', 3, { live: true }), ses('b', 'plan-2', 2)] };
  const resolved = new Map([['core/plan-1', NOW - 1 * H]]);
  const o = orchestrate(snap, { now: NOW, recentHours: 24, resolved });
  assert.deepEqual(o.groups.map((g) => g.key), ['core/plan-2']);
  assert.equal(o.hidden.topics, 1);
  assert.equal(o.counts.live, 0, 'its open session left the counts too');
  const again = orchestrate({ ...snap, sessions: [ses('a', 'plan-1', 0.5, { live: true, status: 'busy' }), snap.sessions[1]] }, { now: NOW, recentHours: 24, resolved });
  assert.ok(again.groups.some((g) => g.key === 'core/plan-1'), 'a session at work on it again brings it back');
  assert.equal(orchestrate(snap, { now: NOW, resolved }).groups.length, 2, 'the full view ignores the marks');
});

// --- the Topics screen -----------------------------------------------------------------------------------------------

test('topics: active now, on standby, resolved; quiet small topics fall out', T, () => {
  const snap = { subjects, runs: [{ id: 'core/plan-2/r1', project: 'core', subject: 'plan-2' }], sessions: [
    ses('a1', 'plan-1', 0.5, { live: true, status: 'busy' }), // active now
    ses('b1', 'plan-2', 30), ses('b2', 'plan-2', 40), ses('b3', 'plan-2', 50), // 3 sessions, idle 30 h: standby
    ses('c1', 'plan-3', 100), // one session 4 days ago: neither
    ses('d1', 'adhoc-core-2026-11-08', 3, { live: true }), // idle 3 h, in the last 24 h: standby
    ses('e1', 'plan-9', 5, { project: 'x' }), // resolved after its last activity
  ] };
  const resolved = new Map([['x/plan-9', NOW - 4 * H]]);
  const t = topicsOf(snap, { now: NOW, resolved });
  assert.deepEqual(t.active.map((g) => g.key), ['core/plan-1']);
  assert.deepEqual(t.standby.map((g) => g.key), ['core/adhoc', 'core/plan-2'], 'latest activity first');
  assert.deepEqual(t.resolved.map((g) => g.key), ['x/plan-9']);
  assert.equal(t.older, 1, 'core/plan-3');
  const p2 = t.standby.find((g) => g.key === 'core/plan-2');
  assert.equal(p2.sessions, 3);
  assert.equal(p2.runs, 1);
  assert.equal(p2.many, true, 'at least standbyMinSessions');
  assert.equal(t.resolved[0].resolvedAt, NOW - 4 * H);
});

test('topics: an idle session that asks you something is active, however long ago it asked', T, () => {
  const snap = { subjects, runs: [], sessions: [ses('q', 'plan-2', 5, { live: true, ask: { kind: 'question', questions: ['?'], options: [] } })] };
  const t = topicsOf(snap, { now: NOW });
  assert.deepEqual(t.active.map((g) => g.key), ['core/plan-2']);
});

test('topics: the thresholds come from the snapshot limits when given', T, () => {
  const snap = { subjects, runs: [], limits: { activeHours: 6 }, sessions: [ses('a', 'plan-2', 5)] };
  assert.deepEqual(topicsOf(snap, { now: NOW }).active.map((g) => g.key), ['core/plan-2']);
});

// --- the work board, recent only -------------------------------------------------------------------------------------

test('recentSubject: a subject whose topic moved in the window and is not resolved since', T, () => {
  const o = { now: NOW, hours: 24, resolved: new Map([['core/plan-2', NOW - H]]) };
  assert.equal(recentSubject(subjects[0], o), true, 'its own last, when its sessions say nothing');
  assert.equal(recentSubject(subjects[2], o), false, '100 h ago');
  assert.equal(recentSubject({ ...subjects[1], last: iso(2) }, o), false, 'resolved after its last activity');
  assert.equal(topicKeyOfRow(subjects[3]), 'core/adhoc', 'every ad hoc subject is its project ad hoc topic');
  assert.equal(topicKeyOfRow(subjects[0]), 'core/plan-1');
});

test('recentSubject (review): the topic activity of its sessions wins over the row own last', T, () => {
  // The model sets a subject's `last` to the snapshot's now while a session is open on it, and a ticket worked on its
  // branch keeps an old `last` of its own: the sessions' own activity, folded by topic, is the truth.
  const snap = { subjects: [...subjects, { project: 'core', subject: 'WIP-plan-3-x', kind: 'branch', alias_of: 'plan-3', last: iso(1) }], runs: [], sessions: [
    ses('o', 'plan-2', 30, { live: true }), // open but quiet for 30 h
    ses('w', 'WIP-plan-3-x', 1), // the ticket's branch moved an hour ago
  ] };
  const activity = topicActivity(snap, { now: NOW });
  const o = { now: NOW, hours: 24, activity };
  assert.equal(recentSubject({ ...subjects[1], live: 1, last: iso(0) }, o), false, 'an open session quiet for 30 h is not recent');
  assert.equal(recentSubject(subjects[2], o), true, 'recent work on its branch keeps the ticket');
  assert.equal(recentSubject({ ...subjects[1], live: 0, last: iso(3) }, o), true, 'with no open session its own last (a run that moved) counts too');
  const adhoc = { project: 'core', subject: 'adhoc-core-2026-11-01', kind: 'adhoc', last: iso(100) };
  assert.equal(recentSubject(adhoc, { ...o, activity: new Map([['core/adhoc', NOW]]) }), false, 'an old closed ad hoc subject keeps its own time');
  const marked = { ...o, resolved: new Map([['core/plan-3', NOW - 0.5 * H]]) };
  assert.equal(recentSubject({ ...subjects[2], live: 1, last: iso(0) }, marked), false, 'a mark holds though the row says now');
});
