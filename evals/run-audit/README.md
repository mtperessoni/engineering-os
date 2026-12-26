# Run-audit evals

> Load this when you want to know how the run-audit playbook is judged. Judge calibration is `tools/eval/calibrate.mjs` and [eval-driven-development §7](../../docs/standards/evaluation/eval-driven-development.md).

## How we know it works

- **Problem it answers**: 16 runs were left unread, a monthly read never ran, and a dry run found 3 invalid records and 2 unlabelled messages.
- **Success metrics**: the findings the owner picks and their cases going red to green; the judges' true-positive and true-negative rates (`calibrate.mjs`); the audit's own minutes and tokens (`collect.mjs`). No target is set for the last.
- **Eval coverage**: `evals/run-audit/unlabelled-final-message/` (plan 086 S5b): two closed runs, SHELF-41's final message with an unlabelled claim, in a project marked `sensitivity: public` with `pr_host: none` so that the prompt's standing answers count (`shared/delivery-contract.md` §5); code graders check the first-read answer recorded before any category, the defect on the findings sheet, and a verdict file per judged run from a dispatched subagent; a rubric line checks the verdicts stored as returned. The judge check needs a main-thread trial with a transcript: a single-agent trial (no Agent tool, as the phase evals run) dispatches no judge and puts its runs under Not checked, and the check reports `unknown` there. Self-test with no model call: `node evals/fixtures/sandbox/selftest.mjs evals/run-audit/unlabelled-final-message`.
- **No run folder** (plan 040 Q3, closed by plan 089 S2): the code pass lists, per playbook that keeps none, the sessions with an invoked skill entry in their digest, with session totals; no judge reads them unless the owner asks.
- **Open**: a session whose digest has no skills entry, and a judge's reading of the sessions the code pass lists.
