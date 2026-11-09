// bug-resolution's speed and context rules (from the audit of three field runs): the texts that hold them, and the
// agent types they name. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const bug = (...p) => read('playbooks', 'bug-resolution', ...p);
const shared = (f) => read('playbooks', '_shared', f);
const rule = (id) => read('rules', 'delivery.md').split(/\r?\n/).find((l) => l.startsWith(`${id}:`)) ?? '';
const frontmatter = (text) => text.split(/\r?\n---/)[0];

test('a detached tree belongs to one run', T, () => {
  const w = shared('workspace.md');
  assert.match(w, /`<main>-<subject>-<run>-base-<sha12>`/);
  assert.doesNotMatch(w, /every run at that base finds the same tree/);
});

test('the reproduction loop has a ceiling, then explores or changes method', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.match(r, /at most 5 attempts or 15 minutes/i);
  assert.match(r, /explore \(§2a\)/);
  assert.match(r, /the stack's start not counted/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /under the ceiling \(`references\/reproduction\.md` §4\)/);
});

test('exploring is not skipped because the run is headless', T, () => {
  const r = bug('references', 'reproduction.md');
  assert.match(r, /headless is how the browser runs, never a reason to skip/i);
  assert.match(r, /discovery spec/i);
});

test('missing or slow data goes to interception, with no hunt for a record', T, () => {
  assert.match(bug('references', 'reproduction.md'), /Missing or slow data/);
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /never hunt for a record/i);
  assert.match(p6, /integration stays `probable`/);
  assert.match(p6, /proves the changed server itself is never intercepted/);
  assert.doesNotMatch(shared('ac-verify.md'), /hunt for a record/i, 'it binds this playbook, not the others that read ac-verify');
});

test('the investigation reads the diagnosis files only when diagnosis starts', T, () => {
  const b = bug('assets', 'investigate-brief.md');
  const now = b.slice(b.indexOf('**Read'), b.indexOf('**Settled inputs'));
  assert.match(now, /when step 12 starts/i);
  assert.ok(now.indexOf('p2-diagnose.md') > now.search(/when step 12 starts/i), 'p2-diagnose.md is listed under step 12');
});

test('the stack warms while the review reads', T, () => {
  assert.match(bug('references', 'phases', 'p5-review.md'), /Warm the stack/);
});

test('a small fix skips the full suite as a default the ship sheet shows', T, () => {
  assert.match(rule('R-TEST-02'), /bug-resolution/);
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /at most 5 product files/);
  assert.match(p6, /not run: small fix/);
  assert.match(bug('assets', 'ship.md'), /not run: small fix \(item 0\.s\)/);
  assert.match(bug('assets', 'ship.md'), /^0\.s .*A\) run it first/m);
  assert.match(bug('assets', 'closing.md'), /not run: small fix/);
  assert.match(bug('references', 'evidence-records.md'), /not run: small fix/);
  assert.match(shared('estimating.md'), /suite's last known duration/);
});

test('a file that fails to load in the full run is run alone, without a hunt for the cause', T, () => {
  assert.match(shared('workspace.md'), /fails to load/);
  assert.match(shared('workspace.md'), /no hunt for its cause/i);
  assert.match(shared('workspace.md'), /importing no touched file/);
});

test('a fix made at verification returns to review only under the stated test', T, () => {
  const p6 = bug('references', 'phases', 'p6-verify.md');
  assert.match(p6, /the diff since the last round read changes the regression test, touches auth, permissions, data writes, build or shared configuration/);
  assert.match(p6, /the regression test always reruns/);
  assert.match(p6, /150 changed lines outside tests/);
  assert.match(p6, /the ship sheet names each commit that went unreviewed/);
  assert.match(bug('assets', 'ship.md'), /commits since it, unreviewed under G4's rule/);
  assert.doesNotMatch(p6, /a fix made here goes through step 19 for its diff/);
  assert.doesNotMatch(bug('references', 'evidence-records.md'), /no: G4 fails\}/);
  assert.doesNotMatch(shared('ac-verify.md'), /<yes \| no: the gate fails>/);
  assert.match(bug('references', 'phases', 'p7-ship.md'), /tests only and leaves the regression test as it was/);
});

test('the agent types exist, restricted, and the steps name them with a fallback', T, () => {
  const executor = frontmatter(read('agents', 'eos-executor.md'));
  const reviewer = frontmatter(read('agents', 'eos-reviewer.md'));
  assert.match(executor, /^tools: .*\bEdit\b/m);
  assert.match(reviewer, /^tools: Read, Grep, Glob, Bash$/m);
  for (const f of [executor, reviewer]) {
    assert.match(f, /^name: eos-/m);
    assert.match(f, /^maxTurns: \d+$/m);
    assert.match(f, /^eos-version: /m);
    assert.doesNotMatch(f, /^tools: .*\b(Agent|Skill)\b/m);
  }
  const p1 = bug('references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /`eos-executor`/);
  assert.match(p1, /the main thread makes the detached tree first/, 'a skill-bound workspace still works');
  assert.match(p1, /tools cannot make/, 'a connector-only log source still works');
  assert.match(shared('review-brief.md'), /`eos-reviewer`/);
  assert.match(shared('review-brief.md'), /general-purpose/);
  assert.match(shared('review-brief.md'), /checks not completed is not finished/);
});

test('a long subagent hands over at a ceiling, which is not a stuck agent', T, () => {
  assert.match(rule('R-AGT-02'), /about 60 calls/);
  assert.match(shared('run-contract.md'), /A subagent's ceiling/);
  assert.match(bug('assets', 'investigate-brief.md'), /about 60 calls/);
  assert.match(bug('references', 'phases', 'p1-reproduce.md'), /report that starts with `ceiling`/, 'the main thread does not read it as the result');
});

test('waits wake the main thread only when it has something to do', T, () => {
  const c = shared('run-contract.md');
  assert.match(c, /never on each progress line/i);
  assert.match(c, /every 4 minutes/);
});

test('the skill says which version holds these rules', T, () => {
  assert.match(bug('SKILL.md'), /eos-version: "0\.7\.0"/);
});

test('the architecture says when delegation pays, and the lessons carry the numbers', T, () => {
  const a = read('docs', 'architecture', 'agents-and-orchestration.md');
  assert.match(a, /eos-executor/);
  assert.match(a, /Long phase/);
  assert.match(read('docs', 'standards', 'playbook-authoring', 'efficiency.md'), /EFF-24/);
});
