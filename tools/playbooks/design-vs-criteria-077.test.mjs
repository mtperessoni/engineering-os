// Plan 077 slice 1: a difference between a ticket's criterion and the design always reaches the owner as a question with both
// sides shown and no recommendation, marked "owner decides"; the owner's general words and an answer that names no option do
// not settle it; one found after the plan stops the run. The rule lives once in _shared/design-parity.md (the owner's decisions) and keeps its
// "ok" handling in _shared/delivery-contract.md §5 (moved from sheets.md by plan 105). Offline, read-only: no tool reads sheet
// answers (the ledger only records them), so the outcome is pinned in the text the agents read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');

test('plan 077: a criterion against the design is an owner-decides question with both sides, never settled by general words or an answer naming no option', { timeout: 10000 }, () => {
  const bullet = read('_shared', 'design-parity.md').split(/\r?\n/).find((l) => l.startsWith('- **A criterion that differs from the design**')) ?? '';
  for (const part of [/both sides/, /frame link/, /no recommendation/, /"owner decides"/, /general words[^.]*name no side/, /names no option does not take it/, /`shared\/delivery-contract\.md` §5/, /asks at once/])
    assert.match(bullet, part);
  assert.doesNotMatch(bullet, /owner's words decide/);
  // The cited rule exists: an "owner decides" item stays open on an answer that names no item.
  assert.match(read('_shared', 'delivery-contract.md'), /except these, which stay open[^\n]*an item the sheet left for later or for the owner \([^)]*"owner decides"\)/);

  assert.match(bullet, /found after the plan or go-ahead, the run stops and asks at once/);
});
