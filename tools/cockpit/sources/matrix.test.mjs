// Tests for a run's acceptance matrix (plan 032 slice 3): its columns differ per playbook, so it is read by its header.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMatrix } from './runs.mjs';

const T = { timeout: 5000 };

test('a matrix with a Kind column (ticket-tester) counts right', T, () => {
  const rows = parseMatrix(`# AC matrix

Some prose with | a pipe.

| ID | Kind | Expected | Method | Evidence | Status | Note |
|---|---|---|---|---|---|---|
| AC-1.1 | ticket | Listed first | e2e | E-1 | confirmed | |
| AC-1.2 | derived | Blocks access | unit | E-2 | probable: no identity without it | |
| AC-p | parity | Same frame | capture | E-3 | carried: accepted in r2 | |
| AC-2 | ticket | Never ran | - | - | not run: X-ENV | |
| AC-3 | ticket | Fails | e2e | E-4 | unmet | F1 |
`);
  assert.deepEqual(rows.map((r) => [r.id, r.kind, r.status]), [['AC-1.1', 'ticket', 'confirmed'], ['AC-1.2', 'derived', 'probable'], ['AC-p', 'parity', 'other'], ['AC-2', 'ticket', 'not_run'], ['AC-3', 'ticket', 'unmet']]);
  assert.equal(rows[0].expected, 'Listed first');
});

test('a matrix with no Kind column (bug-resolution) counts right: reading by position would take the wrong column', T, () => {
  const rows = parseMatrix(`| ID | Expected | Method | Evidence | Status | D-rows | Note |
|---|---|---|---|---|---|---|
| AC-1 | The fix works | regression 3/3 | E-S17 | confirmed | | |
| AC-r1 | Nothing else moved | unit | E-S20 | confirmed | | |
| AC-3 | The app shows it | read | E-3 | probable: manual check pending | | QA |
`);
  assert.deepEqual(rows.map((r) => [r.id, r.kind, r.status]), [['AC-1', 'ticket', 'confirmed'], ['AC-r1', 'adjacent', 'confirmed'], ['AC-3', 'ticket', 'probable']]);
  assert.equal(rows[2].expected, 'The app shows it');
});

test('with no Kind column the id says what it is; a Kind is read whatever its case', T, () => {
  const kinds = parseMatrix('| ID | Status |\n|---|---|\n| AC-1 | confirmed |\n| AC-1.2 | confirmed |\n| AC-r1 | confirmed |\n| AC-p | confirmed |\n').map((r) => r.kind);
  assert.deepEqual(kinds, ['ticket', 'derived', 'adjacent', 'adjacent']);
  assert.equal(parseMatrix('| ID | Kind | Status |\n|---|---|---|\n| AC-1 | Derived | confirmed |\n')[0].kind, 'derived');
});

test('a pipe escaped in a cell stays in it, and a second table is not read under the first header', T, () => {
  const rows = parseMatrix('| ID | Expected | Status |\n|---|---|---|\n| AC-1 | a \\| b | confirmed |\n\nLater:\n\n| Other | ID |\n|---|---|\n| AC-1 | x |\n');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'confirmed');
});

test('a file with no matrix table gives no criteria', T, () => {
  assert.deepEqual(parseMatrix('# Nothing here\n\n| A | B |\n|---|---|\n| 1 | 2 |\n'), []);
  assert.deepEqual(parseMatrix(''), []);
});
