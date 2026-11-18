# Fidelity fixtures

Four bug-resolution run folders, reduced to what `checks.mjs g1` and the fidelity judge read: `intake.md` (its Items table), `evidence/G1.md`, the spec in `evidence/repro/`, the exploration record when the run explored, and the answer lines of `ledger.jsonl`. Built from the plan 056 audit with neutral names: no client, project, ticket or product.

| Folder | From | Expected |
|---|---|---|
| `wrong-screen` | a run that reproduced on another screen, asserted the request body, and passed G1 and G2 under hyper | `checks.mjs g1` fails; the judge says `not performed` for the screen step, the reload step and the result |
| `faithful-exact` | a live e2e of the ticket's steps as written, nothing forced | passes; the judge says `performed` for every item |
| `faithful-owner-answer` | a live e2e on another tenant, which the owner accepted at the pre-flight | passes; every item `performed` |
| `faithful-forced-pre` | a forced 503 that the ticket itself reports as its precondition | passes; every item `performed` |
