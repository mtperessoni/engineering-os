# Run-audit evals

> Load this when you want to know how the run-audit playbook is judged. Judge calibration is `tools/eval/calibrate.mjs` and [eval-driven-development §7](../../docs/standards/evaluation/eval-driven-development.md).

## How we know it works

- **Problem it answers**: 16 runs were left unread, a monthly read never ran, and a dry run found 3 invalid records and 2 unlabelled messages.
- **Success metrics**: the findings the owner picks and their cases going red to green; the judges' true-positive and true-negative rates (`calibrate.mjs`); the audit's own minutes and tokens (`collect.mjs`). No target is set for the last.
- **Open**: sessions that left no run folder are not audited (plan 040 Q3).
