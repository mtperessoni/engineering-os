// Tests for the hyper mode's records (plan 042 slice 3, playbooks/_shared/hyper.md §2): an answer the mode writes is
// standing, so the run clock and the cockpit never read it as the owner's own reply. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkEntry } from './ledger.mjs';

const T = { timeout: 5000 };
const V = '--hyper ABC-1';

test('the mode line must be standing', T, () => {
  assert.deepEqual(checkEntry('answer', { sheet: 'hyper', item: 'mode', verbatim: V, standing: true }), []);
  assert.match(checkEntry('answer', { sheet: 'hyper', item: 'mode', verbatim: V }).join('\n'), /hyper mode line must have standing: true/);
});

test('an assumed decision must be standing and name the option taken', T, () => {
  assert.deepEqual(checkEntry('answer', { sheet: 'plan', item: 3, verbatim: V, standing: true, assumed: true, option: 'A' }), []);
  assert.match(checkEntry('answer', { sheet: 'plan', item: 3, verbatim: V, assumed: true, option: 'A' }).join('\n'), /assumed: true needs standing: true/);
  assert.match(checkEntry('answer', { sheet: 'plan', item: 3, verbatim: V, standing: true, assumed: true }).join('\n'), /assumed: true needs the option taken/);
});

test('a revoke and an ordinary answer are untouched', T, () => {
  assert.deepEqual(checkEntry('answer', { sheet: 'hyper', item: 'revoked', verbatim: 'pare' }), []);
  assert.deepEqual(checkEntry('answer', { sheet: 'go-ahead', item: 1, verbatim: '1A' }), []);
});
