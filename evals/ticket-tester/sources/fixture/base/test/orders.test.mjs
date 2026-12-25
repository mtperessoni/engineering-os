import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORDERS } from '../lib/data.mjs';
import { byStatus, labelOf } from '../lib/orders.mjs';

test('byStatus keeps the orders of that status', () => {
  assert.deepEqual(byStatus(ORDERS, 'paid').map((o) => o.id), [1001, 1003, 1005]);
});

test('byStatus with no status keeps every order', () => {
  assert.equal(byStatus(ORDERS, null).length, 5);
});

test('labelOf names each status', () => {
  assert.equal(labelOf('paid'), 'Paid');
  assert.equal(labelOf('refunded'), 'Refunded');
});
