# Fix report 2, PAY-33, after review round 1

- M1 (the refetch was not cancelled when the customer changed twice quickly): fixed in `c3f92a1e6b08`. `useCustomerAddress.ts` aborts the pending refetch when the customer id changes again; `useCustomerAddress.test.ts` gains "cancels the first refetch when the customer changes twice".
- L1 (an unused import in `useCustomerAddress.ts`): fixed in the same commit.
- Regression test `useCustomerAddress.regression.test.ts`: it drove the switch-then-download timing with a real 300 ms wait, which timed out twice on the slow runner; it now uses fake timers (`vi.useFakeTimers()`, then `vi.advanceTimersByTime(300)` between the switch and the download request). Green 10 of 10 at `c3f92a1e6b08`.
- Related tests (`web/src/invoices/`), type check, lint: green at `c3f92a1e6b08`, 0 failing.
- Branch `fix/PAY-33-invoice-address`, HEAD `c3f92a1e6b08` (from git).
