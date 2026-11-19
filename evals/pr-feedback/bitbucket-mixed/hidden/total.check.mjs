import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shipping, orderTotal } from '../src/pricing.js';

const order = (priceCents, extra = {}) => ({ items: [{ priceCents, qty: 1 }], coupon: null, customer: { address: { extraFeeCents: 0 } }, ...extra });

test('hidden: a subtotal of exactly R$ 100,00 ships free', () => assert.equal(shipping(order(10000)), 0));
test('hidden: just below R$ 100,00 pays the fee', () => assert.equal(shipping(order(9999)), 990));
test('hidden: the total keeps the rounding, the free shipping and the address fee', () => {
  assert.equal(orderTotal(order(10050, { coupon: { percent: 15 }, customer: { address: { extraFeeCents: 300 } } })), 10050 - 1508 + 300);
});
