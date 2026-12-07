// Plan 066: one QA layer (playbooks/_shared/qa.md) that every delivery playbook dispatches at its test step and
// ticket-tester runs on its own. It states a mission, an outcome and limits, never a method. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const P = path.join(CORE, 'playbooks');
const read = (...rel) => fs.readFileSync(path.join(P, ...rel), 'utf8');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));

test('the layer states a mission, an outcome and limits, and leaves the method to the model', T, () => {
  const qa = read('_shared', 'qa.md');
  for (const h of ['## Mission', '## The outcome', '## Freedom', '## Limits', '## Return', '## After the hunt']) assert.ok(qa.includes(h), h);
  assert.match(qa, /Passing the scripted criteria is where you start, not the bar/);
  assert.match(qa, /How to test is yours/);
  // No charter or recipe: a list of what to try, written from the last bug, makes the next run hunt the last bug.
  assert.doesNotMatch(qa, /charter|try at least|just inside|just outside|URL abuse|Boundaries\*\*/i);
  assert.doesNotMatch(read('_shared', 'qa-brief.md'), /charter|try at least|what to try/i);
});

test('a proof that could not fail is probable, and an unstated expectation is a question', T, () => {
  const qa = read('_shared', 'qa.md');
  assert.match(qa, /observes the effect a user would see/);
  assert.match(qa, /could not show a failure[^\n]*is `probable`/);
  assert.match(qa, /at most Medium and carries the question to settle, never a criterion's failure on its own/);
});

test('the hunt is balanced, the judge is deep and reads the code, and the main thread does not re-judge', T, () => {
  assert.match(read('_shared', 'qa-brief.md').split('\n')[0], /^tier: balanced$/);
  assert.match(read('_shared', 'qa-brief.md'), /one subagent of type `eos-executor`/);
  const judge = read('_shared', 'qa-judge-brief.md');
  assert.match(judge.split('\n')[0], /^tier: deep$/);
  assert.match(judge, /read-only subagent of type `eos-reviewer`/);
  assert.match(judge, /the code at \{commits\}/);
  assert.match(judge, /a refuted premise is named with its file and line/);
  assert.match(read('_shared', 'qa.md'), /The main thread records them and does not re-judge/);
});

test('attribution needs evidence about the base, and any caused Critical or High fails the gate', T, () => {
  const qa = read('_shared', 'qa.md');
  assert.match(qa, /is rerun from its steps at the base/);
  assert.match(qa, /`needs base rerun`/);
  assert.match(qa, /written into the finding's file as a `judged:` line/);
  assert.match(read('_shared', 'qa-brief.md'), /\*\*Base\*\*/);
  assert.match(read('ticket-tester', 'references', 'checks-and-proofs.md'), /High or Critical finding caused by the change/);
  assert.match(read('feature-development', 'assets', 'ship.md'), /\*\*QA:\*\*[^\n]*A\) fix it B\) ship it as a known limitation/);
  assert.match(read('bug-resolution', 'assets', 'ship.md'), /- QA:[^\n]*A\) fix it B\) ship it as a known limitation/);
  assert.match(qa, /`already there` stands only with evidence about the base/);
  assert.match(qa, /Which flow a finding is on is never that evidence/);
  assert.match(qa, /`unclear` included, counts as caused by the change/);
  assert.match(qa, /Any Critical or High the change causes fails the caller's test gate[^\n]*wherever it shows/);
  assert.match(qa, /A user-visible limitation the caller would ship is an open choice on its sheet, never a status/);
});

test('every delivery playbook dispatches the same layer at its test step', T, () => {
  const fd = read('feature-development', 'references', 'tests.md');
  assert.match(fd, /## 2\. QA/);
  assert.match(fd, /`\{skill\}\/shared\/qa\.md`/);
  assert.match(fd, /`\{skill\}\/shared\/qa-judge-brief\.md`/);
  assert.doesNotMatch(fd, /```text/, 'no e2e brief of its own (D3)');
  const br = read('bug-resolution', 'references', 'phases', 'p6-verify.md');
  assert.match(br, /The fix subagent cannot dispatch, so the QA layer is the main thread's/);
  assert.match(br, /\*\*Scope\*\*: `affected flows`/);
  assert.match(br, /runs only when QA returned a finding/);
  assert.doesNotMatch(read('_shared', 'qa-brief.md'), /Time box/);
  assert.match(br, /no Critical or High the change causes left open by the judge/);
  assert.match(read('bug-resolution', 'assets', 'fix-brief.md'), /the QA layer is the main thread's dispatch, not yours/);
  const tt = read('ticket-tester', 'references', 'phases', 'p2-p4-prove.md');
  assert.match(tt, /Then the QA hunt: the same subagent works as `shared\/qa\.md` says/);
  assert.match(tt, /`shared\/qa-judge-brief\.md`/);
  assert.match(read('ticket-tester', 'assets', 'prove-brief.md'), /`\{skill\}\/shared\/qa\.md`/);
});

test('ticket-tester is the QA playbook, with no derived-row recipe left', T, () => {
  const s = read('ticket-tester', 'SKILL.md');
  assert.match(s.split('\n---')[0], /faz o QA da ABC-123/);
  assert.match(s, /^9\. QA inputs$/m);
  for (const f of walk(path.join(P, 'ticket-tester'))) {
    const t = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(t, /AC-n\.k|derived rows?\b|Derived rows/i, path.relative(CORE, f));
  }
});

test('feature-development: a finding a user would see is a choice at validation, never a status', T, () => {
  const s = read('feature-development', 'SKILL.md');
  const v = s.slice(s.indexOf('## Validate'), s.indexOf('## Tests'));
  assert.match(v, /a finding left open that a user would see/);
});
