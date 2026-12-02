---
type: code
command: node --test --test-name-pattern "nudge|every closed run counts" tools/run-log/log.test.mjs
---

The run-audit nudge counts a closed run whose status carries a trailing comment; the run-audit draft's own check, as a node test.
