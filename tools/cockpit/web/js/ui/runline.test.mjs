// Plan 063 S6: what a card says while its ticket is worked on: a spinner, the playbook, the phase and the time, where
// the work runs (its worktree, else the folder it began in) and Orca's button; the card's ring and its place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBlock, runClass, lifted } from './runline.js';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-24T12:12:00Z');
const EVIL = '<img src=x onerror=alert(1)>';
const r = (over = {}) => ({ state: 'running', playbook: 'feature-development', phase: 'build', since: '2026-11-24T12:00:00Z', where: 'C:/w/shop-SHOP-7', worktree: true, agent: 'j1', ...over });
const at = { project: 'a', subject: 'SHOP-7', now: NOW };

test('nothing running, nothing drawn; the ring and the lift follow the state', T, () => {
  assert.equal(String(runBlock(null, at)), '');
  assert.equal(runClass(null), '');
  assert.equal(runClass(r()), ' wrun wrun-running');
  assert.equal(runClass(r({ state: 'waiting' })), ' wrun wrun-waiting');
  assert.deepEqual([lifted(r()), lifted(r({ state: 'waiting' })), lifted(r({ state: 'stopped' })), lifted(null)], [1, 1, 0, 0]);
});

test('running in its worktree: the spinner, the playbook, the phase, the time, the tree and Orca\'s button', T, () => {
  const out = String(runBlock(r(), at));
  assert.match(out, /role="status"/);
  assert.match(out, /class="wspin"/);
  assert.match(out, /Running/);
  assert.match(out, /Feature ·/, 'v1 names the playbook (shared/vocab.mjs)');
  assert.match(out, /build/);
  assert.match(out, /12 min/);
  assert.match(out, /worktree/);
  assert.match(out, /shop-SHOP-7/);
  assert.match(out, /title="C:\/w\/shop-SHOP-7"/);
  assert.match(out, /data-orca-show="a\|SHOP-7"/);
});

test('in the folder it began in, before any worktree: said so, and no Orca button', T, () => {
  const out = String(runBlock(r({ where: 'C:/w/shop', worktree: false }), at));
  assert.match(out, /main folder/);
  assert.match(out, /no worktree yet/);
  assert.doesNotMatch(out, /data-orca-show/);
});

test('waiting for the owner and stopped read as such; stopped never spins; nowhere known says nothing of a folder', T, () => {
  const waiting = String(runBlock(r({ state: 'waiting', phase: 'plan' }), at));
  assert.match(waiting, /Waiting for you/);
  assert.match(waiting, /class="wdot"/);
  const stopped = String(runBlock(r({ state: 'stopped', where: null, worktree: false }), at));
  assert.match(stopped, /Stopped/);
  assert.doesNotMatch(stopped, /wspin/);
  assert.doesNotMatch(stopped, /main folder|worktree/);
});

test('a store text is escaped once', T, () => {
  const out = String(runBlock(r({ where: `C:/w/${EVIL}`, playbook: EVIL, phase: EVIL }), at));
  assert.doesNotMatch(out, /<img src=x/);
  assert.match(out, /&lt;img src=x/);
});

test('review fix: Orca\'s button asks for the run it shows, an alias\'s included, and names its ticket for a screen reader', T, () => {
  const out = String(runBlock(r({ subject: 'SHOP-6' }), at));
  assert.match(out, /data-orca-show="a\|SHOP-6"/);
  assert.match(out, /aria-label="Open SHOP-7 in Orca"/);
  assert.match(String(runBlock(r(), at)), /data-orca-show="a\|SHOP-7"/, 'no run named: the card\'s own key');
});
