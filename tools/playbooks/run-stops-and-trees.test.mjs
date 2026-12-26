// Audit of the 2026-11-09 runs: worktrees outlive a run. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const P = path.join(CORE, 'playbooks');
const read = (...rel) => fs.readFileSync(path.join(P, ...rel), 'utf8');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));

test('no playbook but the cleanup one tells a run to remove a worktree', T, () => {
  const removal = [/remove the worktrees this run made/i, /remove detached worktrees/i, /then remove it\b/i, /remove it at the end/i, /remove any worktree/i, /remove each detached tree/i, /removes the tree/i, /removed at Finish/i];
  const files = walk(P).filter((f) => !/[\\/](alert-resolution|housekeeping)[\\/]/.test(f));
  for (const f of files) for (const re of removal) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), re, `${path.relative(CORE, f)}: ${re}`);
  assert.match(read('_shared', 'workspace.md'), /no run, phase or subagent removes one/);
  assert.match(read('alert-resolution', 'references', 'worktrees.md'), /done and merged/);
});
