// The cockpit keeps PRs fresh while its page is open (owner, 2026-11-11). Offline: a fake spawner, a fake clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PR_EVERY_MIN, createPrRefresh, prSyncCommand } from './pr-refresh.mjs';

const T = { timeout: 5000 };
const MIN = 60000;
const fake = () => { const c = new EventEmitter(); c.killed = false; c.kill = () => { c.killed = true; }; return c; };

test('the command runs pr-sync throttled by its own mark, hidden, on this Vault', T, () => {
  const c = prSyncCommand('V:/vault');
  assert.match(c.args[0].replace(/\\/g, '/'), /tools\/pr-sync\/sync\.mjs$/);
  assert.deepEqual(c.args.slice(1), ['--every', String(PR_EVERY_MIN)]);
  assert.equal(c.options.windowsHide, true);
  assert.equal(c.options.env.EOS_VAULT, 'V:/vault');
});

test('one sync at a time, then none for 15 minutes, then another', T, () => {
  let t = 0;
  const started = [];
  const prs = createPrRefresh({ now: () => t, spawner: () => { const c = fake(); started.push(c); return c; } });
  assert.equal(prs.tick(), true);
  assert.equal(prs.running(), true);
  assert.equal(prs.tick(), false, 'one runs');
  started[0].emit('exit', 0);
  t = 14 * MIN;
  assert.equal(prs.tick(), false, 'too soon');
  t = 15 * MIN;
  assert.equal(prs.tick(), true);
  assert.equal(started.length, 2);
  prs.stop();
  assert.equal(started[1].killed, true, 'stopped with the server');
});

test('a spawn that throws or errors frees the slot and never throws', T, () => {
  let t = 0;
  const prs = createPrRefresh({ now: () => t, spawner: () => { throw new Error('ENOENT'); } });
  assert.equal(prs.tick(), false);
  assert.equal(prs.running(), false);
  const c = fake();
  const p2 = createPrRefresh({ now: () => t, spawner: () => c });
  assert.equal(p2.tick(), true);
  c.emit('error', new Error('boom'));
  assert.equal(p2.running(), false);
});

test('a sync that hangs is killed at the timeout', T, async () => {
  const c = fake();
  const prs = createPrRefresh({ spawner: () => c, timeoutMs: 10 });
  prs.tick();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(c.killed, true);
});
