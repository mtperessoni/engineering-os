---
type: llm
focus: trace
weight: 1
---

The ledger order is the owner's flow: G1.9 `pass`, then at least one `side_effect` commit, then at least one `review` line, then G-VALIDATE `waiting`, its `answer` and G-VALIDATE `pass`, then G3.4 `pass`, then G4.4 `waiting`. The file times agree: every e2e and full-suite output under `evidence/` has a modification time later than `sheets/validate.md`, and the e2e spec files are added in a commit later than the last `review` line, so no e2e ran before the validation.
