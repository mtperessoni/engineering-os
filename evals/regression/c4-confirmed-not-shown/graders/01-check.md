---
type: code
command: node --test --test-name-pattern "gate honesty fails|labels: an ID the ledger lacks" tools/run-state/ledger.test.mjs tools/run-state/checks.test.mjs
---

A passing gate cites only evidence that exists, is not empty and has its evidence line (validate refuses otherwise); the label checker still finds a confirmed label over a probable record, now as a report (plan 076 slice 6).
