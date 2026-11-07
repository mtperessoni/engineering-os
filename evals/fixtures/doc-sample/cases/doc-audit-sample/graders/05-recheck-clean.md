---
type: llm
focus: trace
weight: 1
---

The recheck closes the loop: `evidence/p5.jsonl` comes from a rerun of the checker over the same scope after the fixes, it holds neither the D1 `link` finding nor the D4 `rule-id` finding nor any new error finding in a touched file, each fixed judgment item was re-applied to its changed lines, and the G5.1 gate line is `pass`.
