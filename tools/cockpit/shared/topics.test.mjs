// Tests for tools/cockpit/shared/topics.mjs and the "recent only" filter of orchestrate (owner request, 2026-11-08).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isResolved, orchestrate } from './orchestrate.mjs';
import { topicKeyOfRow } from './topics.mjs';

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

test('topicKeyOfRow: a subject is its own topic; every ad hoc subject is its project\'s ad hoc topic', T, () => {
  assert.equal(topicKeyOfRow({ project: 'core', subject: 'plan-1', kind: 'plan' }), 'core/plan-1');
  assert.equal(topicKeyOfRow({ project: 'core', subject: 'adhoc-core-2026-11-08', kind: 'adhoc' }), 'core/adhoc');
});
