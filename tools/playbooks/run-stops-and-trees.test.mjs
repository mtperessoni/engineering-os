// Audit of the 2026-11-09 runs: worktrees outlive a run, shared resources are left alone, and the owner is not asked
// twice (a PR asked at the go-ahead, a branch moved on the host, a validation with no choice). Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const P = path.join(CORE, 'playbooks');
const read = (...rel) => fs.readFileSync(path.join(P, ...rel), 'utf8');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));
const section = (text, from, to) => text.slice(text.indexOf(from), to ? text.indexOf(to) : undefined);

test('no playbook but the cleanup one tells a run to remove a worktree', T, () => {
  const removal = [/remove the worktrees this run made/i, /remove detached worktrees/i, /then remove it\b/i, /remove it at the end/i, /remove any worktree/i, /remove each detached tree/i, /removes the tree/i, /removed at Finish/i];
  const files = walk(P).filter((f) => !/[\\/](alert-resolution|housekeeping)[\\/]/.test(f));
  for (const f of files) for (const re of removal) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), re, `${path.relative(CORE, f)}: ${re}`);
  assert.match(read('_shared', 'workspace.md'), /no run, phase or subagent removes one/);
  assert.match(read('alert-resolution', 'references', 'worktrees.md'), /done and merged/);
});

test('shared resources are never stopped or restarted by a run', T, () => {
  // Plan 099: the rule is the delivery contract's boundary 6, workspace.md §3 and each writing agent's own limits.
  assert.match(read('_shared', 'delivery-contract.md'), /no other session's worktree, container or service touched/);
  assert.match(read('_shared', 'workspace.md'), /never stop, restart, reinstall or delete one/);
  for (const a of ['eos-executor.md', 'eos-investigator.md']) assert.match(fs.readFileSync(path.join(CORE, 'agents', a), 'utf8'), /Never remove a worktree, or stop, restart, reinstall or delete what other sessions share/, a);
  assert.match(read('feature-development', 'SKILL.md'), /no machine-wide service[^\n]*stopped, restarted or reinstalled/);
});

test('review 1 fixes: standing PR is session-scoped, trees kept everywhere', T, () => {
  assert.match(read('_shared', 'delivery-contract.md'), /`sheet: go-ahead` or `plan`, `item: outward`[^\n]*It holds only in the session that recorded it/);
  assert.match(read('_shared', 'delivery-contract.md'), /a standing answer at the go-ahead cover the push and the PR of this run's delivery only/);
  assert.match(read('pr-review', 'assets', 'reader-brief.md'), /never remove a worktree/);
  assert.doesNotMatch(read('pr-review', 'assets', 'reader-brief.md'), /worktrees removed/);
});

test('feature-development: a design source is read by values, and one that cannot be read is asked at once', T, () => {
  assert.match(section(read('feature-development', 'SKILL.md'), '## Gotchas', '## Default flow'), /ask at once when one cannot be read, and read the design by values/);
});
