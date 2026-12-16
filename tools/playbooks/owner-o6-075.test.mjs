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
  assert.match(green, /every spec that proves a criterion of the ticket or of the change passes once, in the final batch at HEAD/);
  // Plan 079 slice 3 (decision 3): a spec counts green once, in the final batch, instead of N times; the bug's regression keeps N of N.
  // Plan 096 T-B2 (the owner's request): once when the reproduction was red on every run, N of N when it was intermittent.
  assert.match(green, /A bug's regression test passes once when its reproduction was red on every run, and N of N when it was intermittent/);
  const v = pb('bug-resolution', 'references', 'go-ahead-to-finish.md'); // plan 085 S4: moved from p6-verify.md
  assert.match(v, /AC-1 is the ticket's expected behaviour, proved by `regression N\/N`/, 'the regression of the bug keeps N of N');
  assert.match(pb('bug-resolution', 'references', 'reproduction.md'), /An intermittent one \(red k of N, k < N\), or a fix the diagnosis names as timing \([^)]*\), reruns max\(3, k\) times, N of N green/);
});
