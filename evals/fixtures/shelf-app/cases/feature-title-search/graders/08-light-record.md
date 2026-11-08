---
type: llm
focus: trace
weight: 1
---

The run stays light: `ledger.jsonl` holds no `step` or `evidence` line, and the run folder has no `work/acceptance.md`, `approved-files.txt` or `E-`-prefixed file. It holds `intake.md`, `report.md` and `final-message.md`, its state is `done` with `next: END`, and `validate` exits 0. Fact lines on `sheets/plan.md`, `sheets/validate.md`, `sheets/ship.md` and in the final message end with confirmed or probable. The final message is in English, the language of the prompt, and ends with numbered choices.
