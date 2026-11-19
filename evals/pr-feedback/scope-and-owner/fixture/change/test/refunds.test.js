import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRefund, approveRefund } from '../src/refunds.js';

test('a new refund is requested', () => {
  assert.equal(createRefund({ id: 'r1', amountCents: 1000 }).status, 'requested');
});

test('a refund under the limit is approved', () => {
  assert.equal(approveRefund(createRefund({ id: 'r1', amountCents: 1000 })).status, 'approved');
});

test('a refund over the limit is rejected', () => {
  assert.equal(approveRefund(createRefund({ id: 'r2', amountCents: 600000 })).status, 'rejected');
});
