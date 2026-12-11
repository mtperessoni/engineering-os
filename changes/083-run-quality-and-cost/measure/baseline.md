# Plan 083 baseline (S1)

What the slices are read against. Project `a`, closed runs started 2026-11-19 to 2026-12-11, read on 2026-12-11 at Core `ff4f9a2` plus the S1 changes (the derived lines re-derived the same day). Each cohort is cut by when the run started: before and after 2026-12-09, the first day after plans 075 to 082 shipped.

## How it was read

- **Decision metrics.** These are continuous per run. Each cell is the median with a 90% bootstrap interval (2,000 resamples, seed 83), from `collect.mjs --out`. An interval is shown only when n is 3 or more.
- **Guard metrics.** These are rates pooled over the cohort, from `tools/run-log/outcomes.mjs` (the S1 three outcomes).
- **Main-thread tokens** are total tokens minus subagent tokens, for runs whose session no other run shares. In a shared session, `tokens_agents` is a session sum while `tokens` is windowed, so the difference goes negative (15 of 18 ticket-tester runs share their session).

## Decision metrics (medians, 90% interval)

| Playbook | Cohort | Closed runs | USD | Main-thread tokens | Subagent tokens | Wall min | Active min | Owner turns | Peak context |
|---|---|---|---|---|---|---|---|---|---|
| bug-resolution | 11-19 to 12-08 | 16 | $27.52 [$23.68, $32.68] | 45.2M (n 13) [37.0M, 47.3M] | 31.5M [27.0M, 38.2M] | 160 [121, 202] | 114 [105, 182] | 6 [5, 7] | 0.4M |
| bug-resolution | since 12-09 | 1 | $18.02 | 61.6M | 29.7M | 121 | 111 | 4 | 0.5M |
| feature-development | 11-19 to 12-08 | 8 | $36.09 [$14.21, $44.71] | 33.1M (n 4) [27.8M, 49.5M] | 55.2M [46.4M, 74.7M] | 156 [72, 263] | 145 [70, 245] | 3 [2, 5] | 0.4M |
| ticket-tester | 11-19 to 12-08 | 14 | $8.14 [$6.99, $14.09] | 26.4M (n 2) | 54.5M [45.7M, 62.2M] | 124 [63, 125] | 41 [31, 60] | 3 [2, 3] | 0.3M |

pr-review (1 run) and run-audit (1 run) are left out: one run has no interval.

## Guard metrics (pooled rates)

| Playbook | Cohort | First-pass | Stopped to ask | Rework | Owner turns outside an answer (upper bound) |
|---|---|---|---|---|---|
| bug-resolution | 11-19 to 12-08 | 69% (11/16) | 38% (6/16) | 13% (2/16) | 7/16 |
| bug-resolution | since 12-09 | 0% (0/1) | 100% (1/1) | 0% (0/1) | 0/1 |
| feature-development | 11-19 to 12-08 | 75% (6/8) | 0% (0/8) | 0% (0/8) | 6/8 |
| ticket-tester | 11-19 to 12-08 | 64% (9/14) | 71% (10/14) | 7% (1/14) | 11/14 |

## What this baseline can and cannot say

- The cohort since 12-09 holds one closed bug run and no closed feature or tester run, so it cannot yet show whether plans 075 to 082 moved anything. The 11-19 to 12-08 cohort is the baseline the S2 to S5 field gates read against. Each gate needs about 10 runs of the new cohort for a median and 30 for a rate (plan Targets).
- Ticket-tester's main-thread tokens rest on 2 runs, because its runs share the bug run's session. S2 measures the main thread per phase from `phase_cost` rather than from this difference.
- R-SCOPE-01 still reads `unknown` on 42 of the 55 runs it judges, against 43 before S1. The early edits are files the run created (now `new` from the Write result) and files in reproduction trees that were deleted after the run (`gone`; git cannot class them later). Most unknowns come from shell commands whose target the parser cannot resolve. A tree that still exists is classed by git (`classifyEdits`).
