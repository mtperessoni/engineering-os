import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subtotal } from '../src/pricing.js';

test('subtotal sums price times quantity in cents', () => {
  assert.equal(subtotal({ items: [{ priceCents: 1250, qty: 2 }, { priceCents: 99, qty: 1 }] }), 2599);
});
