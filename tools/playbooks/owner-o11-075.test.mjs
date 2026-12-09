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
  assert.match(plan, /\*\*Open questions\*\* \(a list of defaults, each with a one-line reason: [^)]*only the numbers you change/);
  assert.match(plan, /Default A: \{one-line reason\}/);
  assert.match(plan, /\(owner decides\)/, 'a question the owner decides keeps no default');
  const g = pb('bug-resolution', 'assets', 'go-ahead.md');
  assert.match(g, /Choices, as defaults \(answer only the numbers you change\)/);
  assert.match(g, /Default \{letter\}: \{one-line reason\}/);
  assert.match(g, /^4\. Acceptance criteria/m, 'no item is removed');
  const p1 = pb('bug-resolution', 'references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /numbered question, with a default where the maps give one/);
  assert.match(p1, /a missing credential and a fidelity item have none, and still stop/);
  assert.doesNotMatch(p1, /as a list of defaults/);
  const gh = pb('bug-resolution', 'assets', 'go-ahead.md');
  assert.match(gh, /"ok" leaves items 0, 5 \(a safety net, \[R-SAFE-01\]\) and 6, when present, unanswered/);
  for (const n of [1, 2, 3, 4, 7]) assert.match(gh, new RegExp(`^${n}\\. [^\\n]*Default \\{letter\\}: \\{reason\\}$`, 'm'), `item ${n} has its Default slot`);
  for (const n of [0, 5, 6]) assert.doesNotMatch(gh, new RegExp(`^${n}\\. [^\\n]*Default \\{letter\\}`, 'm'), `item ${n} is the owner's`);
  const h = pb('_shared', 'hyper.md');
  assert.match(h, /an open question of a plan or a go-ahead sheet/);
});
