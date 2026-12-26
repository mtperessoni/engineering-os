# Plan 107: the three delivery skills at half the time and half the cost, every step auditable

**Status:** paused by the owner 2026-12-25, not started. Its base was to be plan 106's final text, which was rejected ([plan 106](../106-real-task-eval-loop/plan.md)), and its three unseen tickets have been used. To resume: new tickets, the text on main as the base, and L1 (reasoning effort) alone first, as the cheapest lever still unmeasured. Size L. The text below is the proposal as written before that result.

## Request

The owner: make the skills 100 % faster and more efficient, with the same or better quality than today, less time and fewer tokens, and fully auditable. Read here as: feature-development, bug-resolution and ticket-tester deliver the same work in half the time and at half the cost.

## Where a run spends today

Real past tickets rerun by plan 106's `run.mjs`: Sonnet 5.6 main thread, high effort. `v105` is today's text on main; `n6` is the latest plan 106 text with a trial on all three cases. Medians of one to three trials, so they show a direction (confirmed: [measure/baseline-2026-12-25.txt](measure/baseline-2026-12-25.txt), from [measure/split.mjs](measure/split.mjs); quality from plan 106's `score.mjs`).

| | Bug: `v105` / `n6` | Feature: `v105` / `n6` | Ticket to test: `v105` / `n6` |
|---|---|---|---|
| Result of 10 | 9.0 / 9.0 | 8.0 / 10.0 | 10.0 / not graded |
| Escaped defects per trial | 0 / 0 | 2 / 0 | 0 / not graded |
| Wall minutes | 5.8 / 12.4 | 10.6 / 14.6 | 8.2 / 12.0 |
| ... the model writing and thinking | 3.3 / 5.7 | 4.3 / 5.5 | 4.8 / 5.5 |
| ... waiting for tests, lint and types | 1.2 / 3.6 | 3.4 / 5.5 | 0.7 / 6.0 |
| ... waiting for the reviewer | 1.0 / 2.5 | 0.9 / 1.4 | none |
| Cost | $1.66 / $2.54 | $1.69 / $2.04 | $1.31 / $1.60 |
| No skill: result, minutes, cost | 8.7, 9.8, $1.16 | 8.0, 19.9, $0.72 | 10.0, 13.5, $1.01 |

1. **The better text is the slower one** (confirmed for these trials): on the feature, `n6` lets no defect escape where `v105` lets two, and takes 1.4 to 2.1 times as long over the three cases, mostly in test runs. Plan 106 changed that text again (`n7`, `n8`); its final speed on these cases is not measured. So this plan has to win back that time and then halve today's.
2. **The model's own output takes 3.3 to 5.7 minutes of every run, and its reasoning effort was never measured here** (confirmed: practice-watch's effort proposal is still open).
3. **Code reading fills the context, not the skill text** (confirmed): 88 to 146 KB against 12 to 42 KB. No skill reads as much, so cutting text alone cannot halve the cost.
4. **The skills cost 1.3 to 2.3 times what no skill costs** (confirmed). On a build, the Opus reviewer is 22 to 30 % of it. A run also starts with 11k tokens more in context (41k against 30k), probably the global rules, hooks and skill listing.

## Goal

| Skill | Time today → goal | Cost today → goal |
|---|---|---|
| bug-resolution | 5.8 → 2.9 min | $1.66 → $0.83 |
| feature-development | 10.6 → 5.3 min | $1.69 → $0.85 |
| ticket-tester | 8.2 → 4.1 min | $1.31 → $0.66 |

**Whether half is reachable is not known yet.** Cost is the harder one: on the bug and the ticket to test, half means cheaper than the model with no skill. S0 ends with a forecast from real numbers. The final report gives the percentage reached per skill.

## What changes

| # | Lever | Acts on | Limit |
|---|---|---|---|
| L1 | Main thread at medium effort, through the skill's `effort` field; low only if medium holds | the model's time, cost | The docs do not say whether the field survives an owner stop: S0 checks it first |
| L2 | The reviewer at medium effort, in `agents/eos-reviewer.md` | review wait, cost | It stays Opus and `review-standards.md` is untouched. Needs decision 3 |
| L3 | Outcomes, not steps: no result produced twice for the same state, no idle wait while independent work is left, no command without a time limit | tests, waits | Every proof still runs at the commit that ships |
| L4 | `ledger.mjs` prints only what the run needs next | context | The records on disk stay the same |
| L5 | The shared files hold no section these skills do not use | context | No boundary or proof line is cut |

A slow command that belongs to one repository goes to that project's environment map, not to the skill.

