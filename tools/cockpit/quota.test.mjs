// Tests for tools/cockpit/quota.mjs: the rolling 5-hour burn and the window that last hit the limit (plan 052 slice 6). Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quotaOf } from './quota.mjs';
import { sessionRecord } from './records.mjs';

const T = { timeout: 5000 };
const H = 3600000;
const NOW = Date.parse('2026-11-13T16:00:00Z');
const at = (h) => new Date(NOW - h * H).toISOString();
const ses = (project, startedH, tokens, o = {}) => ({ project, started: at(startedH), last: at(Math.max(0, startedH - 0.5)), tokens_total: tokens, quota_hit: 0, ...o });

test('quotaOf: a long session counts by the share of its span inside the window, so the yardstick is not starved', T, () => {
  const q = quotaOf([{ project: 'a', started: at(7), last: at(1), tokens_total: 600, quota_hit: 0 }], NOW);
  assert.equal(q.burn, 400, '4 of its 6 hours fall in the last 5 hours');
  assert.equal(q.from, at(7), 'the earliest start counted, a fixed time, so the alert\'s since holds across rebuilds');
});

test('quotaOf: the hit is the moment of the usage-limit error, not the last activity of a session continued after the reset', T, () => {
  const hitter = { project: 'a', started: at(9), last: at(0.2), tokens_total: 900, quota_hit: 1, quota_hit_at: at(6) };
  const q = quotaOf([hitter, ses('b', 1, 100)], NOW);
  assert.equal(q.hit_at, at(6));
  assert.ok(q.hit_burn > 0, 'the window that hit holds the hitter\'s burn before the hit');
});

test('quotaOf: the burn of the last 5 hours per project', T, () => {
  const q = quotaOf([ses('a', 1, 300), ses('b', 4.9, 200), ses('a', 2, 100), ses('a', 6, 9999)], NOW);
  assert.equal(q.window_h, 5);
  assert.equal(q.burn, 600);
  assert.equal(q.from, at(4.9), 'the earliest start counted: the alert since, stable across rebuilds');
  assert.deepEqual(q.by_project, { a: 400, b: 200 });
  assert.equal(q.hit_at, null, 'no session hit the limit');
  assert.equal(q.hit_burn, null);
  assert.equal(q.share, null);
});

test('quotaOf: the window that ended in the newest quota hit is the yardstick, and the share is measured against it', T, () => {
  const hitEnd = at(30);
  const list = [
    ses('a', 33, 500), ses('b', 34, 300, { quota_hit: 2, last: hitEnd }), ses('a', 36, 999), // 36 h ago: before that window
    ses('a', 70, 100, { quota_hit: 1, last: at(69) }), // an older hit
    ses('a', 2, 400), ses('b', 1, 240),
  ];
  const q = quotaOf(list, NOW);
  assert.equal(q.hit_at, hitEnd);
  assert.equal(q.hit_burn, 800);
  assert.equal(q.burn, 640);
  assert.equal(q.share, 0.8);
});

test('quotaOf: right after a hit, only the work started since the hit counts as the new window', T, () => {
  const q = quotaOf([ses('a', 3, 500, { quota_hit: 1, last: at(2) }), ses('a', 1, 100)], NOW);
  assert.equal(q.hit_burn, 500);
  assert.equal(q.burn, 100, 'the session that hit the limit belongs to the window it exhausted');
  assert.deepEqual(q.by_project, { a: 100 });
});

test('sessionRecord reads quota_hit from the digest, or from its summary; absent is 0', T, () => {
  assert.equal(sessionRecord({ session: 's1', quota_hit: 3 }, {}).quota_hit, 3);
  assert.equal(sessionRecord({ session: 's1', summary: { quota_hit: 1 } }, {}).quota_hit, 1);
  assert.equal(sessionRecord({ session: 's1' }, {}).quota_hit, 0);
});
