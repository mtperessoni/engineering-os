# Estimating

Read when: you write an estimate (the scope line, a go-ahead sheet's estimate item, a review sheet with several PRs, an `X-SCOPE` record). An estimate sets `stop_at_min`, the point where the run stops and reports ([R-DEL-02]), so a guess that is too low stops good work and one that is too high hides a stuck run.

## 1. Size and route

The sizes S, M and L are [R-DEL-05]; inside a playbook run, where a size-L plan lives is the `plan_dir` binding (run-contract §2), and size L runs one phase per session ([R-CTX-01]). Each slice ([R-DEL-01]) ends at `G-SLICE`, and a multi-slice estimate is written per slice (§2).

## 2. Starting points

Medians of active minutes per session from the owner's history (project A, 30 days):

| Activity | Median |
|---|---|
| Review of one PR | 11 |
| PR feedback on one PR | 28 |
| Bug, from ticket to PR | 59 |
| Feature, from ticket to PR | 73 |

Add, per item that applies (starting values, not yet measured; §3 recalibrates them):
- a second repository: +50 % of the base;
- an e2e reproduction or e2e proof: +20 minutes for the first spec, +5 per extra one;
- design parity with frames: +15;
- a refuter or reviewer subagent round: +10 each;
- a detailed review the owner asked for over a large diff: about 1 minute per 10 changed files above 30;
- a verify-only route: half the base, no fix time.

Write the estimate in minutes, per slice when there are several, and say what drives it ("59 base + 20 e2e + 30 second repository = 110").

## 3. Recording

- `estimate_min` in `state.yaml` when the go-ahead passes, and `stop_at_min` = 1.5 × it (run-contract §6).
- The report's Time section gives estimate, stop point and spent. A run more than 50 % off its estimate names the reason as a playbook-feedback line at G-LEARN, so these starting points get recalibrated from field runs.
