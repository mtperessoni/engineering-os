// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticketRuns } from './ticket-runs.mjs';

const T = { timeout: 5000 };
const gate = (id, result, ts) => ({ ts, kind: 'gate', id, result });
const session = (id, o = {}) => ({ id, active_min: 30, tokens_new: 1000, tokens_total: 5000, usage_by_day: [{ day: '2026-11-20', new: 1000, usd: 1.5 }], live: false, ...o });
const run = (folder, playbook, o = {}) => ({
  id: `a/SHOP-1/${folder}`, project: 'a', subject: 'SHOP-1', folder, playbook, status: 'done', legacy: false, started: '2026-11-20T10:00:00Z', updated: '2026-11-20T12:00:00Z', elapsed_min: 120,
  sessions: [], reviews: [], events: [], timeline: { lanes: [], marks: [], phases: [] }, verdict: null, ...o,
});
const snap = () => ({
  subjects: [
    { project: 'a', subject: 'SHOP-1', title: 'Checkout', aliases: ['WIP-feat-shop-1'], runs: ['a/SHOP-1/feature-development-r1'] },
    { project: 'a', subject: 'WIP-feat-shop-1', alias_of: 'SHOP-1', aliases: [], runs: ['a/SHOP-1/pr-feedback-r1'] },
  ],
  runs: [
    run('feature-development-r1', 'feature-development', {
      sessions: [{ id: 's1', link: 'confirmed' }, { id: 's2', link: 'probable' }], reviews: [{ round: 1, critical: 0, high: 2, result: 'fixed' }, { round: 2, critical: 0, high: 0, result: 'clean' }],
      events: [gate('G1', 'pass', '2026-11-20T10:10:00Z'), gate('G2', 'fail', '2026-11-20T11:00:00Z'), gate('G2', 'pass', '2026-11-20T11:30:00Z'), gate('G3', 'waiting', '2026-11-20T11:50:00Z')],
      timeline: { lanes: [], marks: [], phases: [
        { key: 'map', title: 'Map', status: 'done', start: null, end: null, steps: 3, gates: [{ id: 'G1', result: 'pass', ts: '' }], events: 4 },
        { key: 'build', title: 'Build', status: 'done', start: null, end: null, steps: 5, gates: [{ id: 'G2', result: 'fail', ts: '' }, { id: 'G2', result: 'pass', ts: '' }], events: 9 },
      ] },
    }),
    run('pr-feedback-r1', 'pr-feedback', { status: 'partial', started: '2026-11-22T09:00:00Z', updated: '2026-11-22T09:40:00Z', elapsed_min: null, sessions: [{ id: 's3', link: 'confirmed' }] }),
  ],
  sessions: [session('s1'), session('s2', { active_min: 20, tokens_new: 500, usage_by_day: [{ day: '2026-11-20', new: 500, usd: 0.5 }] }), session('s3', { active_min: 10, tokens_new: 200, usage_by_day: [{ day: '2026-11-22', new: 200, usd: 0.25 }] })],
});

test('plan 063 S4: a ticket with two runs of two playbooks shows both, with phases, result, time, tokens and cost', T, () => {
  const r = ticketRuns(snap(), 'a', 'shop-1');
  assert.deepEqual(r.runs.map((x) => [x.playbook, x.status]), [['pr-feedback', 'partial'], ['feature-development', 'done']], 'newest first, an alias\'s run included');
  const fd = r.runs[1];
  assert.deepEqual(fd.phases.map((p) => [p.title, p.status, p.failed]), [['Map', 'done', 0], ['Build', 'done', 1]]);
  assert.deepEqual([fd.wall_min, fd.active_min, fd.wait_min, fd.tokens_new, fd.cost_usd, fd.sessions], [120, 50, 70, 1500, 2, 2]);
  assert.deepEqual([fd.review_rounds, fd.gates_failed, fd.returns], [2, 1, 1], 'G2 failed, then passed: one return');
  assert.equal(r.runs[0].wall_min, 40, 'no elapsed in its state: from its start to its last update');
  const s = snap();
  s.sessions[2].active_min = 300;
  assert.deepEqual([ticketRuns(s, 'a', 'SHOP-1').runs[0].active_min, ticketRuns(s, 'a', 'SHOP-1').runs[0].wait_min], [40, 0], 'a session\'s time outside the run is not the run\'s');
});

test('plan 063 S4: the totals are the sum of the runs', T, () => {
  const r = ticketRuns(snap(), 'a', 'SHOP-1');
  const sum = (k) => r.runs.reduce((n, x) => n + (x[k] ?? 0), 0);
  for (const k of ['wall_min', 'active_min', 'tokens_new', 'cost_usd', 'review_rounds', 'gates_failed', 'returns']) assert.equal(r.totals[k], sum(k), k);
  assert.equal(r.totals.runs, 2);
  assert.equal(r.title, 'Checkout');
});

test('plan 063 S4: a ticket nobody ran is an empty list, and a cost not known makes the known part a floor', T, () => {
  assert.deepEqual(ticketRuns(snap(), 'a', 'SHOP-7'), { project: 'a', id: 'SHOP-7', title: null, runs: [], totals: { runs: 0, wall_min: 0, active_min: 0, tokens_new: 0, cost_usd: 0, review_rounds: 0, gates_failed: 0, returns: 0, cost_missing: 0 } });
  const s = snap();
  s.sessions[2].usage_by_day = [];
  const r = ticketRuns(s, 'a', 'SHOP-1');
  assert.deepEqual([r.runs[0].cost_usd, r.runs[0].cost_missing], [0, 1]);
  assert.equal(r.totals.cost_missing, 1);
});
