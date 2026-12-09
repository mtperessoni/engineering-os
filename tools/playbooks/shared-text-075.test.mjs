// Plan 075: the text of playbooks/_shared that short changes read. Each test pins an intent, offline and read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const shared = (name) => fs.readFileSync(path.join(CORE, 'playbooks', '_shared', name), 'utf8');

// Slice 4: no re-proof of a proven criterion; the equalities that let an earlier result stand have one home.
test('QA cites a criterion the matrix already confirms, and its brief carries the already-proven rows', T, () => {
  assert.match(shared('qa.md'), /A criterion the brief lists as already proven[^\n]*cited with its row, never re-proved/);
  assert.match(shared('qa-brief.md'), /\*\*Already proven\*\*: \{the AC-matrix rows confirmed at this HEAD by their method, the served tree included/);
});

test('only ac-verify states the equalities of an earlier result; workspace and qa cite it', T, () => {
  const av = shared('ac-verify.md');
  assert.match(av, /\*\*An earlier result stands\*\*[^\n]*git diff --no-index[^\n]*git diff <that commit> <this base> -- <the changed files>/);
  for (const f of ['workspace.md', 'qa.md']) {
    const t = shared(f);
    assert.match(t, /`shared\/ac-verify\.md` §3/, `${f} cites the equalities`);
    assert.doesNotMatch(t, /git diff --no-index|git diff <that commit>/, `${f} does not restate them`);
  }
  assert.doesNotMatch(shared('qa.md'), /At another base it reuses only/);
});

test('knowledge is looked up at the mapping step and again when a check fails unexpectedly', T, () => {
  const k = shared('knowledge.md');
  assert.match(k, /again when a check fails for a reason the run did not expect/);
  assert.doesNotMatch(k, /first human sheet/);
  assert.doesNotMatch(shared('sheets.md'), /first human sheet, look up/);
  assert.doesNotMatch(shared('INDEX.md') + shared('run-contract.md'), /before the first human sheet when no step/);
});
