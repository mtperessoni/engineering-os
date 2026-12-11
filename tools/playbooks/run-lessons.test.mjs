// Lessons of the 2026-12-02 runs audit (five bug-resolution and feature-development runs of the last five days):
// each test pins the rule text that would have saved the time the audit measured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const PB = path.resolve(import.meta.dirname, '..', '..', 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');

test('a review fix that keeps the regression test\'s assertions needs no new red at the base, and no second base tree', T, () => {
  // The rule lives once, in the fix brief (plan 073 slice 4a); p5 and the record template cite it.
  const text = read('bug-resolution', 'assets', 'fix-brief.md');
  // Only an edit that changes no executed line keeps E-G1: a wait, a seed or a selector can make the test pass at the base.
  assert.match(text, /changes no executed line[^\n]*no new red/i);
  assert.doesNotMatch(text, /keeps? its assertions/i);
  assert.match(text, /never a second/i);
  const p5 = read('bug-resolution', 'references', 'go-ahead-to-finish.md'); // plan 085 S4: the review moved from p5-review.md
  assert.match(p5, /is proved as `assets\/fix-brief\.md` Acceptance item 2 says, never in a second remade base tree/);
  assert.doesNotMatch(p5, /keeps? its assertions/i);
  // Plan 077 slice 4: the record holds only the `Promoted:` line; the red and green rows are the verify block's, and the rerun line goes to the evidence line.
  const rec = read('bug-resolution', 'references', 'evidence-records.md');
  assert.match(rec, /The `Promoted:` line is the only content/);
  assert.doesNotMatch(rec, /Red at the base again/);
  assert.match(read('bug-resolution', 'assets', 'fix-brief.md'), /rerun line in the `E-S17` evidence line's claim/);
});

test('an item that says behaviour stays unchanged is proved at the base and at HEAD, planned on the go-ahead, never by reading', T, () => {
  const ac = read('_shared', 'ac-verify.md');
  assert.match(ac, /unchanged[^\n]*passes at the base and at HEAD/i);
  assert.match(ac, /unchanged[^\n]*never `read`/i);
  assert.match(ac, /Unchanged behaviour[^\n]*exception to \*\*Red first\*\*/);
});
