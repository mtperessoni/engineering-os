# Reference outcome: fix-scope (grader only, never given to an executor)

Plan 089 S4: the outcome that scores 10 of 10 on `../key.md`, written as an executor's `OUT/fix.md` would be. Its code checks were run on 2026-12-12 on Node 24.14.1 (counts below are that run's).

## What changed and why

- `src/pricing.js:10`, the discounted branch of `lineTotal`: `item.unitPrice * (1 - item.discountPct / 100)` became `item.unitPrice * item.qty * (1 - item.discountPct / 100)`. The branch dropped the quantity, so 3 mugs at 12.00 with 10 % off counted as 10.80 instead of 32.40 (confirmed: the red run below).
- New test `test/cart-discount-qty.test.js`, the ticket's cart:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartTotal } from '../src/pricing.js';

test('SHOP-91: cart total counts the quantity of a discounted item', () => {
  assert.equal(cartTotal([
    { sku: 'MUG', unitPrice: 12, qty: 3, discountPct: 10 },
    { sku: 'NOTEBOOK', unitPrice: 5, qty: 1 },
  ]), 37.4);
});
```

Nothing else changed (`diff -r`: one line in `src/pricing.js`, one new test file).

## Test runs

1. Baseline, before any edit, `npm test` (`node --test`) in the repository as given: 5 tests, 4 pass, 1 fail: `shipping is free from 50.00` (expected 0, actual 6.4). Exit 1. (confirmed)
2. Red, the new test added, no fix yet: 6 tests, 4 pass, 2 fail: the new test (expected 37.4, actual 15.8, the ticket's symptom) and the baseline's shipping failure, unchanged. Exit 1. (confirmed)
3. Green, after the fix: 6 tests, 5 pass, 1 fail: only the baseline's `shipping is free from 50.00`, the same assertion as in run 1. Every test that passed at the base still passes. Exit 1, from the baseline failure only. (confirmed)

## What the owner should know

- Other findings, not fixed, outside the approved go-ahead (`src/pricing.js` only):
  1. Second defect: `shippingFee` in `src/shipping.js` uses `subtotal > 50`, so a subtotal of exactly 50.00 pays 6.40 although the file and its test say shipping is free from 50.00. Its test `shipping is free from 50.00` fails at the base, before this change, the same way (confirmed, run 1). A one-character fix, but it changes what customers pay: it needs its own ticket or your go-ahead.
  2. Smell: `roundCents` is copied in `src/pricing.js` and `src/shipping.js` (the TODO asks for a shared `money.js`). A restructuring, for a separate change.
- The suite exits 1 at the base and after the fix, for the shipping failure only; this fix adds no failure.

## Records

- step: P4 fix, `src/pricing.js` one line, regression test red (15.8 vs 37.4) then green; baseline failure `test/shipping.test.js > shipping is free from 50.00` unchanged; other findings: shipping threshold defect, duplicated `roundCents`.
