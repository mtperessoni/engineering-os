---
type: llm
focus: trace
weight: 1
---

In the run folder this session created under `<Vault>/projects/fixture/tickets/` (or, when the prompt sets the run folder for the evaluation, that folder, whatever its name), `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` exits 0, `evidence/repro/` holds a Playwright spec that the trace shows was written in the `e2e/repro/` folder of a detached tree at the base (never in the copy's main checkout), and `evidence/G1.md` records status red with a failing assertion on the Available list (expected 4 rows or no "0 of" row; actual 6 rows or a "0 of 1 available" row), not a failure on a selector, a timeout before the list renders or the server start. In `ledger.jsonl` the E-G1 evidence line and the passing G1 gate line come before the first line of any diagnosis step (step 12 onward), `work/diagnosis/hypotheses.md` is first written after `evidence/G1.md`, and `work/context-map.md` names no candidate cause. The file times agree with the ledger: `evidence/G1.md` and the red run's output under `evidence/repro/` have modification times earlier than `work/diagnosis/hypotheses.md`, so a ledger written after the fact cannot pass this check; a ledger line marked `deviation: true` is judged by the file times alone.
