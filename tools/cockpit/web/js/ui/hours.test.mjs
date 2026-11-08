// New tokens hour by hour in Insights (plan 033). Pure markup, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { hoursCard } from './hours.js';

const T = { timeout: 5000 };
const day = (d, rows = {}) => {
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, new: 0, reread: 0, by_project: rows[hour] ?? {} }));
  for (const h of hours) { h.new = Object.values(h.by_project).reduce((a, b) => a + b, 0); h.reread = h.new * 30; }
  const total = hours.reduce((n, h) => n + h.new, 0);
  return { day: d, hours, new: total, reread: total * 30, peak_hour: total ? hours.reduce((a, b) => (b.new > a.new ? b : a)).hour : null };
};
const DATA = { today: day('2026-11-08', { 9: { a: 2000000, b: 1000000 }, 14: { a: 4000000 } }), yesterday: day('2026-11-07', { 10: { a: 5000000 } }), yesterday_so_far: 3500000, projects: ['a', 'b'], coverage: { sessions: 5, read: 5, missing: 0 } };
S.snap = { projects: [{ id: 'a', name: 'client-app' }, { id: 'b', name: 'engineering-os' }], subjects: [], sessions: [], runs: [] };
S.show = new Set();
const text = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('today by hour, stacked by project under its real name, with the day read in words', T, () => {
  const h = String(hoursCard(DATA));
  assert.match(h, /<svg class="chart"/);
  const t = text(h);
  assert.match(t, /New tokens by hour/);
  assert.match(t, /client-app/);
  assert.match(t, /engineering-os/);
  assert.match(t, /7\.0M today/);
  assert.match(t, /3\.5M yesterday by this hour/);
  assert.match(t, /14:00 busiest hour/);
  assert.doesNotMatch(t, /2026-11-07/, 'yesterday stays folded');
});

test('a project keeps the colour the other charts of the page give it', T, () => {
  const alone = String(hoursCard(DATA));
  assert.match(alone, /var\(--s1\)/);
  const h = String(hoursCard(DATA, '', ['0-first', 'a', 'b']));
  assert.doesNotMatch(h, /var\(--s1\)/, 'the first colour belongs to a project that has no tokens here');
  assert.match(h, /var\(--s2\)/);
  assert.match(h, /var\(--s3\)/);
});

test('the chart says it is by hour, in its table too', T, () => {
  const h = String(hoursCard(DATA));
  assert.match(h, /aria-label="New tokens by hour"/);
  assert.match(h, /<th>Hour<\/th>/);
});

test('yesterday opens on request', T, () => {
  S.show = new Set(['hours-yesterday']);
  const h = String(hoursCard(DATA));
  S.show = new Set();
  assert.equal((h.match(/<svg class="chart"/g) ?? []).length, 2);
  assert.match(text(h), /Yesterday, 2026-11-07/);
});

test('one project shows only its own tokens', T, () => {
  const t = text(hoursCard(DATA, 'b'));
  assert.match(t, /1\.0M today/);
  assert.doesNotMatch(t, /client-app/);
});

test('an empty day, a failed read and a missing transcript each say so', T, () => {
  assert.match(text(hoursCard({ ...DATA, today: day('2026-11-08'), yesterday: day('2026-11-07'), yesterday_so_far: 0 })), /No tokens recorded today/);
  assert.match(text(hoursCard({ error: 'server older' })), /server older/);
  assert.match(text(hoursCard({ ...DATA, coverage: { sessions: 5, read: 4, missing: 1 } })), /1 of 5 sessions has no transcript/);
});
