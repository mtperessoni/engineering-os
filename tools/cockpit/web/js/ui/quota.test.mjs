// The "Last 5 hours" card on Now (plan 052 slice 6): the rolling token burn per project against the last limit. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quotaCard } from './quota.js';

const T = { timeout: 5000 };
const text = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const snap = (quota, projects) => ({ quota, projects, limits: { quotaWarn: 0.8 } });

test('quotaCard: one bar per project with a burn, the total and its share of the window that hit the limit', T, () => {
  const t = text(quotaCard(snap({ window_h: 5, burn: 1_200_000, hit_at: '2026-11-13T15:46:00Z', hit_burn: 1_500_000, share: 0.8 },
    [{ id: 'a', name: 'client-app', burn_5h: 900_000 }, { id: 'b', name: null, burn_5h: 300_000 }, { id: 'c', name: 'idle', burn_5h: 0 }])));
  assert.match(t, /Last 5 hours/);
  assert.match(t, /client-app/);
  assert.match(t, /900k/);
  assert.match(t, /80 %/);
  assert.doesNotMatch(t, /idle/, 'a project with no burn has no bar');
  assert.match(t, /approximate/i);
});

test('quotaCard: with no hit on record it says so, and with no burn it says nothing ran', T, () => {
  assert.match(text(quotaCard(snap({ window_h: 5, burn: 10, hit_at: null, hit_burn: null, share: null }, [{ id: 'a', name: 'x', burn_5h: 10 }]))), /no window on record hit the limit/i);
  assert.match(text(quotaCard(snap({ window_h: 5, burn: 0, hit_at: null, hit_burn: null, share: null }, [{ id: 'a', name: 'x', burn_5h: 0 }]))), /No session started/);
  assert.equal(String(quotaCard({ projects: [] })), '', 'an older snapshot without quota: no card');
});
