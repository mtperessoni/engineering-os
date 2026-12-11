# S6a: why bug-resolution test time grew from about 13 to about 34 minutes

Project `a`, bug-resolution runs started 2026-11-07 to 2026-12-10, read on 2026-12-11. Counts and minutes are computed from records, so each is confirmed as a count. A cause is probable unless the records alone settle it.

## The number itself

The derived lines in the Vault (`projects/a/metrics/runs/`) store no source for "13 to 34". This reconstruction matches it (probable):
- **About 13:** the 27 runs of 11-07 to 11-18 are v1 lines with no `minutes_agents`. Their test minutes (`minutes.tests`) average 12.4, and that is the main thread only.
- **About 34:** the v2 lines since 11-19 add the subagents' test minutes. The 13 runs of 12-01 to 12-08 average 35.0; the 8 runs of 11-19 to 11-30 average 43.3.

Bug-resolution has no test phase. "Test time" here means the minutes in the `tests` class of `collect.mjs` `classifyCall`, over the main thread and the subagents, in every phase.

## Method

1. Re-derive every run into the scratchpad, not the Vault:
   `node tools/eval/collect.mjs derive --projects C:/Projects/eos-vault/projects --project a --since 2026-11-07 --until 2026-12-11 --out-dir <scratch>`
   This read 99 runs. Transcripts before 11-11 have expired, so 19 of the 27 early bug runs could be read again.
2. Split each `tests` minute by:
   - kind, from the command: e2e (Playwright, the kit's runner); unit and static (jest, `tsc`, lint, build); full suite;
   - phase, with `phaseBounds` and `phaseAt`;
   - agent type.

   This uses `collect.mjs`'s own interval rule, the same one `timeSplit` applies, so the cohort totals equal the re-derived lines' main plus subagent `tests` minutes: 20.0, 43.3, 35.0 and 11.9.

The split script was a scratch file. Rerun it from this description, or ask for it to be kept.

## Test minutes per run (mean; calls per run after the slash)

| Kind and phase | A 11-11..11-18 (19) | B 11-19..11-30 (8) | C 12-01..12-08 (13) | C without the outlier run (12) | D since 12-09 (2) |
|---|---|---|---|---|---|
| e2e, repro | 6.1 / 6.3 | 15.9 / 21.4 | 12.7 / 16.9 | 8.9 / 13.5 | 3.0 / 6.5 |
| e2e, review | 4.2 / 3.7 | 6.3 / 6.4 | 10.0 / 14.5 | 8.9 / 14.9 | 2.6 / 7.5 |
| e2e, fix and diagnosis | 0.5 / 1.5 | 1.7 / 6.6 | 3.8 / 4.3 | 1.6 / 3.1 | 0.9 / 1.5 |
| e2e, intake and ship | 1.1 / 2.2 | 1.2 / 4.9 | 1.2 / 3.4 | 0.6 / 3.3 | 0 / 0.5 |
| unit and static, all phases | 7.3 / 17.0 | 16.6 / 28.4 | 6.2 / 20.3 | 6.1 / 20.0 | 4.9 / 23.0 |
| other (output reads, suite, rest) | 0.8 | 1.7 | 1.1 | 1.1 | 0.4 |
| **Total** | **20.0** (median 10.7) | **43.3** (median 41) | **35.0** (median 28) | **27.2** | **11.9** |

- The minutes per e2e call stay flat at about 0.7 to 1.0, so the growth is in the number of runs, not their speed.
- In B, the unit row's repro minutes (7.0) are mostly the e2e kit's wrapper (`run-pw.ps1 -Spec …`), which the kind split read as unit (probable).

## The causes, ranked by minutes added to the headline (12.4 to 35.0, +22.6)

| # | Cause | Minutes | Evidence | Label | Plan 085 lever |
|---|---|---|---|---|---|
| 1 | **Measurement.** The v1 lines leave out the subagents' test time. | +7.6 (12.4 to 20.0) | The 19 early runs re-derived with transcripts: mean 20.0 against the stored 12.4. Stored v1 lines have `minutes_agents` null on all 27; `wait-subagent` is non-zero on 17 of them, so subagents ran. | confirmed | None needed. S9 reads cohorts from v2 lines only and never against the v1 figure. |
| 2 | **More e2e runs while reproducing.** | +6.6 in C (+17 in B with the wrapper) | Repro e2e calls per run: 6.3 (A), 21.4 (B), 16.9 (C). B starts the day after `be69a6a` (plan 057, 11-18) removed the e2e run budget of "4 plus 2 per flow". Long calls (over 5 minutes) went from 1.0 min/run (A) to 4.7 (B) and 4.8 (C). D, after plan 071's "explore live with the Playwright MCP, then write the spec once" (`2faefea`, 12-03), is at 3.0 min and 6.5 calls (n 2). | counts confirmed; the budget removal and plan 071 as causes are probable | S4a: the reproduction know-how, cut by class and keeping "explore live, then write the spec once". No cap returns (owner memory: never block). Plan 084 M8 reads the reproduction minutes. |
| 3 | **The QA layer's e2e after review.** | +5.8 | Review-phase e2e: 3.7 calls and 4.2 min (A) to 14.5 calls and 10.0 min (C). `8d33c8b` (plan 066, 11-25) added a QA subagent that hunts beyond the ACs and reruns its Critical and High findings at the base. Every C run starts after it. Median review rounds after e2e went from 2 (A) to 3 (C) (`tests_signals.review_rounds_after_e2e`). | counts confirmed; the cause is probable | **None applied.** D1 (touched-flow e2e only at medium or high risk) would pull it, but it is owner-reserved and not applied. D5 (S6b, parallel subagents) shortens the wall clock, not the test minutes. |
| 4 | **One outlier.** | +7.8 of C's mean (overlaps 2 and 5) | the outlier run (`bug-resolution-r1`, `waiting-human`): 129.1 test minutes, 58 repro e2e calls, 53 test runs. C is 35.0 with it and 27.2 without; C's median is 28. | confirmed | None. A hard reproduction; read medians. |
| 5 | **E2e during fix and diagnosis.** | +3.3 | 1.5 calls and 0.5 min (A) to 4.3 calls and 3.8 min (C). Without the outlier run it is +1.1. | confirmed | S4b, fix know-how (probable). |

**Ruled out (confirmed):**
- **Unit, static and full-suite time.** It did not grow (7.3 in A, 6.2 in C), and the full-suite class is 0.1 to 0.2 min per run.
- **Flaky reruns.** Spec reruns total 15, 13 and 12 per cohort; the same failure twice happened 1, 4 and 1 times; green after a fail at most once.

So D2 (CI as the full-suite proof) saves almost no test minutes in project `a`'s bug runs (probable). The plan's "D1 and D2, about 15 minutes" would come from D1's review e2e, at most about 10 minutes on a low-risk run.

**Side costs outside the `tests` class (confirmed counts):**
- Stack and login rediscovered: 13, 16 and 30 per cohort.
- Ceiling hand-overs: 6, 17 and 14.
- These land in `env` and `records`, not in test time.

## What this can and cannot say

- Cohorts B to D overlap other changes: the e2e kit (plans 067 and 068, 11-26 to 11-27), the headless rule (11-24) and plan 071 (12-03). Causes 2 and 3 are dated to the nearest change, not isolated by an A/B.
- D holds 2 runs; it is a direction, not a rate.
- The 8 runs of 11-07 to 11-10 can no longer be re-derived (their transcripts expired), so A's 20.0 rests on 19 of 27 runs.
