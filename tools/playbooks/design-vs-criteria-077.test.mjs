// Plan 077 slice 1: a difference between a ticket's criterion and the design always reaches the owner as a question with both
// sides shown and no recommendation, marked "owner decides"; the owner's general words and an answer that names no option do
// not settle it; one found after the plan stops the run. The rule lives once in _shared/design-parity.md §1 and keeps its
// "ok" handling in _shared/sheets.md §5a; each of the three playbooks cites it. Offline, read-only: no tool reads sheet
// answers (the ledger only records them), so the outcome is pinned in the text the agents read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');

test('plan 077: a criterion against the design is an owner-decides question with both sides, never settled by general words or an answer naming no option', { timeout: 10000 }, () => {
  const bullet = read('_shared', 'design-parity.md').split(/\r?\n/).find((l) => l.startsWith('- **The criteria against the design**')) ?? '';
  for (const part of [/both sides/, /frame link or capture path/, /no recommendation/, /"owner decides"/, /general words[^.]*never settle/, /names no option[^.]*does not take it/, /`shared\/sheets\.md` §5a/, /asks at once|asked at once/])
    assert.match(bullet, part);
  assert.doesNotMatch(bullet, /owner's words decide/);
  // The cited rule exists: an "owner decides" item stays open on an answer that names no item.
  assert.match(read('_shared', 'sheets.md'), /except an item the sheet itself left for later or for the owner \([^)]*"owner decides"\): that item stays open/);

  const cite = /shared\/design-parity\.md` §1/;
  // The sheet templates the owner reads carry the item with both sides and no recommendation.
  const places = {
    'feature-development plan slot': read('feature-development', 'assets', 'plan.md'),
    'bug-resolution go-ahead item 8': read('bug-resolution', 'assets', 'go-ahead.md'),
    'ticket-tester layout.md': read('ticket-tester', 'references', 'layout.md'),
  };
  for (const [name, text] of Object.entries(places)) {
    const line = text.split(/\r?\n/).find((l) => /owner decides/i.test(l) && cite.test(l) && /criterion/i.test(l)) ?? '';
    assert.ok(line, `${name}: a line cites design-parity.md §1 with "owner decides"`);
    assert.match(line, /both sides|criterion says/, `${name}: both sides`);
    assert.doesNotMatch(line, /with its recommendation|Default [A-Z]:/i, `${name}: no recommendation on the item`);
  }
  // Plan 078: each SKILL.md cites the rule once, under Stops, where the run asks it: on the first sheet or at once later.
  for (const pb of ['feature-development', 'bug-resolution', 'ticket-tester']) {
    const s = read(pb, 'SKILL.md');
    assert.equal(s.split(/\r?\n/).filter((l) => cite.test(l)).length, 1, `${pb}: the rule is cited once`);
    const stops = s.split('\n## Stops')[1].split('\n## ')[0];
    assert.match(stops.split(/\r?\n/).find((l) => cite.test(l)) ?? '', /criterion that differs from the design[^\n]*at once/, `${pb}: the cite is under Stops, asked at once when found later`);
  }
  // An item the owner decides is not taken by "ok" on the go-ahead sheet either.
  assert.match(places['bug-resolution go-ahead item 8'], /"ok" leaves items 0, 5[^\n]*8 \(a criterion against the design/);
});
