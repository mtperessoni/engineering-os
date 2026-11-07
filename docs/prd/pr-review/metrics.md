# Metrics and evaluation

> Load this when you want to know how the PR-review playbook is judged, what evaluated it so far, and what no evaluation covers yet.

## Baseline

From the use-case scan behind the playbook (`SKILL.md` `eos-origin`): up to 36 of 106 sessions in 30 days review teammates' PRs in one project, plus paired PRs in another. The estimating starting point is 11 active minutes per PR, plus about a minute per 10 changed files above 30 for a detailed pass and 10 minutes per refuter round ([_shared/estimating.md](../../../playbooks/_shared/estimating.md)). No target has been set yet.

## Field metrics

Beside the per-run metrics listed in [bug-resolution/metrics.md](../bug-resolution/metrics.md#field-metrics), a review's ledger holds each round's counts by severity and its result (ok, worse, 5/5), and each finding's fingerprint, so convergence across rounds can be measured.

## What evaluated it so far

- **v0.3 pilot**: a merged 310-file PR, the case behind the post-merge route, the range rule and the detailed-pass sizing.
- **Plan 004 eval iterations 2 to 5** (`changes/004-playbooks-v0.4/plan.md`): the stacked-dependency criterion state and the verdict rule for a High already raised in an open thread came from iteration gaps (task T5), and v0.4 to v0.4.3 followed the later iterations.

There is no pr-review case under `evals/fixtures/` yet.

## Not covered by a fixture case

The whole playbook. The rules most worth one first: the local diff and its integrity check (REV-RANGE-06), a point already in an open thread cited and still counted (REV-STATE-04, REV-STATE-05), the fresh refuter dropping a wrong High (REV-REFUTE-02, REV-REFUTE-03), the range rule on a carried-in PR (REV-RANGE-05), and nothing posted when every item is answered C (REV-OUT-01).
