// Plan 075: the text of ticket-tester, pr-review, run-audit and the other short playbooks. Each test pins an intent, offline and read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const pb = (...p) => fs.readFileSync(path.join(CORE, 'playbooks', ...p), 'utf8');

// Slice 5: what the owner reads.
test('the ticket-tester final sheet opens with whether the ticket can move on, and each finding carries its attribution', T, () => {
  const sheet = pb('ticket-tester', 'assets', 'final-sheet.md');
  const slots = sheet.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  assert.match(slots[0], /^Can the ticket move on: \{yes \| no, because/);
  assert.match(sheet, /A defect: \{real \| not shown\}; the change causes it: \{caused \| already there\}; fix recommended:/);
  const step = pb('ticket-tester', 'references', 'phases', 'p5-verdict.md');
  assert.match(step, /Its first slot says whether the ticket can move on; each finding says whether it is a defect, whether the change causes it[^\n]*and the fix recommended, and the recommendation follows that attribution/);
});

test('the outside-the-project slot is written only with an item, in the ticket-tester and pr-review templates', T, () => {
  for (const f of [['ticket-tester', 'assets', 'final-sheet.md'], ['pr-review', 'assets', 'review-sheet.md']]) {
    assert.match(pb(...f), /\{Only with an item\} Outside the project:/, f.join('/'));
    assert.doesNotMatch(pb(...f), /Outside the project:[^\n]*\| none\}/, f.join('/'));
  }
  for (const f of [['ticket-tester', 'references', 'example-final-sheet.md'], ['pr-review', 'references', 'example-review-sheet.md']]) {
    assert.doesNotMatch(pb(...f), /^- Outside the project: none/m, f.join('/'));
  }
});

test('the reader brief cites the redaction list, and the audit sheet states the judges\' unknown checks as one Facts line', T, () => {
  assert.match(pb('pr-review', 'assets', 'reader-brief.md'), /shared\/redaction\.md/);
  assert.doesNotMatch(pb('pr-review', 'assets', 'reader-brief.md'), /run-contract\.md §4a/);
  const p3 = pb('run-audit', 'references', 'phases', 'p3-sheet.md');
  assert.match(p3, /are one Facts line: their count and where they are \(the verdict files\), not a list/);
  assert.doesNotMatch(pb('run-audit', 'assets', 'findings-sheet.md'), /^## Owner checks/m);
});

// Slice 8: an entry phase reads the contract parts it uses, never the whole file.
test('the entry phase of ticket-tester, pr-review and doc-audit reads named contract parts, not the whole contract', T, () => {
  for (const name of ['ticket-tester', 'pr-review', 'doc-audit']) {
    const row = pb(name, 'SKILL.md').split('\n').find((l) => /^\| S0 /.test(l));
    const reads = [...row.matchAll(/`shared\/run-contract\.md(?: §(\d+))?`/g)].map((m) => m[1] ?? 'whole');
    assert.deepEqual(reads, ['1', '2', '4', '6', '8', '9'], name);
    assert.match(row, /\(and its intro and "Before the first sheet"\)/, name);
  }
});
