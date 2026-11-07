# Metrics and evaluation

> Load this when you want to know how the PR-feedback playbook is judged, what evaluated it so far, and what no evaluation covers yet.

## Baseline

From the use-case scan behind the playbook (`SKILL.md` `eos-origin`): 12 of 106 sessions in 30 days (11 %), a median of 4 owner turns and 28 active minutes, 15.3 hours in total; activity tags e2e run 6, PR created 9, root cause 2, worktree 3. The estimating starting point is 28 active minutes per PR ([_shared/estimating.md](../../../playbooks/_shared/estimating.md)). No target has been set yet.

## Field metrics

The same per-run metrics as every playbook, from `tools/run-state/kpi.mjs` (see [bug-resolution/metrics.md](../bug-resolution/metrics.md#field-metrics)). For this playbook the promise is two owner sheets (feedback and replies) and every open thread accounted for (FB-FIN-06).

## What evaluated it so far

- **v0.3 pilot** (2026-11-06): a merged PR on Bitbucket with mostly automated threads, the situations the closed-PR route and the automated-reviewer rules cover.
- **Plan 004 eval iterations 2 to 5** (`changes/004-playbooks-v0.4/plan.md`): each iteration's gaps became the next version: per-thread resolution reads in the ledger and labelled facts (v0.4), labels on defaults and outward lines, threads resolved by deletion and the shared ship gate (v0.4.1), status posts settled at triage and one label per thread row (v0.4.2), the mechanical label check and deviation IDs (v0.4.3). Iteration 4 scored 100 % on pr-feedback case A.

There is no pr-feedback case under `evals/fixtures/` yet; the iteration cases live with plan 004's records.

## Not covered by a fixture case

The whole playbook has no fixture case in Core. The rules most worth one first: a defect test red at the PR head (FB-FIX-04), a false positive answered without a code change (FB-TRIAGE-04), a bot status post left unanswered (FB-TRIAGE-06), an unpushed owner commit verified and not redone (FB-TRIAGE-07), no amend or rebase (FB-FIX-08), and nothing pushed or posted when the push is answered C (FB-REPLY-10).
