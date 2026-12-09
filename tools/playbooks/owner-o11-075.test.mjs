// Plan 075, owner decision O11 (the owner's instruction of 2026-12-09). Offline, read-only text pins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10_000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const pb = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');


// O11: open questions are a list of defaults; every question stays, none is a silent default.
test('O11: the plan, go-ahead and pre-flight sheets list each question with its default and a one-line reason', T, () => {
  const plan = pb('feature-development', 'assets', 'plan.md');
  assert.match(plan, /\*\*Open questions\*\* \(a list of defaults: [^)]*only the numbers you change/);
  assert.match(plan, /Default A: \{one-line reason\}/);
  assert.match(plan, /\(owner decides\)/, 'a question the owner decides keeps no default');
  const g = pb('bug-resolution', 'assets', 'go-ahead.md');
  assert.match(g, /Choices, as defaults \(each item names its default and a one-line reason; answer only the numbers you change\)/);
  assert.match(g, /Default \{letter\}: \{one-line reason\}/);
  assert.match(g, /^4\. Acceptance criteria/m, 'no item is removed');
  const p1 = pb('bug-resolution', 'references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /numbered question as a list of defaults/);
  const h = pb('_shared', 'hyper.md');
  assert.match(h, /an open question of a plan or a go-ahead sheet/);
});
