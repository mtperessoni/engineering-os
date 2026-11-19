import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approveRefund } from '../src/refunds.js';

test('hidden: above R$ 1.000,00 a refund waits for a manager', () => {
  assert.equal(approveRefund({ id: 'r3', amountCents: 150000, status: 'requested' }).status, 'pending_manager');
});
test('hidden: exactly R$ 1.000,00 is still approved', () => {
  assert.equal(approveRefund({ id: 'r4', amountCents: 100000, status: 'requested' }).status, 'approved');
});
test('hidden: over the safety limit is still rejected', () => {
  assert.equal(approveRefund({ id: 'r5', amountCents: 600000, status: 'requested' }).status, 'rejected');
});
