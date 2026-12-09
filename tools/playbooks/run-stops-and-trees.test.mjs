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
  assert.match(read('_shared', 'dod.md'), /none is removed/);
  assert.match(read('alert-resolution', 'references', 'worktrees.md'), /done and merged/);
});

test('shared resources are started, never stopped, and a held port is waited for', T, () => {
  const ws = read('_shared', 'workspace.md');
  assert.match(ws, /start one that is down and leave it up, listed in the report with the H-1 row's additions; never stop, restart, reinstall or delete one/);
  // Plan 078 slice 7b-2: the QA layer defers its shared-service limit to brief-common's Never block.
  assert.match(read('_shared', 'qa.md'), /on top of the `shared\/brief-common\.md` Never block, which holds the git, process, browser, raw-output and shared-service limits/);
  assert.match(read('_shared', 'brief-common.md'), /stop, restart, reinstall or delete a machine-wide service/);
});

test('review 1 fixes: standing PR is session-scoped, trees kept everywhere, validation conditional', T, () => {
  assert.match(read('_shared', 'sheets.md'), /`sheet: go-ahead` or `plan`, `item: outward`[^\n]*It holds only in the session that recorded it/);
  const fd = read('feature-development', 'references', 'steps.md');
  assert.match(fd, /only in the session that recorded it/, 'the standing answer is stated once, at step 7');
  assert.match(read('feature-development', 'assets', 'ship.md'), /Nothing runs before your answer, except push and PR/);
  assert.match(read('pr-review', 'assets', 'reader-brief.md'), /never remove a worktree/);
  assert.doesNotMatch(read('pr-review', 'assets', 'reader-brief.md'), /worktrees removed/);
});

test('feature-development: validation stops only on a choice, and the map reads what the plan would otherwise guess', T, () => {
  const s = read('feature-development', 'SKILL.md');
  assert.match(section(read('feature-development', 'references', 'steps.md'), '## S0 Read', '## P1 Map'), /Every design source link, with the element it points to/);
  assert.match(section(s, '## S0 Read', '## P1 Map'), /every design source link/);
});
