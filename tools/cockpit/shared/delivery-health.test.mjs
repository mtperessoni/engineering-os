// The pipeline's health (plan 037 slice 5): how long tickets stay at each station, which gates send work back, how old the
// work in progress is, and how many tickets reach Done each week. Pure, over row.delivery.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthOf } from './delivery-health.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-10T12:00:00Z');
const H = (h) => new Date(NOW - h * 3600000).toISOString();
const st = (key, passedAt = null) => ({ key, state: passedAt ? 'passed' : 'todo', passedAt });
const row = (type, at, since, stations, returns = []) => ({ project: 'a', subject: `${type}-${at}-${since}`, alias_of: null,
  delivery: { type, at, since: H(since), stations, returns, returned: returns.reduce((n, r) => n + r.count, 0), open: returns.filter((r) => r.open).length } });

test('time at a station: from the station passed before it to its own pass, median by type; a stay not finished counts nowhere', T, () => {
  const rows = [
    row('bug', 'done', 10, [st('understand', H(100)), st('plan'), st('build', H(90)), st('review', H(88)), st('test', H(80)), st('pr', H(20)), st('done', H(10))]),
    row('bug', 'done', 10, [st('understand', H(100)), st('plan'), st('build', H(70)), st('review', H(60)), st('test'), st('pr'), st('done')]),
    row('feature', 'review', 5, [st('understand', H(50)), st('plan', H(40)), st('build', H(30)), st('review'), st('test'), st('pr'), st('done')]),
  ];
  const h = healthOf(rows, NOW);
  const of = (type, key) => h.stations.find((s) => s.key === key)[type];
  assert.deepEqual(of('bug', 'build'), { median: 20, n: 2 }, '10 h and 30 h');
  assert.deepEqual(of('bug', 'review'), { median: 6, n: 2 }, '2 h and 10 h');
  assert.deepEqual(of('feature', 'plan'), { median: 10, n: 1 });
  assert.equal(of('feature', 'review'), null, 'still at Review: no finished stay');
  assert.equal(of('bug', 'understand'), null, 'nothing before it to start the clock');
});

test('returns by gate: how many times each gate sent work back, and how many are still open', T, () => {
  const rows = [
    row('bug', 'build', 2, [], [{ from: 'test', count: 2, open: true }, { from: 'review', count: 1, open: false }]),
    row('feature', 'pr', 2, [], [{ from: 'pr', count: 1, open: false }, { from: 'test', count: 1, open: false }]),
  ];
  assert.deepEqual(healthOf(rows, NOW).returns, [
    { from: 'review', count: 1, open: 0, tickets: 1 },
    { from: 'test', count: 3, open: 1, tickets: 2 },
    { from: 'pr', count: 1, open: 0, tickets: 1 },
  ]);
});

test('work in progress by age: each ticket not done, at its station, in an age band', T, () => {
  const rows = [row('bug', 'build', 2, []), row('bug', 'build', 30, []), row('feature', 'pr', 200, []), row('bug', 'done', 1, [])];
  const wip = healthOf(rows, NOW).wip;
  assert.deepEqual(wip.find((w) => w.key === 'build').bands, { day: 1, days3: 1, week: 0, older: 0 });
  assert.deepEqual(wip.find((w) => w.key === 'pr').bands, { day: 0, days3: 0, week: 0, older: 1 });
  assert.ok(!wip.some((w) => w.key === 'done'));
  assert.equal(wip.find((w) => w.key === 'build').oldest, 30);
});

test('done per week: the last eight weeks, newest last, by type', T, () => {
  const rows = [row('bug', 'done', 10, []), row('feature', 'done', 30, []), row('bug', 'done', 24 * 9, []), row('bug', 'done', 24 * 100, []), row('bug', 'build', 1, [])];
  const weeks = healthOf(rows, NOW).weeks;
  assert.equal(weeks.length, 8);
  assert.deepEqual(weeks.at(-1).values, { bug: 1, feature: 1, other: 0 });
  assert.deepEqual(weeks.at(-2).values, { bug: 1, feature: 0, other: 0 });
  assert.equal(weeks.reduce((n, w) => n + w.values.bug + w.values.feature + w.values.other, 0), 3, 'older than eight weeks counts nowhere');
});
