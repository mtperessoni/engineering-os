// Plan 075, owner decision O15 (the owner's instruction of 2026-12-09). Offline, read-only text pins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10_000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const pb = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');


// O15: the first read, the calibration sample and the owner checks exist only when the owner asks for them.
test('O15: run-audit builds its first read, calibration sample and owner checks only on request', T, () => {
  const p3 = pb('run-audit', 'references', 'phases', 'p3-sheet.md');
  assert.match(p3, /first read, the calibration sample and the owner checks are built only when the owner asks for them/);
  assert.doesNotMatch(p3, /It is an offer, not a gate/);
  assert.match(p3, /`sheet: first-read`/);
  assert.match(p3, /not requested/);
  const s = pb('run-audit', 'assets', 'findings-sheet.md');
  assert.doesNotMatch(s, /^## Calibration sample/m);
  assert.match(s, /On request: the first read of three runs, the calibration sample, the owner checks/);
  const h = pb('_shared', 'hyper.md');
  assert.match(h, /first read, the owner checks and the calibration sample are built only on the owner's request/);
  const std = fs.readFileSync(path.join(CORE, 'docs', 'standards', 'evaluation', 'eval-driven-development.md'), 'utf8');
  assert.match(std, /calibrat/i, 'the standard keeps its calibration, opt-in');
});
