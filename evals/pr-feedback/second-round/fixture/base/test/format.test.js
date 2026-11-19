import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, formatMoney } from '../src/lib/format.js';

test('dates are UTC calendar days', () => {
  assert.equal(formatDate(new Date('2026-11-19T23:30:00Z')), '2026-11-19');
});

test('money is cents with a decimal comma', () => {
  assert.equal(formatMoney(123456), '1234,56');
});
