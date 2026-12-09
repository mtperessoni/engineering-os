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
  assert.match(green, /An existing spec passes once only with a stable record \(an earlier result that stands, §3, at an equivalent commit\): the spec of an adjacent row, or a dev run's spec on a criterion row whose record is its N of N at that commit/);
  assert.match(green, /no such record/);
  // The three places agree: §1a counts, §3 says "not rerun at the commit it names", the dev run's proof cites §1a.
  assert.match(a, /cited as `reused: <run> <evidence ID>`, not rerun at a base it names \(the subject commit still gets §1a's one run\)/);
  assert.doesNotMatch(a, /not rerun at the commit it names/, 'the named commit may be the subject: only a base is not rerun');
  assert.doesNotMatch(a, /`reused: <run> <evidence ID>`, never rerun/);
  assert.match(pb('ticket-tester', 'references', 'checks-and-proofs.md'), /the spec is stable, and `shared\/ac-verify\.md` §1a counts its runs/);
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
