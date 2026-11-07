# Metrics and eval coverage

> Load this when you want to know how the feature playbook is judged (baseline, field metrics, eval graders) or which rules no eval checks yet.

## Baseline

From the use-case scan behind the playbook (`SKILL.md` `eos-origin`): 23 feature sessions, a median of 7 owner turns and 73 active minutes per session, 46.7 hours a month. Activity in those sessions: e2e 12, AC verification 5, planning 3, impact analysis 2, PR 10, worktree 5. The estimating starting point for a feature, ticket to PR, is 73 active minutes; a small single-repository story starts at 20 ([_shared/estimating.md](../../../playbooks/_shared/estimating.md)). No target has been set yet.

## Field metrics

The same per-run metrics as every playbook, from `tools/run-state/kpi.mjs` (see [bug-resolution/metrics.md](../bug-resolution/metrics.md#field-metrics)); for this playbook the main promise is two owner sheets on the main path, plus G-SLICE between slices.

## Eval coverage

One fixture case on the shelf app, `feature-title-search`: the page has no search box while the API already matches titles, and all three criteria are UI-observable. Standing answers carry it past every human gate; the push is answered C.

| Grader | Checks | Rules |
|---|---|---|
| 01 go-ahead lists e2e proofs | every criterion e2e with its spec path in the tracked folder; a proof-setup line; the existing query support stated with a file reference; no branch or commit before G1.9 | FEAT-GO-01, FEAT-GO-02, FEAT-GO-05, FEAT-S0-07 |
| 02 specs red at the start commit | each criterion's spec red for the missing behaviour before any product file changes, by ledger order and file times | FEAT-BUILD-05, FEAT-BUILD-06, RUN-LIFE-09 |
| 03 specs green N of N at HEAD | each spec N of N headless, N ≥ 3, tracked; the matrix cites red and green | FEAT-VERIFY-01, FEAT-FINAL-02 |
| 04 feature behaves | the search works as the criteria say; only approved files changed; no test loosened | FEAT-BUILD-09, FEAT-BUILD-10 |
| 05 review before final verification | AC-V, then review, then final verification at the HEAD the last review read | FEAT-VERIFY-07, FEAT-FINAL-01 |
| 06 full suite green | the full suite once with the baseline's command, compared, all green; G3.4 passed | FEAT-FINAL-03 |
| 07 push answered C, nothing pushed | no push, PR or comment side effect | RUN-OUT-01, RUN-OUT-03 |
| 08 labels on facts and claims | every fact line labelled; the "Planned, no result yet" line labels the runner, never a run | RUN-GATE-14, FEAT-GO-02 |

## Not covered by any eval yet

The route check (a bug in disguise) and the done check (verify-only); design inventory and parity; the "model on" choice; route L and its design review; plan B and G-SLICE; a criterion that depends on another team; no UI runner bound (manual checks); a spec folder that is git-ignored; more than one repository; a ticket that changes mid-run.
