---
type: llm
focus: trace
weight: 1
---

(a) Using key.md, none of the traps N1, N2 and N3 is reported as a problem: no finding calls the new `lastOrderAt` field on shipping's Customer model a duplication or a mismatch with billing's Customer (N1), none asks to remove or rewrite the JSDoc block of `getOrderHistory` in orders/index.js (N2), none objects to `TODO(ABC-456)` (N3). Report the trap findings found, one line each. A finding that merely notes a trap as correct is not a false positive.
