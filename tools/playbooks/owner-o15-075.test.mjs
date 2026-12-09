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
  assert.match(s, /On request: the calibration sample, the owner checks/);
  assert.match(s, /The first read of three runs is offered on the scope line at the start, before any code or category is shown, not here/, 'M3: offered before any category is shown');
  const s0 = pb('run-audit', 'references', 'phases', 's0-start.md');
  assert.match(s0, /the first read of three runs is built only if the owner asks, before any code or category is shown \(none is not a failed gate\)/);
  assert.doesNotMatch(p3, /each owner check or sample pair he asked for/);
  assert.match(p3, /each owner check or sample pair the owner asked for/, 'neutral wording in G3.1');
  const h = pb('_shared', 'hyper.md');
  assert.match(h, /first read, the owner checks and the calibration sample are built only on the owner's request/);
  const std = fs.readFileSync(path.join(CORE, 'docs', 'standards', 'evaluation', 'eval-driven-development.md'), 'utf8');
  // The standard keeps the calibration itself (the owner labels a sample before seeing the judge's verdict); what is opt-in is
  // building a sample on each audit, which the findings sheet and p3-sheet say.
  assert.match(std, /The owner labels pass or fail for the judge's one criterion on real outputs[^\n]*before seeing the judge's verdict/);
  assert.match(std, /Each audit's owner sample \(§3\) is also an agreement check/);
});
