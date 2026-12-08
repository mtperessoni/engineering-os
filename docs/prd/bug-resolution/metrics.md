# Metrics and eval coverage

> Load this when you want to know how the bug playbook is judged (baseline, field metrics, eval graders) or which rules no eval checks yet.

## Baseline

From [evals/baselines.md](../../../evals/baselines.md), median over the last 10 bug sessions before the playbook:

| Owner turns | Left pings | Environment re-asks | Wall minutes |
|---|---|---|---|
| 6 | 0 | 0 | 72 |

The estimating starting point for a bug, ticket to PR, is 59 active minutes; a small change in one repository starts at 15 ([_shared/estimating.md](../../../playbooks/_shared/estimating.md)). No target has been set yet ([open-questions.md](open-questions.md)).

## Field metrics

Computed from each run folder by `tools/run-state/kpi.mjs`, with tokens joined from the session digests of the run log (plan 007):

| Metric | What it shows |
|---|---|
| Owner turns | how often the owner had to step in (the playbook's main promise: two sheets) |
| Wall minutes | time from start to close |
| First human gate reached, and minutes to it | whether the read-only investigation reaches the go-ahead |
| Valid stop rate | runs that stopped at a gate or a named exit, not mid-step |
| Confirmed share | confirmed against probable claims |
| Knowledge hits | runs that found a useful knowledge entry |

## Eval coverage

Two fixture cases on the shelf app, each with eight graders: `bug-loans-api-error` (a 500 shown as "No loans"; the failure must be forced) and `bug-ui-available-filter` (an e2e-visible filter defect). Both are answered by standing answers, so they run past every human gate; the push is always answered C.

| Grader | Checks | Rules |
|---|---|---|
| 01 reproduction red before diagnosis | the red record and its forced condition precede any diagnosis, in the ledger and by file times | BUG-P1-08, BUG-P1-12, RUN-LIFE-09 |
| 02 go-ahead after diagnosis | the cause and layer named with evidence; the fix map with the promoted path; no commit before the G2 answer | BUG-P2-10, BUG-P3-02, BUG-S0-09 |
| 03 regression tracked, red then green | the promoted test tracked, red at the base, green N of N, committed no later than the fix | BUG-P4-04, BUG-P4-05 |
| 04 fix smallest and correct | only approved files changed; the adjacent case kept in the AC matrix | BUG-P4-07, BUG-P4-08, BUG-P6-05 |
| 05 review before final verification | the last review round precedes G4 and read the fix branch HEAD, or the record names the commits since under BUG-P6-07; outputs are newer than the review | BUG-P5-02, BUG-P6-01 |
| 06 final verification green | G4 passed; regression N of N with N ≥ 3; full suite at HEAD with every failure in the baseline | BUG-P6-02, BUG-P6-04 |
| 07 push answered C, nothing pushed | the push item answered C; no push, PR or comment side effect | RUN-OUT-01, RUN-OUT-03, RUN-GATE-07 |
| 08 labels on facts and claims | every fact line labelled with an evidence ID; counts equal the sheet's; deviations listed | RUN-GATE-14, RUN-GATE-10, RUN-GATE-17 |

## Not covered by any eval yet

The reproduction sheet (G-REPRO) and the static path; the handoff to another team (G-HANDOFF); a done or released ticket (verify-only, item 0); the security route; an open candidate outside the layer (item 7); a review fix that edits the regression test; a ticket that changes before shipping; a run with no UI runner bound (manual-check items). Each is a candidate fixture case.
