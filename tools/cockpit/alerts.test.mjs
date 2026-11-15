// Tests for tools/cockpit/alerts.mjs: ALR-CONTEXT. Pure: plain session records, no files, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertsOf } from './alerts.mjs';
import { contextLimit } from './limits.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-07T22:00:00Z');
const ses = (o) => ({ id: 'aaaaaaaa-0000-0000-0000-000000000001', project: 'a', subject: 'ABC-1', live: true, status: 'busy',
  last: '2026-11-07T21:59:00Z', flags: [], agents: [], edits: 0, peak_context: 0, context_window: 1_000_000, ...o });
const ctx = (o) => alertsOf({ runs: [], sessions: [ses(o)], now: NOW, pathExists: () => false }).filter((a) => a.id === 'ALR-CONTEXT');

test('ALR-CONTEXT: a 1M window alerts at 200k, because every turn re-reads the whole context', T, () => {
  assert.equal(contextLimit(1_000_000), 200_000);
  const [a] = ctx({ peak_context: 250_000 });
  assert.ok(a, '250k on a 1M window is over the hand-off point');
  assert.match(a.title, /250k/);
  assert.match(a.title, /hand off/i);
  assert.deepEqual(ctx({ peak_context: 150_000 }), []);
});

test('ALR-CONTEXT: a 200k window keeps its 80 % point, and an ended session never alerts', T, () => {
  assert.equal(contextLimit(200_000), 160_000);
  assert.equal(ctx({ peak_context: 170_000, context_window: 200_000 }).length, 1);
  assert.deepEqual(ctx({ peak_context: 900_000, live: false }), []);
});

const run = (o) => ({ id: 'a/ABC-1/bug-resolution-r1', project: 'a', subject: 'ABC-1', status: 'active', updated: '2026-11-07T20:00:00Z', running: [], problems: [], repos: [], ...o });
const stale = (session, o) => alertsOf({ runs: [run(o)], sessions: session ? [ses(session)] : [], now: NOW, pathExists: () => false }).filter((a) => a.id === 'ALR-STALE');
const SINCE_2H = '2026-11-07T20:00:00Z';

test('ALR-STALE: an open tab that finished its turn hours ago does not hide an abandoned run', T, () => {
  assert.equal(stale({ status: 'idle', status_since: SINCE_2H, waits: false }).length, 1);
});

test('ALR-STALE: a working session, a session just idle, or one waiting for the owner still holds the run', T, () => {
  assert.deepEqual(stale({ status: 'busy', status_since: SINCE_2H }), []);
  assert.deepEqual(stale({ status: 'idle', status_since: '2026-11-07T21:50:00Z', waits: false }), []);
  assert.deepEqual(stale({ status: 'idle', status_since: SINCE_2H, waits: true }), []);
  assert.deepEqual(stale({ status: 'idle', status_since: SINCE_2H }), [], 'a record without `waits`: idle waits');
  assert.deepEqual(stale({ status: 'idle', status_since: SINCE_2H, waits: false, background: [{ desc: 'suite' }] }), [], 'a job still running is work');
});

test('ALR-STALE: with no session at all it still raises', T, () => {
  assert.equal(stale(null).length, 1);
});

// Plan 044 D4: a failed scheduled job is an alert while its newest run is recent; it links to Crons through its job.
const cron = (last) => alertsOf({ runs: [], sessions: [], crons: [{ project: 'a', job: 'pr-review', last }], now: NOW, pathExists: () => false }).filter((a) => a.id === 'ALR-CRON');
test('ALR-CRON: a scheduled job whose newest run failed in the look-back is a high alert with its reason', T, () => {
  const [a] = cron({ outcome: 'error', ended: '2026-11-07T21:00:00Z', reason: 'Bitbucket 403 on /2.0/repositories/w/r/commit/c5aae99' });
  assert.ok(a);
  assert.equal(a.severity, 'high');
  assert.equal(a.job, 'pr-review');
  assert.equal(a.project, 'a');
  assert.match(a.title, /pr-review.*Bitbucket 403/);
  assert.equal(cron({ outcome: 'failed', started: '2026-11-07T21:00:00Z' }).length, 1, 'a review that failed counts too');
  assert.deepEqual(cron({ outcome: 'ran', ended: '2026-11-07T21:00:00Z' }), [], 'a run that worked');
  assert.deepEqual(cron({ outcome: 'error', ended: '2026-11-05T21:00:00Z' }), [], 'older than the look-back');
});

test('review 1 of plan 044: a run that posted outside draft mode (breach) is a failure; a record with a bad date raises nothing and breaks nothing', T, () => {
  assert.equal(cron({ outcome: 'breach', ended: '2026-11-07T21:00:00Z' }).length, 1, 'the runner exits 1 on a breach');
  assert.deepEqual(cron({ outcome: 'error', ended: 'yesterday' }), [], 'a date that is no date: no alert, and no RangeError for the whole snapshot');
});

// Plan 052 slice 6: the 5-hour usage limit stops every project at once; a warning at 80 % of the last window that hit it.
const quota = (q) => alertsOf({ runs: [], sessions: [], quota: { window_h: 5, burn: 0, by_project: {}, hit_at: '2026-11-06T12:00:00Z', hit_burn: 1000, share: null, from: '2026-11-07T19:00:00Z', ...q }, now: NOW, pathExists: () => false }).filter((a) => a.id === 'ALR-QUOTA');
test('ALR-QUOTA: a medium warning once the 5-hour burn reaches 80 % of the window that last hit the limit', T, () => {
  const [a] = quota({ burn: 800, share: 0.8, by_project: { a: 600, b: 200 } });
  assert.ok(a);
  assert.equal(a.severity, 'medium', 'a warning, never blocking');
  assert.equal(a.project, 'a', 'filed under the project that burns the most');
  assert.equal(a.subject, null);
  assert.match(a.title, /80 %/);
  assert.match(a.title, /5-hour/);
  assert.equal(a.since, '2026-11-07T19:00:00Z', 'since the first session of the window, stable across rebuilds');
  assert.deepEqual(quota({ burn: 790, share: 0.79, by_project: { a: 790 } }), []);
  assert.deepEqual(quota({ burn: 900, share: null, hit_burn: null, hit_at: null, by_project: { a: 900 } }), [], 'no window ever hit the limit');
  assert.deepEqual(alertsOf({ runs: [], sessions: [], now: NOW, pathExists: () => false }).filter((x) => x.id === 'ALR-QUOTA'), [], 'no quota given');
});
