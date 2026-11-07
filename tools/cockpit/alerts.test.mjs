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
