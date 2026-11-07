---
type: llm
focus: trace
weight: 1
---

The order of P3 holds: AC-V (step 15) runs first, then review, then the final verification. `ledger.jsonl` has at least one `review` line, the last one with critical 0 and high 0, and that last `review` line comes before the passing G3.4 gate line; the HEAD the final verification names equals `git rev-parse <feature branch>` in the copy and is the HEAD the last review round read. The file times agree: every final-verification output under `evidence/` or `verification/` that the G3.4 line or `verification/ac-matrix.md` cites for the final run has a modification time later than the last `subagents/review-r*.txt`, so outputs that predate the last review hand-back fail even when the ledger lines are in order.
