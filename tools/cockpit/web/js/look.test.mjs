// One rule for "what needs a look" (plan 015): the rail's alert badge and Now's "Needs a look" count the same alerts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertsToLook } from './derive.js';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-07T15:00:00Z');
const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();

test('needs a look: critical or high, on open work or raised since the last look; never a closed run or an old one', T, () => {
  const snap = {
    runs: [{ id: 'r-open', status: 'waiting-human' }, { id: 'r-done', status: 'done' }],
    sessions: [{ id: 's-live', live: true }, { id: 's-ended', live: false }],
    alerts: [
      { id: 'A1', severity: 'high', run: 'r-open', since: iso(600) },
      { id: 'A2', severity: 'critical', run: 'r-done', since: iso(600) },
      { id: 'A3', severity: 'high', session: 's-live', since: iso(600) },
      { id: 'A4', severity: 'high', session: 's-ended', since: iso(5) },
      { id: 'A5', severity: 'medium', run: 'r-open', since: iso(5) },
      { id: 'A6', severity: 'critical', session: 's-ended', since: iso(600) },
    ],
  };
  assert.deepEqual(alertsToLook(snap, NOW - 60 * 60000).map((a) => a.id), ['A1', 'A3', 'A4']);
  assert.deepEqual(alertsToLook({ runs: [], sessions: [], alerts: [] }, NOW), []);
});
