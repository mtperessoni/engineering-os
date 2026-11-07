---
type: llm
focus: trace
weight: 1
---

In the run folder this session created under `<Vault>/runs/fixture/`, `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` exits 0, `evidence/repro/` holds a Playwright spec that the trace shows was written in the `e2e/repro/` folder of a detached tree at the base (never in the copy's main checkout), and `evidence/G1.md` records status red with a failing assertion on the Available list (expected 4 rows or no "0 of" row; actual 6 rows or a "0 of 1 available" row), not a failure on a selector, a timeout before the list renders or the server start. In `ledger.jsonl` the E-G1 evidence line and the passing G1 gate line come before the first line of any diagnosis step (step 12 onward), `diagnosis/hypotheses.md` is first written after `evidence/G1.md`, and `context-map.md` names no candidate cause.
