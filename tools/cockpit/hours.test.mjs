// New tokens hour by hour, from each message's own time, so a session across midnight splits. Offline, over hand-made scans.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoursOf } from './hours.mjs';

const T = { timeout: 5000 };
const NOW = new Date(2026, 10, 8, 15, 30).getTime();
const at = (day, h, m = 0) => new Date(2026, 10, day, h, m).toISOString();
const msg = (ts, n = 10) => ({ ts, in: 0, out: n, cr: 100, cw: 5, ctx: 105, after: [] });
const scan = (messages, agents = []) => ({ main: { messages }, agents: agents.map((m) => ({ scan: { messages: m } })) });
const ses = (id, project, o = {}) => ({ id, project, started: at(8, 8), last: at(8, 15), eval: false, ...o });
const model = (sessions, scans) => hoursOf({ sessions }, { scanOf: (id) => scans[id] ?? null, now: NOW });

test('each message counts in its own hour and project, subagents included; every hour is there', T, () => {
  const d = model([ses('a', 'fe'), ses('b', 'bff')], { a: scan([msg(at(8, 9, 5)), msg(at(8, 9, 50))], [[msg(at(8, 10))]]), b: scan([msg(at(8, 9, 30))]) });
  assert.equal(d.today.hours.length, 24);
  assert.deepEqual(d.today.hours[9].by_project, { fe: 30, bff: 15 });
  assert.deepEqual(d.today.hours[10].by_project, { fe: 15 });
  assert.deepEqual(d.today.hours[11].by_project, {});
  assert.equal(d.today.new, 60);
  assert.equal(d.today.reread, 400);
  assert.deepEqual(d.projects, ['bff', 'fe'], 'by name, so a colour never changes');
});

test('a session across midnight splits, and what is older than yesterday is left out', T, () => {
  const d = model([ses('a', 'fe', { started: at(5, 23) })], { a: scan([msg(at(5, 23, 50)), msg(at(7, 23, 50)), msg(at(8, 0, 10))]) });
  assert.equal(d.yesterday.hours[23].by_project.fe, 15);
  assert.equal(d.today.hours[0].by_project.fe, 15);
  assert.equal(d.today.new + d.yesterday.new, 30, 'not the one three days back');
});

test('yesterday by this hour compares like with like, and the peak names the hour', T, () => {
  const d = model([ses('a', 'fe')], { a: scan([msg(at(7, 14), 95), msg(at(7, 15, 40), 95), msg(at(7, 20), 95), msg(at(8, 10), 195), msg(at(8, 11))]) });
  assert.equal(d.yesterday.new, 300);
  assert.equal(d.yesterday_so_far, 100, 'until 15:30: the one at 15:40 and at 20:00 had not happened yet');
  assert.equal(d.today.peak_hour, 10);
});

test('a session quiet since before yesterday is not read, an eval is out, and a missing transcript is said', T, () => {
  let asked = [];
  const d = hoursOf({ sessions: [ses('old', 'fe', { last: at(3, 10) }), ses('ev', 'fe', { eval: true }), ses('gone', 'fe'), { id: 'bad', project: 'fe', started: 'nope', last: null }] }, { scanOf: (id) => { asked.push(id); return null; }, now: NOW });
  assert.deepEqual(asked, ['gone']);
  assert.deepEqual(d.coverage, { sessions: 1, read: 0, missing: 1 });
  assert.equal(d.today.peak_hour, null, 'no peak in an empty day');
  assert.equal(d.yesterday_so_far, 0);
});

test('a message with no date is skipped, never a throw', T, () => {
  const d = model([ses('a', 'fe')], { a: scan([msg('nope'), msg(null), msg(at(8, 9))]) });
  assert.equal(d.today.new, 15);
});
