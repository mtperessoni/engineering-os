// Offline tests for tools/hooks/tier-guard.mjs (plan 065 T1.3): R-AGT-03 held at dispatch time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { verdict } from './tier-guard.mjs';

const T = { timeout: 10000 };
const SCRIPT = path.join(import.meta.dirname, 'tier-guard.mjs');
const agent = (input) => ({ tool_name: 'Agent', tool_input: { description: 'd', prompt: 'p', ...input } });

test('blocks a model or effort override on an eos type, naming the deep type', T, () => {
  for (const input of [{ subagent_type: 'eos-executor', model: 'opus' }, { subagent_type: 'eos-reviewer', model: 'sonnet' }, { subagent_type: 'eos-executor', effort: 'high' }]) {
    const v = verdict(agent(input));
    assert.equal(v.block, true, JSON.stringify(input));
    assert.match(v.reason, /R-AGT-03/);
    assert.match(v.reason, /eos-investigator/);
  }
});

test('allows an eos dispatch on its own tier', T, () => {
  for (const t of ['eos-executor', 'eos-reviewer', 'eos-investigator']) assert.equal(verdict(agent({ subagent_type: t })).block, false, t);
});

test('a general-purpose dispatch with a tier line must pass the matching model', T, () => {
  assert.equal(verdict(agent({ subagent_type: 'general-purpose', model: 'sonnet', prompt: 'tier: balanced\nGoal' })).block, false);
  assert.equal(verdict(agent({ subagent_type: 'general-purpose', model: 'opus', prompt: 'tier: deep\nGoal' })).block, false);
  const wrong = verdict(agent({ subagent_type: 'general-purpose', model: 'opus', prompt: 'tier: balanced\nGoal' }));
  assert.equal(wrong.block, true);
  assert.match(wrong.reason, /sonnet/);
  assert.equal(verdict(agent({ subagent_type: 'general-purpose', prompt: 'tier: deep\nGoal' })).block, true, 'deep needs model opus, not the inherited one');
});

test('leaves dispatches outside the playbooks alone', T, () => {
  assert.equal(verdict(agent({ subagent_type: 'general-purpose', model: 'opus', prompt: 'find a file' })).block, false);
  assert.equal(verdict(agent({ subagent_type: 'Explore', model: 'haiku' })).block, false);
  assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'ls' } }).block, false);
  assert.equal(verdict({ tool_name: 'Task', tool_input: { subagent_type: 'eos-executor', model: 'opus' } }).block, true, 'the old tool name too');
});

test('the script exits 2 with the reason on a block, 0 otherwise, and fails open on bad input', T, () => {
  const run = (stdin) => spawnSync(process.execPath, [SCRIPT], { input: stdin, encoding: 'utf8', windowsHide: true });
  const b = run(JSON.stringify(agent({ subagent_type: 'eos-executor', model: 'opus' })));
  assert.equal(b.status, 2);
  assert.match(b.stderr, /R-AGT-03/);
  assert.equal(run(JSON.stringify(agent({ subagent_type: 'eos-executor' }))).status, 0);
  assert.equal(run('not json').status, 0);
});
