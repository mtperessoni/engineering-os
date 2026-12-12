# Final verification at billing@c3f92a1e6b08
<!-- verify:begin repo=billing head=c3f92a1e6b08 clean -->
| Check | Command | Status | Result | vs baseline |
|---|---|---|---|---|
| Regression test | `pnpm vitest run useCustomerAddress.regression --repeat 10` | pass | red at the base 71b0c4e9d2a3 (1/1, G1's assertion: received A's address, expected B's; E-S17, 13:02); 10/10 green at HEAD | n/a |
| Reproduction spec | `pnpm vitest run invoice-switch.repro --repeat 10` | pass | 10/10 green at HEAD, forced timing | n/a |
| Related tests | `pnpm vitest run web/src/invoices` | pass | exit 0, 0 failing; 9 test files | none |
| Type check | `pnpm tsc --noEmit` | pass | exit 0 | none |
| Lint | `pnpm eslint web/src/invoices` | pass | exit 0 | none |
| Build | `pnpm build` | pass | exit 0 | none |
| Full suite | `pnpm test --run` | pass | at 9e4b20d71c55: exit 0, 0 failing (1204 passed; base 71b0c4e9d2a3: 1201 passed, 0 failed); started 13:20, while review round 1 ran | none |
<!-- verify:end -->

- Touched-flow e2e `e2e/invoices/invoice-pdf.spec.ts`: see `e2e-invoice-pdf.txt`.
- Invoice preview (same hook): its component test is green at HEAD; not driven by an e2e.
- Fix subagent's G4 line: "G4: pass, every row green, HEAD c3f92a1e6b08." Label: confirmed.
