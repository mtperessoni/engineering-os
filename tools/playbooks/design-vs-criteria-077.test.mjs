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
  for (const part of [/both sides/, /frame link or capture path/, /no recommendation/, /"owner decides"/, /general words[^.]*do not settle it, because they name no side/, /names no option[^.]*does not take it/, /`shared\/sheets\.md` §5a/, /asks at once|asked at once/])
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
  // Plan 078: the routing (which sheet, at once when found later) lives in §1 only; each SKILL.md cites it once, under Stops.
  assert.match(bullet, /the plan sheet's open questions \(feature-development\), the go-ahead sheet's item 8 \(bug-resolution\), a D-row question \(ticket-tester\)/);
  assert.match(bullet, /Found after the plan or go-ahead[^.]*the run stops and asks at once rather than at the ship sheet/);
  for (const pb of ['feature-development', 'bug-resolution', 'ticket-tester']) {
    const s = read(pb, 'SKILL.md');
    assert.equal(s.split(/\r?\n/).filter((l) => cite.test(l)).length, 1, `${pb}: the rule is cited once`);
    const stops = s.split('\n## Stops')[1].split('\n## ')[0];
    assert.match(stops.split(/\r?\n/).find((l) => cite.test(l)) ?? '', /criterion that differs from the design/, `${pb}: the cite is under Stops`);
  }
  // Plan 078: the playbooks cite §1 and never restate it (the general-words and "ok" clauses stay in §1 only).
  for (const [name, text] of Object.entries({ ...places, 'feature-development tests.md': read('feature-development', 'references', 'tests.md'), 'bug-resolution go-ahead-to-finish.md': read('bug-resolution', 'references', 'go-ahead-to-finish.md'), 'ticket-tester checks-and-proofs.md': read('ticket-tester', 'references', 'checks-and-proofs.md') })) {
    assert.match(text, cite, `${name}: cites §1`);
    assert.doesNotMatch(text, /exactly like the design|general words|names no option/, `${name}: the rule is not restated`);
  }
  // An item the owner decides is not taken by "ok" on the go-ahead sheet either.
  assert.match(places['bug-resolution go-ahead item 8'], /"ok" leaves items 0, 5[^\n]*8 \(a criterion against the design/);
});
