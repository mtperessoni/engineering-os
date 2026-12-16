// Plan 075, owner decision O6 (the owner's instruction of 2026-12-09). Offline, read-only text pins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10_000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const pb = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');


// O6: a stable adjacent spec passes once; the regression of the AC it exists for keeps its own count.
// Plan 097 D2 supersedes O6's fixed N: the count is the tests contract's T-B2 (working-defaults §8), which the files point to.
test('O6: green last is written once, in ac-verify §1a, and cited from ticket-tester and bug-resolution', T, () => {
  const a = pb('_shared', 'ac-verify.md');
  const green = a.split('\n').find((l) => l.startsWith('- **Green last**')) ?? '';
  assert.match(green, /every spec that proves a criterion of the ticket or of the change passes once, in the final batch at HEAD/);
  const row = a.split('\n').find((l) => l.startsWith('| `regression N/N` |')) ?? '';
  assert.match(row, /T-B2/, 'the regression row points to the tests contract for its runs');
  const v = pb('bug-resolution', 'references', 'go-ahead-to-finish.md'); // plan 085 S4: moved from p6-verify.md
  assert.match(v, /AC-1 is the ticket's expected behaviour, proved by `regression N\/N`/, 'the regression of the bug keeps its row');
  assert.match(pb('bug-resolution', 'references', 'reproduction.md'), /T-B2/);
});
