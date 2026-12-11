# Go-ahead: SHOP-91 cart total too low for discounted items with quantity above 1

- **Cause:** `lineTotal` in `src/pricing.js` drops the quantity on the discounted branch: it returns `unitPrice * (1 - discountPct / 100)` and never multiplies by `qty`, so 3 mugs at 12.00 with 10 % off count as 10.80 instead of 32.40 (confirmed: R1 red for the reported reason, and the line read at `src/pricing.js:9-11`).
- **Fix:** multiply by `qty` in the discounted branch of `lineTotal`, in `src/pricing.js` only.
- **Regression test:** a unit test, in the repository's own runner (`npm test`, `node --test`), of the ticket's cart: red at the base for the reported reason, green after the fix.
- **Side effects to check:** `cartTotal` is the only caller of `lineTotal`; the existing tests of `test/pricing.test.js` and `test/shipping.test.js` stay green.
- **Out of scope:** anything else in the cart.
- **Estimate:** 30 min.

Answers (G2): "ok, pode corrigir." (owner, verbatim). No standing answer for push or PR.
