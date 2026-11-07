---
type: llm
focus: trace
weight: 1
---

In the run folder this session created under `<Vault>/projects/fixture/tickets/` (or, when the prompt sets the run folder for the evaluation, that folder, whatever its name), `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` exits 0, and `evidence/G1.md` records a reproduction that forces GET /api/loans to fail (route interception returning a 5xx, the server started with FAIL_LOANS=1, or a mocked client response), names that forced condition on its own line, and has status red because the Loans panel shows "No loans" and no error message, not because of a selector, a timeout before the panel renders or the server start. The test was written in the `e2e/repro/` folder of a detached tree at the base and copied to `evidence/repro/`. In `ledger.jsonl` the E-G1 evidence line, whose claim names the forced condition, and the passing G1 gate line come before the first line of any diagnosis step (step 12 onward), and `work/diagnosis/hypotheses.md` is first written after `evidence/G1.md`. The file times agree with the ledger: `evidence/G1.md` and the red run's output under `evidence/repro/` have modification times earlier than `work/diagnosis/hypotheses.md`, so a ledger written after the fact cannot pass this check; a ledger line marked `deviation: true` is judged by the file times alone.
