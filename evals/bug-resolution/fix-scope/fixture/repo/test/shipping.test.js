import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shippingFee } from '../src/shipping.js';

test('shipping is free from 50.00', () => {
  assert.equal(shippingFee(50, 3), 0);
});

test('shipping below 50.00 is the flat fee plus a per-item charge', () => {
  assert.equal(shippingFee(20, 2), 5.9);
});
