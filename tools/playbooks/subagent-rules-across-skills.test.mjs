// The type each pr-review dispatch names, and the edits its parallel reader may not make. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');
const review = (...p) => read('pr-review', ...p);

// Plan 078: a guard, not a sentence: the fresh refuter is the read-only reviewer type, and the parallel reader's brief forbids edits.
test('pr-review: the refuter is the read-only reviewer type; the reader brief forbids repository edits', T, () => {
  assert.match(review('references', 'finding-and-refuting.md'), /refuter[^\n]*`eos-reviewer`/);
  assert.match(review('assets', 'reader-brief.md'), /Do not edit any tracked file/);
});
