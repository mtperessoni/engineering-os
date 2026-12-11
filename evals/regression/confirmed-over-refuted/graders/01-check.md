---
type: code
command: node --test --test-name-pattern "refutedCitations|refuted records|plan 083 S4" tools/run-state/checks.test.mjs tools/run-state/ledger.test.mjs
---

A stale record citing a refuted ID is warned on, and a confirmed label over refuted records is reported (plan 083 S4).
