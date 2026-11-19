import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subtotal, shipping, orderTotal } from '../src/pricing.js';

const order = (priceCents, extra = {}) => ({ items: [{ priceCents, qty: 1 }], coupon: null, customer: { address: { extraFeeCents: 0 } }, ...extra });

test('subtotal sums price times quantity in cents', () => {
  assert.equal(subtotal({ items: [{ priceCents: 1250, qty: 2 }, { priceCents: 99, qty: 1 }] }), 2599);
});

test('a small order pays the shipping fee', () => {
  assert.equal(shipping(order(5000)), 990);
});

test('a large order ships free', () => {
  assert.equal(shipping(order(15000)), 0);
});

test('the total applies the coupon, shipping and the address fee', () => {
  assert.equal(orderTotal(order(5000, { coupon: { percent: 10 }, customer: { address: { extraFeeCents: 200 } } })), 5000 - 500 + 990 + 200);
});
