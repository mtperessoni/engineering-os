// A playbook run as a pipeline: its result in one word, its phases as nodes, which phase failed. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseNodes, pipelineCounts, pipelineResult } from './pipeline.mjs';

const T = { timeout: 5000 };
const run = (o = {}) => ({ id: 'r', status: 'done', verdict: null, progress: null, waiting: null, legacy: false, ...o });

test('the result: success, with notes, failed, partial, abandoned, old format', T, () => {
  assert.equal(pipelineResult(run()), 'success');
  assert.equal(pipelineResult(run({ verdict: 'PASS' })), 'success');
  assert.equal(pipelineResult(run({ verdict: 'PASS WITH NOTES' })), 'notes');
  assert.equal(pipelineResult(run({ verdict: 'FAIL' })), 'failed');
  assert.equal(pipelineResult(run({ status: 'partial', verdict: 'FAIL' })), 'failed', 'a failed verdict beats partly done');
  assert.equal(pipelineResult(run({ status: 'partial' })), 'partial');
  assert.equal(pipelineResult(run({ status: 'abandoned', verdict: 'FAIL' })), 'abandoned', 'an abandoned run has no verdict');
  assert.equal(pipelineResult(run({ status: 'legacy', legacy: true })), 'legacy');
  assert.equal(pipelineResult(run({ progress: 'done · verdict: FAIL' })), 'failed', 'the verdict in its progress line');
});

test('a status this page cannot read is unknown, never "running"; a blocked run\'s phase is blocked, not waiting', T, () => {
  assert.equal(pipelineResult(run({ status: 'unknown' })), 'unknown');
  assert.equal(pipelineResult(run({ status: 'something-new' })), 'unknown');
  const blocked = run({ status: 'blocked', waiting: { gate: 'G2' }, timeline: { phases: [{ key: 'P', title: 'P', status: 'waiting', gates: [] }] } });
  assert.equal(pipelineResult(blocked), 'failed');
  assert.equal(phaseNodes(blocked)[0].state, 'blocked');
});

test('the result of an open run: waiting for you, blocked, running, or stalled when no one works on it', T, () => {
  assert.equal(pipelineResult(run({ status: 'waiting-human', waiting: { gate: 'G5' } })), 'waiting');
  assert.equal(pipelineResult(run({ status: 'blocked', waiting: { gate: 'G5' } })), 'failed');
  assert.equal(pipelineResult(run({ status: 'active' })), 'running');
  assert.equal(pipelineResult(run({ status: 'active' }), { stale: true }), 'stalled');
  assert.equal(pipelineResult(run({ status: 'done' }), { stale: true }), 'success', 'stale speaks only for an open run');
});

test('a state file that lags behind a waiting gate still reads as waiting', T, () => {
  assert.equal(pipelineResult(run({ status: 'active', waiting: { gate: 'G5' } })), 'waiting');
});

test('nodes: one per phase in its own state; a phase with a failed gate is failed', T, () => {
  const r = run({ timeline: { phases: [
    { key: 'S0', title: 'Start', status: 'done', gates: [] },
    { key: 'P1', title: 'Plan', status: 'done', gates: [{ id: 'G1', result: 'pass' }] },
    { key: 'P5', title: 'Verdict', status: 'done', gates: [{ id: 'G5', result: 'pass' }, { id: 'G6', result: 'fail' }] },
    { key: 'P6', title: 'Fix', status: 'skipped', gates: [] },
  ] } });
  assert.deepEqual(phaseNodes(r).map((n) => [n.key, n.state]), [['S0', 'done'], ['P1', 'done'], ['P5', 'failed'], ['P6', 'skipped']]);
});

test('nodes: a gate failed then passed again is done; lanes stand in when a run has no phases; none for an old run', T, () => {
  const again = run({ timeline: { phases: [{ key: 'P', title: 'P', status: 'done', gates: [{ id: 'G', result: 'fail' }, { id: 'G', result: 'pass' }] }] } });
  assert.equal(phaseNodes(again)[0].state, 'done');
  assert.deepEqual(phaseNodes(run({ status: 'active', timeline: { lanes: [{ key: 'A', title: 'A' }, { key: 'B', title: 'B' }] } })).map((n) => n.state), ['upcoming', 'upcoming']);
  assert.deepEqual(phaseNodes(run({ legacy: true })), []);
  assert.deepEqual(phaseNodes(run()), []);
});

test('counts by result, in a fixed order, only those present', T, () => {
  assert.deepEqual(pipelineCounts(['failed', 'success', 'failed', 'waiting']), [['waiting', 1], ['failed', 2], ['success', 1]]);
  assert.deepEqual(pipelineCounts([]), []);
});
