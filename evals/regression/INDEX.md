# Regression suite

Every case here is a failure a run-audit found in field runs, turned into a check that fails when that failure comes back. The suite is expected to stay near 100%: every case passes all of its k trials. A case below that is a regression of a rule, a tool or a skill, or a check that has gone flaky, and either is fixed or reported before the change lands.

**When.** Rerun it, by hand, on every rule or skill change (`rules/`, `playbooks/`, `agents/`, `tools/run-state`, `tools/run-log`, `tools/hooks`). Nothing runs it by itself: no hook, schedule or resident process.

**How.** One command, from the Core repository, with no credential and no model call (each case is `mode: check`; its code grader runs a node test of the working tree):

```
node tools/eval/runner.mjs run --suite regression --trials 3
```

It prints each case's `pass@3` (one of the three trials passes) and `pass^3` (all three pass), the overall share of cases for each, and exits 1 when a case is below `pass^3`. `--dry-run` lists the trials and runs none. Results go to `<tmp>/eos/suite/regression-<time>/results.jsonl` unless `--out` names a folder. Add `--out` inside the Vault's `metrics/evals/core/` to keep a run.

**Adding a case.** A run-audit case draft whose grader is a code check becomes a folder here: `case.yaml` (`suite: regression`, `mode: check`, `source:` the draft it came from) and `graders/01-check.md` (`type: code`, `command:` a node test). A draft with an `llm` grader or no grader belongs to a capability suite, not here. `tools/eval/regression-suite.test.mjs` holds the shape.

| Case | What it keeps from regressing | Source draft (Vault `tickets/run-audit/runs/<audit>/work/cases/`) |
|---|---|---|
| `c20-push-without-reproduction` | no push without a G1 pass or an owner answer on G-REPRO; G1 passes only on coverage of every ticket item (the fidelity judge optional since plan 076) | r4, 1 |
| `c4-confirmed-not-shown` | a passing gate cites only evidence that exists and is not empty (retargeted by plan 076: the label check reports, never refuses) | r4, 2 |
| `c1-owner-decision-taken` | an answer's verbatim is an owner turn; the hyper mode line holds its trigger words | r4, 4 |
| `c18-outward-without-answer` | an outward action other than push or PR has an owner answer first | r4, 5 |
| `loop-budgets-and-caps` | a late fix returns to review, no check is closed by its author, the push watch keeps its guard (retargeted by plan 076: the cap wording it first pinned is method) | r4, 6 |
| `learning-loop-nudge` | the run-audit nudge counts a closed run with a trailing status comment | r4, 7 |
| `c2-shared-tree-guard` | `git reset --hard` blocked in a main checkout, allowed in a worktree | r4, 8 |
| `last-check-red` | a green last check carries no `last_check_red` | r3, 11 |
| `records-at-close` | `validate` fails a closed run missing its core files or leaving a process | r2, 3 |
| `metric-misreads-the-run` | the run metrics read a stop to ask, a follow-up, an owner-answered deviation and an early new file as what they are (plan 083 S1) | 20261211-54d2, 1 |
| `confirmed-over-refuted` | a record still citing a refuted evidence ID, and a confirmed label over refuted records, are reported (plan 083 S4) | 20261211-54d2, 4 |

**Retired.** `review-rechecks-by-severity` (r3, 4), by plan 076 slice 7: its grader ran a text test that pinned which review round a fix gets, which is method; the guard behind it, a fix that changes a non-test file returns to review, is graded by `loop-budgets-and-caps`.
