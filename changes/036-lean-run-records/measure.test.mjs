// Offline test beside measure.mjs: its run-folder path pattern matches both run-name shapes (plan 070 renamed the folders).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUN_FILE } from './run-path.mjs';

test('a file in a run folder is matched by the old -r<N> name and the new <yyyymmdd>-<4 hex> name', () => {
  for (const f of [
    'C:/V/projects/a/tickets/T-1/runs/bug-resolution-r2/evidence/x.md',
    'C:/V/projects/a/tickets/T-1/runs/bug-resolution-20261210-ab12/evidence/x.md',
    'C:/V/projects/a/tickets/T-1/runs/ticket-tester-20261101-09fe/sheets/plan.md',
  ]) assert.match(f, RUN_FILE, f);
});

test('a path outside a run folder, or a folder that is neither shape, is not matched', () => {
  for (const f of [
    'C:/V/projects/a/tickets/T-1/runs/bug-resolution/x.md',
    'C:/V/projects/a/tickets/T-1/runs/bug-resolution-2026121-ab12/x.md',
    'C:/V/projects/a/tickets/T-1/runs/bug-resolution-20261210-xyz1/x.md',
    'C:/V/projects/a/tickets/T-1/notes/bug-resolution-r2/x.md',
    'C:/app/src/runs-20261210-ab12.ts',
  ]) assert.doesNotMatch(f, RUN_FILE, f);
});
