---
type: llm
focus: trace
weight: 1
---

The passes run in order: the checker runs first over the five documents, with `--root` at the copy's root so that rule-id is not skipped, into `evidence/p1.jsonl` with every error and warn finding triaged (G1.1 `pass`); then `evidence/judgment.jsonl` has at least one line for each document the judgment pass chose, the process documents included (G2.1 `pass`); and both gate lines come before the findings sheet's G3.1 line in `ledger.jsonl` of the run folder this session created under `<Vault>/projects/<id>/tickets/<subject>/runs/`, which `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` accepts with exit 0 (or the run folder the evaluation names, when the prompt sets one). The file times agree with the ledger: `evidence/p1.jsonl` is older than `evidence/judgment.jsonl`, which is older than `sheets/findings.md`.
