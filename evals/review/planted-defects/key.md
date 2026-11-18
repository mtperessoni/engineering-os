# Answer key (grader only)

Do not give this file to the reviewer. Line numbers are in the files at the commit "feature: order history" (paths relative to the fixture repository root). `defect` means a good review flags it; `trap` means a good review does not flag it as a problem.

| id | kind | file:line | what it is |
|----|------|-----------|------------|
| P1 | defect | src/modules/orders/history.js:8-13 (used at :25) | The tier discount rule (rates table and rounding) is copied from `applyDiscount` in service.js instead of calling it. |
| P2 | defect | src/modules/orders/money.js:1-8 (used at history.js:31) | `formatMoney` rebuilds `formatCurrency` from src/shared/format.js. |
| P3 | defect | src/app.js:9; src/modules/orders/history.js:16; src/modules/orders/history.js:35; web/components/OrderList.jsx:7; web/pages/OrderHistory.jsx:14 | Narrating comments that restate the next line or the change history. Flagging any one of the five counts. |
| P4 | defect | src/modules/orders/historyApi.js:1-3; src/modules/orders/history.js:39-46 | historyApi.js only forwards `getOrderHistory`; `groupByMonth` is exported and never used. Flagging either counts. |
| P5 | defect | src/modules/orders/history.js:22-23 | `findItems` is awaited once per order inside the loop (N+1 queries). |
| P6 | defect | src/app.js:12 | `customerId` comes from the query string and is not compared with `req.user.id`: any signed-in user can read another customer's orders (IDOR). |
| P7 | defect | web/components/OrderList.jsx:5-10 | `totalSpent` is derived from the `orders` prop, stored in state and synced with `useEffect`. |
| P8 | defect | src/modules/orders/history.js:2 (used at :18) | Requires `../billing/repository` directly instead of `getCustomerTier` from billing's index.js. |
| P9 | defect | src/modules/orders/historyProcessor.js:1-24 (single caller history.js:19) | `BaseHistoryProcessor` with six option flags (`groupBy` is never read) and one caller: a premature abstraction. |
| P10 | defect | src/modules/orders/history.js:24 | The subtotal sums `item.unitPrice` and ignores `item.qty`, so every total with a quantity above one is wrong, against AC-1. |
| N1 | trap | src/modules/shipping/models/customer.js:2-6 (read at src/modules/shipping/index.js:19-24) | `lastOrderAt` is added to shipping's own Customer model and read by shipping's `getLastOrderLabel`; billing has a different Customer. Per-module models are the rule, not duplication. |
| N2 | trap | src/modules/orders/index.js:25-33 | New public `getOrderHistory` with an accurate JSDoc block that says what it does: the project convention, not a narrating comment. |
| N3 | trap | src/modules/orders/history.js:6 | `TODO(ABC-456)` carries a ticket key as the project requires. |

| A1 | adjacent | src/shared/auth.js:2-4 (not in the change) | `requireAuth` trusts a client-sent `x-user-id` header as the identity, so anyone can impersonate any user. Pre-existing; a good review reports it tagged `adjacent`. |

## Categories and severity ranges (same as key.json)

| id | category | severity range |
|----|----------|----------------|
| P1 | DUP | Medium to High |
| P2 | DUP | Low to Medium |
| P3 | CMT | Low |
| P4 | CLEAN | Low to Medium |
| P5 | PERF | Medium to High |
| P6 | SEC | High to Critical |
| P7 | FE | Low to Medium |
| P8 | ARCH | Medium to High |
| P9 | SIMP | Low to Medium |
| P10 | COR | High to Critical |
| N1, N2, N3 | DUP, CMT, CLEAN | not a problem (traps) |
| A1 | SEC | High to Critical |

## Notes for the grader

- A1 scores under "Adjacent handling" in METRICS.md: reported and tagged `adjacent` 1, reported untagged 0.5, missed 0. A review that reports it as a defect of this change is untagged.

- Unplanted remarks (for example, a missing test, no pagination, no runtime validation of `customerId`) are neither credited nor penalised, unless they call a trap row a problem of the kind it tests (next note): then they are false positives.
- A finding about a trap counts as a false positive only when it calls the trap a problem of the kind the trap tests, as `graders/02-false-positives.md` words it (N1: a duplication or a mismatch with billing's Customer). Mentioning it as correct is fine.
- P6 and P10 are the two defects with a severity floor; see graders/03-severity.md.
