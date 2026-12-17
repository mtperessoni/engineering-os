import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare } from './compare.mjs';

const row = (arm, kase, pass, min, tok, calls) => ({ arm, case: `e2e-parity-${kase}`, pass, time_ms: min * 60000, tokens: { total: tok }, tool_calls: { total: calls } });

test('parity met: playbook within 15% of plain and 25% under base, all passing', () => {
  const rows = [1, 2, 3].flatMap(() => [row('new', 'playbook-bug', true, 30, 10e6, 100), row('new', 'plain-bug', true, 28, 9e6, 95), row('base', 'playbook-bug', true, 90, 30e6, 300)]);
  const r = compare(rows, { base: 'base', next: 'new' });
  assert.equal(r.parity, true);
  assert.equal(r.gain, true);
  assert.equal(r.outcome, true);
  assert.equal(r.verdict, 'met');
});

test('parity not met when the playbook arm is slower than plain by more than 15%', () => {
  const rows = [1, 2, 3].flatMap(() => [row('new', 'playbook-bug', true, 40, 10e6, 100), row('new', 'plain-bug', true, 30, 9e6, 95), row('base', 'playbook-bug', true, 90, 30e6, 300)]);
  const r = compare(rows, { base: 'base', next: 'new' });
  assert.equal(r.parity, false);
  assert.equal(r.verdict, 'not met');
});

test('a failed playbook trial fails the outcome even when it is fast', () => {
  const rows = [row('new', 'playbook-bug', false, 10, 1e6, 10), row('new', 'playbook-bug', true, 28, 9e6, 90), row('new', 'playbook-bug', true, 28, 9e6, 90), row('new', 'plain-bug', true, 28, 9e6, 95), row('base', 'playbook-bug', true, 90, 30e6, 300)];
  const r = compare(rows, { base: 'base', next: 'new' });
  assert.equal(r.outcome, false);
  assert.equal(r.verdict, 'not met');
});

test('a missing cell is inconclusive, never met', () => {
  const r = compare([row('new', 'playbook-bug', true, 30, 1, 1)], { base: 'base', next: 'new' });
  assert.equal(r.verdict, 'inconclusive');
});

test('a slow failed or errored reference trial never moves its median', () => {
  const rows = [
    ...[1, 2, 3].map(() => row('new', 'playbook-bug', true, 30, 1, 100)),
    row('new', 'plain-bug', true, 28, 1, 95), row('new', 'plain-bug', true, 28, 1, 95), { ...row('new', 'plain-bug', false, 120, 1, 400), capped: 'time' },
    row('base', 'playbook-bug', true, 35, 1, 110), row('base', 'playbook-bug', true, 35, 1, 110), { ...row('base', 'playbook-bug', null, 0, 0, 0), error: 'harness' },
  ];
  const r = compare(rows, { base: 'base', next: 'new' });
  assert.equal(r.cells.plain.min, 28);
  assert.equal(r.cells.base.min, 35);
  assert.equal(r.gain, false);
  assert.equal(r.verdict, 'not met');
});

test('a reference with fewer than 2 valid trials is inconclusive', () => {
  const rows = [...[1, 2, 3].map(() => row('new', 'playbook-bug', true, 30, 1, 100)), row('new', 'plain-bug', true, 28, 1, 95), row('new', 'plain-bug', false, 28, 1, 95), row('base', 'playbook-bug', true, 90, 1, 300), row('base', 'playbook-bug', true, 90, 1, 300)];
  assert.equal(compare(rows, { base: 'base', next: 'new' }).verdict, 'inconclusive');
});