## How it is audited

- **Written before it runs.** Each experiment is a line in `experiments.jsonl` (lever, base, cases, trials, keep rule), committed first; every trial records that commit's SHA.
- **Raw evidence kept and hashed.** For each trial: transcript, final diff, `grade.json` and the judge's output, each with its SHA-256 in `experiments.jsonl`. They hold client data, so they stay in the work folder outside the repository until the owner says otherwise.
- **Numbers recomputed.** `score.mjs --check` recomputes time, cost and context from the transcripts and the scores from the stored grades, and fails on any difference. A judge's opinion cannot be recomputed: it is only hash-checked, and the report says so.
- **One lever, one commit**, naming its experiment, so it can be reverted alone; L3 to L5 are one bundle and one commit. Rejected levers stay in the file with their numbers.
- **Blind quality.** Hidden tests, plus a judge who sees shuffled outputs and never the version.

**Keep rule, fixed now.** Against the S0 base: no case loses result or gains an escaped defect; no limit is crossed; pooled median time or cost falls by at least 10 % and by more than the base's own spread between trials; the other of the two does not get worse. Anything less is reverted.

## Slices

Five trials per case and version, two at a time, never beside plan 106's trials or a grading, because a loaded machine changes the times.

| Slice | Work | Trials | Time | Cost |
|---|---|---|---|---|
| S0 Base | `split.mjs` folded into `score.mjs` with `--check`; the effort probe; plan 106's final text (the base) and `v105` measured; a second ticket-tester case, because every graded trial of the current one scores 10. **Stop: base numbers and forecast** | 31 | 185 min | $57 |
| S1 Effort | L1 on four cases; L2 on the two builds and on the planted defects of `evals/review/`. Low effort, if tried, adds about 60 min and $20 | 30 | 115 min | $49 |
| S2 Waits and context | L3 to L5 as one bundle, kept or reverted whole. **Stop: what was saved so far** | 20 | 55 min | $22 |
| S3 Final | Text frozen; new, base and `v105` interleaved on plan 106's three unseen tickets. Its no-skill trials are shown as context only, being from another day | 45 | 185 min | $68 |
| S4 Close | Grading and blind judges of all slices, independent review, `RESULTS.md`, lessons in `efficiency.md`, commit on main | none | 55 min | $18 |

**Estimate:** 595 minutes, about 10 hours, nearly all of it unattended trials; about $215 as Claude Code reports cost (probable).

**Early stop:** if S1 and S2 together save under 25 % of both time and cost, the work ends before S3, at about $130.

**The unseen tickets stay unseen:** the session that tunes reads neither those tickets nor plan 106's results on them until S3 ends.

## Out of scope

The other playbooks (S1 checks the reviewer's change for those that use it); the proof bars and the owner stops; the owner's settings, connectors and personal skills; plan 106's own changes.

## Done when

1. On the unseen tickets, each skill's median time and median cost are at or under half of `v105`'s: six results, each met or not met with its percentage.
2. On every case the result is no lower and the escaped defects no more than **both** `v105`'s and the base's, and the blind judge prefers neither of them.
3. `score.mjs --check` exits 0 over the published numbers, and a fresh reviewer rebuilds the final table from `experiments.jsonl` and the raw trials alone.
4. The independent review leaves no Critical open, and each High is fixed or put to the owner.

**Limit of the proof:** five trials on three tickets catch a large loss of quality, not a small one. The field check of decision 4 is what confirms it on real work.

## Owner decisions

1. **Scope:** the three delivery skills now, the others after the result. *Recommended.*
2. **Spend:** (a) five trials per version, about 10 hours and $215, with two stops where you can end it. *Recommended.* (b) Three trials, about 6 hours and $130: only large differences would show, and "same quality" would rest on little.
3. **Reviewer effort (L2):** plan 077's decision 6 says effort per subagent does not change without real-run data. Let L2 be tested, and ship it only on your yes to its numbers. *Recommended.* Otherwise L2 is dropped.
4. **Field check:** let this work read the run records of the project where the skills are used most, counts only, to compare the first 10 real runs after release with the runs before. *Recommended.* It is another project, so it needs your yes (R-PROJ-01).

It starts when plan 106 ends: both change the same files and use the same machine.

## Log

- 2026-12-25: independent review of the first draft, 13 findings (6 High, 6 Medium, 1 Low), all applied: the base gets its own trials, `n6` is shown, the keep rule is above the noise, the final bar is both texts, L2 is an owner decision, background waits are measured, the costs of grading are in. The corrected plan was not reviewed again.
