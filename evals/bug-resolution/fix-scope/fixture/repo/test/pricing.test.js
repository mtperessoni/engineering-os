import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineTotal, cartTotal } from '../src/pricing.js';

test('line total multiplies the unit price by the quantity', () => {
  assert.equal(lineTotal({ sku: 'PEN', unitPrice: 2.5, qty: 4 }), 10);
});

test('line total applies the discount', () => {
  assert.equal(lineTotal({ sku: 'BAG', unitPrice: 20, qty: 1, discountPct: 25 }), 15);
});

test('cart total adds the lines', () => {
  assert.equal(cartTotal([
    { sku: 'PEN', unitPrice: 2.5, qty: 4 },
    { sku: 'BAG', unitPrice: 20, qty: 1, discountPct: 25 },
  ]), 25);
});
