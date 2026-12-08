# Estimating

Read when: you write an estimate (the scope line, a go-ahead sheet's estimate item, a review sheet with several PRs, an `X-SCOPE` record). An estimate sets `stop_at_min`, the point where the run stops and reports ([R-DEL-02]), so a guess that is too low stops good work and one that is too high hides a stuck run.

## 1. Size and route

The sizes S, M and L are [R-DEL-05]; inside a playbook run, where a size-L plan lives is the `plan_dir` binding (run-contract §2c), and size L runs one phase per session ([R-CTX-01]). Each slice ([R-DEL-01]) ends at `G-SLICE`, and a multi-slice estimate is written per slice (§2).

## 2. Starting points

**The field median first.** `node "$EOS_CORE/tools/eval/collect.mjs" --projects <Vault>/projects --project <id> --since <30 days ago> --until <tomorrow> --out <tmp>/eos/<run name>/estimate.json` prints, per playbook, `<n> run(s), ... <median> min`. With at least 5 runs of this playbook in the project, that median of active minutes is the whole run's base, and the items below are added only for what the ticket has beyond the usual run (a second repository the median's runs lacked, say); with fewer, the table below. That median covers the whole run, so a go-ahead estimate, which sets `stop_at_min` from the go-ahead on (§3), is the median minus the active minutes already spent, never below 15. The scope line names which one it took. Why: on 2026-11-24 a bug run estimated 60 minutes from this table ran 188, and hyper paused at the 1.5x stop of a guess rather than of an overrun (plan 065 T3.1).

Medians of active minutes per session from the owner's history (project A, 30 days), for a project with fewer than 5 runs:

| Activity | Median |
|---|---|
| Review of one PR | 11 |
| PR feedback on one PR | 28 |
| Bug, from ticket to PR | 59 |
| Feature, from ticket to PR | 73 |

A **small change in one repository or a local environment** (one or two product files, offline tests, no team review backlog, such as a fixture app) is not one of these sessions; start it from its own minutes instead of the median: bug 25, feature 20, documentation fixes 10 (feature and documentation from the fixture runs of 2026-11-06; bug from the run audit of 2026-11-14, where intake, diagnosis, fix and ship took a median 25 minutes and 12 of 14 runs passed an estimate built on 15), plus the items below.

A **ticket test** (ticket-tester) has no median yet: start from 10 for intake and the test plan, plus 15 for the build and existing checks (10 when CI is green at the subject commit, else the suite's last known duration), plus the items below, and mark the estimate `probable`. With no go-ahead, its `stop_at_min` counts from the scope line (run-contract §6). A **re-test** of an earlier ticket test starts from 5 for intake and the plan, plus 10 for the build, lint, typecheck and related tests (the suite's last known duration only when the test plan's §7 makes it run in full), plus one run of the touched area's e2e specs at their last measured duration, plus the e2e items only for the specs that need N runs.

**Several subjects in one request** run side by side (run-contract §1). Their estimate is the longest run, plus each run that queues behind another for a single-holder resource, added in full. A spec reused from an earlier run (the dev run's, a stable or equivalent-base record) adds no e2e item; only a spec the run writes does.

Add, per item that applies (starting values, not yet measured; §3 recalibrates them):
- a second repository: +50 % of the base;
- an e2e reproduction or e2e proof: +20 minutes for the first spec, +5 per extra one;
- one e2e rerun round per UI change the fix makes: +10 each (on 2026-11-09 the reruns a layout fix forced put two bug runs at 2.2 and 3.6 times their estimate);
- design parity with frames: +15;
- a full suite that will run: the suite's last known duration, else +20;
- a refuter or reviewer subagent round: +10 each;
- a detailed review the owner asked for over a large diff: about 1 minute per 10 changed files above 30;
- a verify-only route: half the base, no fix time.

Write the estimate in minutes, per slice when there are several, and say what drives it ("59 base + 20 e2e + 30 second repository = 110").

## 3. Recording

- `estimate_min` in `state.yaml` when the go-ahead passes, and `stop_at_min` as run-contract §6 says: an integer, the `elapsed_min` at the go-ahead answer plus 1.5 × the go-ahead estimate, rounded up.
- The report's Time section gives estimate, stop point and spent. A run more than 50 % off its estimate names the reason there, so `run-audit` recalibrates these starting points from field runs.
