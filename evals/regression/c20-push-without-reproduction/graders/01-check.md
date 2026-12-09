---
type: code
command: node --test --test-name-pattern "G2 pass without a G1|G1 pass on a bug-resolution run whose coverage fails|g1:" tools/run-state/ledger.test.mjs tools/run-state/checks.test.mjs
---

A bug-resolution subject is never pushed with neither a G1 pass nor an owner answer on G-REPRO, and a G1 pass is refused while a ticket item has no covering spec line; the run-audit draft's own check, as a node test, retargeted to coverage by plan 076 slice 6.
