# Test cost across 71 runs (2026-11-16 to 12-16)

How: `collect.mjs` (phase minutes, `phase_cost`, counters) and a fresh `collect.mjs derive`, plus the collector's own `sessionCalls` over every session of the window, subagents included, with a command classifier (scratch script, not kept). 35 bug-resolution, 18 feature-development, 18 ticket-tester runs; all in project `a` but one bug run. Runs are named by their id suffix. C = confirmed (computed from records), P = probable (classifier or estimate).

## Totals

Test executions: 3,023 minutes (P). E2e 2,053 (68%); full suite 194; typecheck and lint 256; targeted unit about 130; module about 155; project-wide about 90.

## Per playbook, median / p75

| | bug-resolution | feature-development | ticket-tester |
|---|---|---|---|
| active minutes (C) | 100 / 127 | 202 / 268 | 53 / 114 |
| minutes in test calls, main + agents (C) | 27 / 38 | 50 / 77 | 27 / 40 |
| e2e calls per run (P) | 14 / 26 | 12.5 / 22 | 15 / 30 |
| e2e minutes, all runs (P) | 744 | 642 | 667 |
| full suite: calls in runs, minutes (P) | 16 in 8, 140 | 23 in 6, 54 | 0 |
| reruns of the same proof at one HEAD (C, `same_proof_same_head`) | 63 pairs, 80 min | 67 pairs, 84 min | about 9 pairs, 4 min |

## Top patterns

1. E2e iteration while reproducing or writing a spec: 1,260 calls, median 0.7 min, p75 1.8 (P); heaviest runs 9a99 146 min, 5970-r1 113, 5517-r1 111, 6187-r1 109.
2. `--repeat-each` 2 to 10: 171 calls, 573 min, 39 runs (P); ticket-tester 314 min in 13 of 18 runs, four runs with the same ladder 2/3/3/3/3/6/6/3; run 272d 7 tests × 5, twice, 23 min (C, plan 096 `measure/runs.md`).
3. Full suite and project-wide runs: 282 min, 142 of them with a local stack up (P); 7 suite reruns at one HEAD, 47.6 min (C).
4. Baselines measured again: 66 `baseline` lines in 36 runs, 24 at a sha already recorded (C); base runs outside batches about 297 min (P).
5. Reruns with nothing changed: 168 min (C); 36 e2e or batch reruns after a commit that was the only change, 27 min (P); stack or login work redone by another agent (`stack_login_agents`) 89 / 44 / 54 (C).

## Escapes

No confirmed escape (P). Five bug runs were followed by a ticket-tester run on the same subject: a test race, two findings classed pre-existing, one weak test green at the base too, one pass. No tracker was read, so escapes after merge are unmeasured.

## Fields that exist and fields that are missing

Exist: `kpi.phase_min.*`, `phase_cost.phases.<n>`, `time_map.{main,agents}.tests`, `counters.same_proof_same_head`, `counters.suite_runs_per_head`, `counters.stack_starts_and_idle`, `counters.heavy_overlap_machine`, `tests.{order,runs,dropped}`, `tests_signals.*`, `kpi.estimate.ratio`.
Missing: calls and minutes by kind; the repeat multiplier; reruns after a commit that cannot reach the test; suite minutes with a stack up; a baseline re-measured at one sha; an escape signal.
