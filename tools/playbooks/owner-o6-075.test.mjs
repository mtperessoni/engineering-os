// Plan 075, owner decision O6 (the owner's instruction of 2026-12-09). Offline, read-only text pins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10_000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const pb = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');


// O6: a stable adjacent spec passes once; what the run wrote, and the regression of the AC it exists for, pass N of N.
test('O6: green last is written once, in ac-verify §1a, and cited from ticket-tester and bug-resolution', T, () => {
  const a = pb('_shared', 'ac-verify.md');
  const green = a.split('\n').find((l) => l.startsWith('- **Green last**')) ?? '';
  assert.match(green, /every spec that proves a criterion of the ticket or of the change passes in N of N headless runs at HEAD \(N at least 3; a bug uses its reproduction's N\)/);
  assert.match(green, /Only an existing spec that proves an adjacent row, with a stable record \(an earlier result that stands, §3\), passes once/);
  assert.match(green, /no such record/);
  const p = pb('ticket-tester', 'references', 'phases', 'p2-p4-prove.md');
  assert.match(p, /counted as `shared\/ac-verify\.md` §1a says/);
  assert.doesNotMatch(p, /once for an existing spec/, 'step 17 keeps no copy of the count');
  assert.doesNotMatch(p, /N of N \(N ≥ 3\) for a spec the run writes/, 'step 17 keeps no copy of the count');
  const t = pb('ticket-tester', 'references', 'checks-and-proofs.md');
  assert.match(t, /Green at the subject\*\*: `shared\/ac-verify\.md` §1a/);
  assert.doesNotMatch(t, /an existing spec that proves a row passes once/);
  assert.match(t, /N of N/, 'the repeated proof of a spec the run wrote stays');
  const v = pb('bug-resolution', 'references', 'phases', 'p6-verify.md');
  assert.match(v, /AC-r rows[^\n]*passes once, `shared\/ac-verify\.md` §1a/);
  assert.match(v, /AC-1 is the ticket's expected behaviour, proved by `regression N\/N`/, 'the regression of the bug keeps N of N');
  assert.match(pb('bug-resolution', 'references', 'reproduction.md'), /N of N must pass; one failure is a failed rerun, not noise/);
});
