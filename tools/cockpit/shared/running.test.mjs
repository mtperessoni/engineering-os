// Plan 063 S6: whether a ticket is being worked on now, how, and where: the card's spinner, its line and its place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runningOf, RUN_STATES } from './running.mjs';
import { runningByTicket } from './play.mjs';

const T = { timeout: 5000 };
// The fixtures' day: the board hides a run quiet past its horizon (S7), so a test that read the wall clock broke as days passed.
const NOW = Date.parse('2026-11-24T12:00:00Z');
const run = (over = {}) => ({ id: 'a/SHOP-7/feature-development-r1', subject: 'SHOP-7', playbook: 'feature-development', status: 'active', next: 'build', started: '2026-11-24T10:00:00Z', repos: [{ key: 'fe', branch: null, base: null, worktree: null }], ...over });
const job = (over = {}) => ({ id: 'j1', state: 'working', cwd: 'C:/w/shop', started: '2026-11-24T10:01:00Z', meta: { project: 'a', ticket: 'SHOP-7', scope: ['SHOP-8'], playbook: 'feature-development' }, ...over });
const agentsOf = (jobs = [], sessions = []) => runningByTicket({ jobs, sessions });

test('a driven session on the ticket is running, in its folder, the main one while no worktree is recorded', T, () => {
  const r = runningOf({ now: NOW, keys: ['SHOP-7'], runs: [run()], agents: agentsOf([job()]) });
  assert.equal(r.state, 'running');
  assert.equal(r.playbook, 'feature-development');
  assert.equal(r.phase, 'build');
  assert.equal(r.where, 'C:/w/shop');
  assert.equal(r.worktree, false);
  assert.equal(r.agent, 'j1');
  assert.equal(r.since, '2026-11-24T10:01:00Z');
});

test('the run\'s worktree, once recorded, is where it runs; a subtask in scope finds its story\'s agent', T, () => {
  const r = runningOf({ now: NOW, keys: ['SHOP-8'], runs: [run({ repos: [{ key: 'fe', branch: 'feat/SHOP-7', base: 'abc', worktree: 'C:/w/shop-SHOP-7' }] })], agents: agentsOf([job()]) });
  assert.equal(r.where, 'C:/w/shop-SHOP-7');
  assert.equal(r.worktree, true);
});

test('a run that waits for the owner is waiting, with or without a session; an idle driven session too', T, () => {
  assert.equal(runningOf({ now: NOW, keys: ['SHOP-7'], runs: [run({ status: 'waiting-human', next: 'plan' })], agents: agentsOf([job()]) }).state, 'waiting');
  const alone = runningOf({ now: NOW, keys: ['SHOP-7'], runs: [run({ status: 'waiting-human', next: 'plan' })], agents: new Map() });
  assert.equal(alone.state, 'waiting');
  assert.equal(alone.where, null, 'no session: nowhere known but a worktree');
  assert.equal(alone.phase, 'plan');
  assert.equal(runningOf({ now: NOW, keys: ['SHOP-7'], runs: [], agents: agentsOf([job({ state: 'idle' })]) }).state, 'waiting');
});

test('a blocked run is stopped; a finished run with nobody on it is nothing; no run and no agent is nothing', T, () => {
  assert.equal(runningOf({ now: NOW, keys: ['SHOP-7'], runs: [run({ status: 'blocked' })], agents: new Map() }).state, 'stopped');
  assert.equal(runningOf({ now: NOW, keys: ['SHOP-7'], runs: [run()], agents: new Map() }).state, 'stopped', 'in progress with nobody on it never spins');
  assert.equal(runningOf({ now: NOW, keys: ['SHOP-7'], runs: [run({ status: 'done' })], agents: new Map() }), null);
  assert.equal(runningOf({ now: NOW, keys: ['SHOP-7'], runs: [], agents: new Map() }), null);
  assert.deepEqual(RUN_STATES, ['running', 'waiting', 'stopped']);
});

test('the newest run speaks; an open session in VS Code on the ticket is running in its folder', T, () => {
  const old = run({ id: 'r1', status: 'done', started: '2026-11-20T10:00:00Z' });
  const now = run({ id: 'r2', status: 'active', next: 'review', started: '2026-11-24T09:00:00Z' });
  const r = runningOf({ now: NOW, keys: ['shop-7'], runs: [now, old], agents: agentsOf([], [{ id: 's1', live: true, subject: 'SHOP-7', cwd: 'C:/w/shop-SHOP-7', started: '2026-11-24T09:00:00Z' }]) });
  assert.equal(r.state, 'running');
  assert.equal(r.phase, 'review');
  assert.equal(r.where, 'C:/w/shop-SHOP-7');
  assert.equal(r.agent, 's1');
});

test('review fix: the state names the run it read, so a card under an alias asks Orca for that run', T, () => {
  const r = runningOf({ now: NOW, keys: ['SHOP-8'], runs: [run({ repos: [{ key: 'fe', worktree: 'C:/w/shop-SHOP-7' }] })], agents: new Map() });
  assert.equal(r.subject, 'SHOP-7');
  assert.equal(runningOf({ now: NOW, keys: ['SHOP-7'], runs: [], agents: agentsOf([job()]) }).subject, null, 'no open run: no run to name');
});

test('plan 063 S7 (owner): an open run quiet past the board\'s horizon, with nobody on it, is no longer shown or lifted', T, () => {
  const now = Date.parse('2026-11-24T12:00:00Z');
  const old = run({ status: 'waiting-human', started: '2026-11-10T10:00:00Z', updated: '2026-11-19T10:00:00Z' });
  assert.equal(runningOf({ keys: ['SHOP-7'], runs: [old], agents: new Map(), now }), null, '5 days quiet: history');
  assert.equal(runningOf({ keys: ['SHOP-7'], runs: [{ ...old, updated: '2026-11-21T10:00:00Z' }], agents: new Map(), now }).state, 'waiting', '3 days: still waits');
  assert.equal(runningOf({ keys: ['SHOP-7'], runs: [old], agents: agentsOf([job()]), now }).state, 'waiting', 'someone on it: shown whatever its age');
});
