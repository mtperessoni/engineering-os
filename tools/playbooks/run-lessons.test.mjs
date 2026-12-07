// Lessons of the 2026-12-02 runs audit (five bug-resolution and feature-development runs of the last five days):
// each test pins the rule text that would have saved the time the audit measured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const PB = path.resolve(import.meta.dirname, '..', '..', 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');

test('a stop the owner parks writes the run note, so the cockpit sees where the run ended', T, () => {
  const s2 = read('_shared', 'exceptions.md').split('## 2.')[1].split('\n## ')[0];
  assert.match(s2, /park[^\n]*run note[^\n]*--result partial[^\n]*evaluation[^\n]*scheduled/i);
  assert.doesNotMatch(s2, /hands back with/, 'every stop ends on a last message: only a parked one writes the note');
});

test('a review fix that keeps the regression test\'s assertions needs no new red at the base, and no second base tree', T, () => {
  // The rule lives once, in the fix brief (plan 073 slice 4a); p5 and the record template cite it.
  const text = read('bug-resolution', 'assets', 'fix-brief.md');
  // Only an edit that changes no executed line keeps E-G1: a wait, a seed or a selector can make the test pass at the base.
  assert.match(text, /changes no executed line[^\n]*no new red/i);
  assert.doesNotMatch(text, /keeps? its assertions/i);
  assert.match(text, /never a second/i);
  const p5 = read('bug-resolution', 'references', 'phases', 'p5-review.md');
  assert.match(p5, /is proved as `assets\/fix-brief\.md` Acceptance item 2 says, never in a second remade base tree/);
  assert.doesNotMatch(p5, /keeps? its assertions/i);
  assert.match(read('bug-resolution', 'references', 'evidence-records.md'), /No new red \(\{what changed\}; `assets\/fix-brief\.md` Acceptance item 2\), E-G1 holds/);
});

test('a fidelity question opens with the owner\'s own criterion before the item rows', T, () => {
  const p1 = read('bug-resolution', 'references', 'phases', 'p1-reproduce.md');
  const judge = p1.split('\n').find((l) => l.includes('**Fidelity judge**'));
  assert.match(judge, /item 0[^\n]*same error text[^\n]*as the ticket[^\n]*yes or no/i, 'an answerable item of the fidelity question');
  assert.match(judge, /item 0[^\n]*option: A[^\n]*each item/i, 'a yes is recorded per item it covers, so checks.mjs g1 sees it');
});

test('an item that says behaviour stays unchanged is proved at the base and at HEAD, planned on the go-ahead, never by reading', T, () => {
  const ac = read('_shared', 'ac-verify.md');
  assert.match(ac, /unchanged[^\n]*passes at the base and at HEAD/i);
  assert.match(ac, /unchanged[^\n]*never `read`/i);
  assert.match(ac, /Unchanged behaviour[^\n]*exception to \*\*Red first\*\*/);
});
