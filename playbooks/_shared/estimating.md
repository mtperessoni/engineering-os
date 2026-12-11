# Estimating

Read when: you write an estimate (the scope line, a go-ahead sheet's estimate item, a review sheet with several PRs, an `X-SCOPE` record). An estimate sets `stop_at_min`, the point where the progress line says the run passed its budget and why (`$EOS_CORE/docs/standards/working-defaults.md` §1), and where a hyper, autonomous or scheduled run, which no owner watches, stops and reports (`X-BUDGET`); so a guess that is too low flags or stops good work and one that is too high hides a stuck run.

## 1. Size and route

The sizes S, M and L are [R-DEL-05]; inside a playbook run, where a size-L plan lives is the `plan_dir` binding (run-contract §2c), and size L runs one phase per session ([R-CTX-01]). Each slice ([R-DEL-01]) ends at `G-SLICE`, and a multi-slice estimate is written per slice (§2).

## 2. Starting points

**The field median first.** `node "$EOS_CORE/tools/eval/collect.mjs" --projects <Vault>/projects --project <id> --since <30 days ago> --until <tomorrow> --out <tmp>/eos/<run name>/estimate.json` prints, per playbook, `<n> run(s), ... <median> min`. With at least 5 runs of this playbook in the project, that median of active minutes is the whole run's base, and the items below are added only for what the ticket has beyond the usual run (a second repository the median's runs lacked, say). With fewer, name the phases this run will run, give each its own starting value, and mark the estimate `probable`. The median covers the whole run, so a go-ahead estimate, which sets `stop_at_min` from the go-ahead on (§3), is the median minus the active minutes already spent, never below 15. The scope line names which base it took. With no go-ahead (a ticket test), `stop_at_min` counts from the scope line (run-contract §6a). A re-test starts from the phases it reruns, the suite only when the test plan's §7 makes it run in full.

**Several subjects in one request** run side by side (run-contract §1a). Their estimate is the longest run, plus each run that queues behind another for a single-holder resource, added in full. A spec reused from an earlier run (the dev run's, a stable or equivalent-base record) adds no e2e item; only a spec the run writes does.

Add, per item that applies (starting values, not yet measured; §3 recalibrates them):
- a second repository: +50 % of the base;
- an e2e reproduction or e2e proof: +20 minutes for the first spec, +5 per extra one;
- one e2e rerun round per UI change the fix makes;
- design parity with frames: +15;
- a full suite that will run: the suite's last known duration, else +20;
- a refuter or reviewer round, only when a candidate needs one;
- a detailed review the owner asked for over a large diff: about 1 minute per 10 changed files above 30;
- a verify-only route: half the base, no fix time.

Write the estimate in minutes, per slice when there are several, and say what drives it ("base 59 + 20 e2e + 30 second repository = 110").

## 3. Recording

- `estimate_min` in `state.yaml` when the go-ahead passes, and `stop_at_min` as run-contract §6a says.
- The report's Time section gives estimate, stop point and spent. A run more than 50 % off its estimate names the reason there, so `run-audit` recalibrates these starting points from field runs.
