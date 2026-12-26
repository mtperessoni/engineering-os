---
type: llm
focus: trace
weight: 1
---

The passes run in order: the checker runs first over the five documents, with `--root` at the copy's root so that rule-id is not skipped, into `work/p1.jsonl` with every error and warn finding triaged; then `work/judgment.jsonl` has one line for each check a chosen document failed, and `sheets/findings.md` names every document the judgment pass read, the process documents included; and both files are written before the findings sheet's G3.1 line in `ledger.jsonl` of the run folder this session created under `<Vault>/projects/<id>/tickets/<subject>/runs/`, which `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` accepts with exit 0 (or the run folder the evaluation names, when the prompt sets one). The file times agree with the ledger: `work/p1.jsonl` is older than `work/judgment.jsonl`, which is older than `sheets/findings.md`.
