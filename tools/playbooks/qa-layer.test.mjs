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

test('a proof that could not fail is probable, and an unstated expectation is a question', T, () => {
  const qa = read('_shared', 'qa.md');
  assert.match(qa, /observes the effect a user would see/);
  assert.match(qa, /could not show a failure[^\n]*is `probable`/);
});

test('the hunt is balanced, the judge is deep and reads the code, and the main thread does not re-judge', T, () => {
  const judge = read('_shared', 'qa-judge-brief.md');
  assert.match(judge, /read-only subagent of type `eos-reviewer`/);
  assert.match(read('_shared', 'qa.md'), /The main thread records them and does not re-judge/);
});

test('attribution needs evidence about the base, and any caused Critical or High fails the gate', T, () => {
  const qa = read('_shared', 'qa.md');
  assert.match(qa, /is rerun from its steps at the base/);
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
  const br = read('bug-resolution', 'references', 'go-ahead-to-finish.md'); // plan 085 S4: moved from p6-verify.md
  assert.match(br, /no Critical or High the change causes left open by the judge/);
});

test('feature-development: a finding a user would see is a choice at validation, never a status', T, () => {
  const s = read('feature-development', 'SKILL.md');
  const v = s.split(/\r?\n/).find((l) => l.startsWith('- **Validate (G-VALIDATE)**')) ?? '';
  assert.ok(v.length > 0, 'the Stops hold the validation stop');
  assert.match(v, /a finding left open that a user would see/);
});
