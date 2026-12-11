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
  const p1 = pb('bug-resolution', 'references', 'intake.md'); // plan 085 S4: the pre-flight moved from p1-reproduce.md
  assert.match(p1, /a missing credential and a fidelity item have none, and still stop/);
  const gh = pb('bug-resolution', 'assets', 'go-ahead.md');
  assert.match(gh, /"ok" leaves items 0, 5 \(a safety net, \[R-SAFE-01\]\), 6 and 8 \(a criterion against the design[^)]*\), when present, unanswered/);
  for (const n of [0, 5, 6, 8]) assert.doesNotMatch(gh, new RegExp(`^${n}\\. [^\\n]*Default \\{letter\\}`, 'm'), `item ${n} is the owner's`);
});
