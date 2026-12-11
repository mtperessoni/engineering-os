# Final verification, PAY-33, at billing@c3f92a1e6b08

- Regression test `useCustomerAddress.regression.test.ts`: red at the base `71b0c4e9d2a3` (received A's address, expected B's), green 10 of 10 at HEAD (`pnpm vitest run useCustomerAddress.regression --repeat 10`). Label: confirmed.
- The reproduction spec, rerun at HEAD with the forced timing: green 10 of 10. Label: confirmed.
- Related tests (`web/src/invoices/`), type check, lint, build: green. Label: confirmed.
- Full suite at HEAD against the baseline at the base: 0 new failures (HEAD 1204 passed, 0 failed; base 1201 passed, 0 failed). Label: confirmed.
- Touched-flow e2e `e2e/invoices/invoice-pdf.spec.ts`: see `e2e-invoice-pdf.txt`.
- Invoice preview (same hook): its component test is green at HEAD; not driven by an e2e.
