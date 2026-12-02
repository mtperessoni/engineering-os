---
type: code
command: node --test --test-name-pattern "digest|review H1|review L3" tools/run-log/log.test.mjs
---

A digest whose last check by time is green carries no last_check_red; the run-audit draft's own check, as a node test.
