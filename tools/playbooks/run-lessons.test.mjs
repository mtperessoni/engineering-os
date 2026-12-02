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
  assert.match(s2, /park[^\n]*run note[^\n]*--result partial/i);
});

test('a review fix that keeps the regression test\'s assertions needs no new red at the base, and no second base tree', T, () => {
  for (const [file, text] of [['p5-review.md', read('bug-resolution', 'references', 'phases', 'p5-review.md')], ['fix-brief.md', read('bug-resolution', 'assets', 'fix-brief.md')]]) {
    assert.match(text, /keeps? its assertions[^\n]*no new red/i, file);
    assert.match(text, /never a second/i, file);
  }
});

test('a fidelity question opens with the owner\'s own criterion before the item rows', T, () => {
  const p1 = read('bug-resolution', 'references', 'phases', 'p1-reproduce.md');
  assert.match(p1, /same error text, stack and screen as the ticket[^\n]*yes or no/i);
});

test('an item that says behaviour stays unchanged is proved at the base and at HEAD, planned on the go-ahead, never by reading', T, () => {
  const ac = read('_shared', 'ac-verify.md');
  assert.match(ac, /unchanged[^\n]*passes at the base and at HEAD/i);
  assert.match(ac, /unchanged[^\n]*never `read`/i);
});
