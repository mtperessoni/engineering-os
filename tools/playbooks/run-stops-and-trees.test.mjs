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
  assert.match(ws, /at most 20 minutes\), then ask with the stop form of `shared\/exceptions\.md`/);
  const tests = read('feature-development', 'references', 'tests.md');
  // Plan 066: the subagent's limits live in the QA layer; the main thread's wait stays in tests.md.
  const qa = read('_shared', 'qa.md');
  assert.match(qa, /never stop, restart, reinstall or delete/);
  // A subagent's cache lasts 5 minutes (EFF-25): it returns a held port at once, the main session waits.
  assert.match(qa, /return at once with it as a gap/);
  assert.match(tests, /A port it names as held: wait in the same turn/);
});

test('review 1 fixes: standing PR is session-scoped, trees kept everywhere, validation conditional', T, () => {
  assert.match(read('_shared', 'sheets.md'), /`sheet: go-ahead` or `plan`, `item: outward`[^\n]*It holds only in the session that recorded it/);
  const fd = read('feature-development', 'SKILL.md');
  assert.match(fd, /only in the session that recorded it/);
  assert.match(fd, /G-VALIDATE human when it holds a choice/);
  assert.match(fd, /When G-VALIDATE passes, read and follow/);
  assert.match(fd, /new merge base becomes the recorded base/);
  assert.match(read('_shared', 'outward.md'), /new merge base with `origin\/<pr_base>` becomes the recorded base/);
  assert.doesNotMatch(read('_shared', 'outward.md'), /add 15 minutes/);
  assert.match(read('feature-development', 'assets', 'ship.md'), /Nothing runs before your answer, except push and PR/);
  assert.match(read('feature-development', 'assets', 'validate.md'), /Nothing to choose: the tests start now/);
  assert.match(read('pr-review', 'assets', 'reader-brief.md'), /never remove a worktree/);
  assert.doesNotMatch(read('pr-review', 'assets', 'reader-brief.md'), /worktrees removed/);
  assert.doesNotMatch(read('bug-resolution', 'references', 'example-go-ahead.md'), /where it is still asked/);
  assert.match(read('alert-resolution', 'references', 'worktrees.md'), /git branch -r --merged origin\/<pr_base>/);
});

test('a PR asked at the go-ahead is not asked again at ship', T, () => {
  assert.match(read('_shared', 'sheets.md'), /\*\*Push and PR asked at the go-ahead\*\*/);
  assert.match(read('bug-resolution', 'references', 'phases', 'p7-ship.md'), /asked for in the go-ahead's answer runs as `shared\/sheets\.md` §5a says/);
  assert.match(section(read('feature-development', 'SKILL.md'), '## Ship', '## Finish'), /asked in words for the PR/);
});

test('a branch moved on the host is merged and verified, not asked about', T, () => {
  assert.match(read('_shared', 'outward.md'), /\*\*A branch that moved on the host\*\*[^\n]*no new question/);
});

test('ship sheets and final messages open with the verdict the owner asks for', T, () => {
  for (const f of [['bug-resolution', 'assets', 'ship.md'], ['feature-development', 'assets', 'ship.md'], ['_shared', 'final-message.md']]) {
    const t = read(...f);
    assert.match(t, /\*\*Safe to ship:\*\*/, f.join('/'));
    assert.match(t, /\*\*Side effects checked:\*\*/, f.join('/'));
  }
});

test('feature-development: validation stops only on a choice, and the map reads what the plan would otherwise guess', T, () => {
  const s = read('feature-development', 'SKILL.md');
  assert.match(section(s, '## Validate', '## Tests'), /no open choice/);
  assert.match(section(s, '## Read', '## Map'), /subtasks/);
  assert.match(section(s, '## Read', '## Map'), /every design link \(the URL with its frame or node id\)/);
  assert.match(read('feature-development', 'assets', 'map-brief.md'), /never assumed/);
  assert.match(section(s, '## Plan', '## Build'), /every delivery/);
  // Plan 071: the bounded timeouts have one home, the kit config, which qa.md points to.
  assert.match(read('_shared', 'qa.md'), /the timeouts are the kit config's, so a missing element fails in seconds/);
});

test('the contract reuses a ticket already read, and a progress message says no reply is needed', T, () => {
  const c = read('_shared', 'run-contract.md');
  assert.match(c, /not read whole again/);
  assert.match(c, /no reply needed/);
});

// Plan 073 slice 1: the example line is a valid one, and a foreground command gets no process pair (the old example
// taught a started and stopped pair for a test run, written after it ended: 33 of 88 process lines on 2026-12-07).
test('bug-resolution: the estimate counts the e2e reruns a UI change brings, and the brief shows a valid ledger line', T, () => {
  assert.match(read('_shared', 'estimating.md'), /one e2e rerun round per UI change/);
  const brief = read('bug-resolution', 'assets', 'investigate-brief.md');
  assert.match(brief, /evidence \{"id":"E-S5","claim":"…","status":"confirmed","artifact":"digest: <command>"\}/);
  assert.match(brief, /a process that outlives its command gets its `process` line appended to the ledger by you, the moment it starts and stops/);
  assert.doesNotMatch(brief, /"event":"stopped"/);
});

// Plan 039: raw output never lands in a run; leftovers go through housekeeping C8 to C10.
test('raw output stays out of the run, and housekeeping prunes the leftovers', T, () => {
  assert.match(read('_shared', 'run-contract.md'), /\*\*Raw output stays out of the run\.\*\* A command writes its raw output to `<tmp>\/eos\/<run>\/`/);
  assert.match(read('_shared', 'workspace.md'), /its raw output to `<tmp>\/eos\/<run>\/` \(run contract §4b\)/);
  assert.match(read('bug-resolution', 'references', 'phases', 'p6-verify.md'), /raw output to `<tmp>\/eos\/<run>\/`/);
  assert.match(read('feature-development', 'SKILL.md'), /`<tmp>\/eos\/<run name>\/` \(\[R-OPS-02\]\), never in `<run>`/);
  const tests = read('feature-development', 'references', 'tests.md');
  assert.match(tests, /raw output and browser traces go to `<tmp>\/eos\/<run name>\/`, never into the run/);
  assert.match(tests, /raw output to `<tmp>\/eos\/<run name>\/` and its summary/);
  for (const [pb, f] of [['bug-resolution', 'investigate-brief.md'], ['ticket-tester', 'prove-brief.md'], ['ticket-tester', 'fix-brief.md']]) {
    assert.match(read(pb, 'assets', f), /\*\*Never\.\*\* Write `ledger\.jsonl` \(but for your `process` lines, run contract §4\) or `state\.yaml`; write raw command output[^;]* into `\{run\}`: it goes to `<tmp>\/eos\/\{run name\}\/`/, f);
  }
  const hk = read('housekeeping', 'SKILL.md');
  for (const c of ['C8', 'C9', 'C10']) assert.match(hk, new RegExp(`^\| ${c} \|`, 'm'), c);
  assert.match(hk, /prune\.mjs" scan --out <scratchpad>\/prune-map\.json/);
  assert.match(hk, /prune\.mjs" apply --map <scratchpad>\/prune-map\.json/);
});
