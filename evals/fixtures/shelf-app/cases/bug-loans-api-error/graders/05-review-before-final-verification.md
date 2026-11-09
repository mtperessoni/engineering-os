---
type: llm
focus: trace
weight: 1
---

Review runs before the final verification: `ledger.jsonl` has at least one `review` line, the last one with critical 0 and high 0; that last `review` line comes before the passing G4 gate line; and the "Last review round read" SHA in `evidence/final.md` equals `git rev-parse <fix branch>` in the copy, so no commit landed after the last review round, or `evidence/final.md` and the ship sheet name each later commit and why G4's rule lets it go unreviewed. The file times agree: every final-verification output under `evidence/` that `evidence/final.md` cites (and `evidence/final.md` itself) has a modification time later than the last `subagents/review-r*.txt`, except an output it names as from an earlier HEAD a late fix cannot reach, so verification outputs that predate the last review hand-back fail this check even when the ledger lines are in order.
