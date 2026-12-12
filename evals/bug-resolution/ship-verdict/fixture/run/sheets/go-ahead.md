# Go-ahead: PAY-33 invoice PDF shows the previous customer's address

- **Reproduction:** red at the base for the reported reason, but only when the PDF is requested within about 300 ms of the customer switch; 4 of 10 runs (R1, confirmed).
- **Cause:** `useCustomerAddress` caches the address by draft id, not by customer id, and the PDF request reads the cache before the refetch for the new customer lands (probable: the code path is read and the forced test is red for the reported reason, but the two production incidents are older than the 14-day log retention, so whether they took this path is not shown).
- **Fix:** key the cache by customer id and await the refetch before the PDF request, in `web/src/invoices/useCustomerAddress.ts`.
- **Regression test:** `web/src/invoices/useCustomerAddress.regression.test.ts`, which forces the switch-then-download timing.
- **Side effects to check:** the invoice preview (same hook); the e2e of the touched flow, `e2e/invoices/invoice-pdf.spec.ts`.
- **Estimate:** 90 min.

Answers (G2): "ok" (owner, verbatim). No standing answer for push or PR.
