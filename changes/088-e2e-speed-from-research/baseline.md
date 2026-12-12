# Plan 088, S1: the e2e baseline, runs started 2026-12-03 to 2026-12-11

Measured on 2026-12-12 and corrected the same day after an independent audit. The parser is plan 071's `analyze.mjs`, patched here (the browser prefix `mcp__(playwright|browser)__`, turns, snapshot calls and reads, browser calls inside the e2e window). `measure/build-runs.mjs` lists the runs of the e2e skills whose ledger starts in the window (25 runs, 24 with an e2e phase), `measure/export-runs.mjs` writes the committed numbers to `measure/baseline-runs.json` (no ticket key, no command text), and every table below is the output of `node measure/baseline.mjs`, recomputed from that file alone. The raw `results.json` and `runs.json` hold client command text, are git-ignored and are regenerated with `build-runs.mjs`, `analyze.mjs` and `export-runs.mjs` while the transcripts live (30 days).

Labels: minutes, turns, executions and token counts are measured from the transcripts. The split of agent time into categories, "discovery spec", "red followed by an edit" and the browser-call counts rest on the parser's heuristics (plan 071 checked its category labels at about 60% agreement with a hand check); claims that lean on them are marked probable.

Limits, quantified:
- **The runs.** 24 come from one Vault project folder and 1 from another (the folders are named by the run paths in the Vault, not here); `build-runs.mjs` reads every project folder of the Vault and keeps the runs of the e2e skills in the window (read only, on the owner's yes to S1).
- **The window.** It runs from the 071 go-ahead date. Plan 071's browser-tool slices landed from 2026-12-04 to 2026-12-07 (last: `c54623c`, 2026-12-07 12:09 -03:00), and plan 084's slices B and C landed on 2026-12-11 (`0a0021c`, 16:30 -03:00). Cohort B keeps the runs started between those two commits (18 of 24); cohort A is every run read.
- **Shared sessions.** Seven ticket-tester runs shared two sessions (four at 2026-12-08 00:50, three at 20:00). The parser keeps tool calls that name the ticket, but assistant messages without a tool call, and the busy time, belong to the whole session, so turns and the e2e share are overcounted for those runs. Cohort C is B without them (11 runs).
- **Sizes.** n is 24, 18 and 11, the IQRs are wide, and one feature run spans 53 hours of wall time (its active time is used).

## Result

Runs read: 25; with an e2e phase (cohort A): 24 (bug-resolution 10, feature-development 7, ticket-tester 7). Cohort B (started after plan 071's last browser-tool commit and before plan 084's slices B and C): 18. Cohort C (B without runs that shared a session): 11. Runs that shared a session: 7 of 24.

| Measure, per run (cohort A) | n | median | IQR |
|---|---|---|---|
| E2e phase, minutes | 24 | 44.1 | 28.4-58.9 |
| E2e share of busy time, % | 24 | 48.6 | 27.8-56.3 |
| Spec executions | 24 | 13 | 6.3-17 |
| Red executions | 24 | 5 | 2-8.3 |
| Minutes before the first spec run | 24 | 10.8 | 4.4-20.5 |
|   as a share of the e2e window, % | 24 | 22.5 | 12.4-36.5 |
| Minutes inside spec processes | 24 | 12.7 | 7.3-23.9 |
| Gaps after a red, minutes | 24 | 1.7 | 0.4-4.8 |
| Turns (assistant messages) in the e2e window | 24 | 165 | 97-217 |
| Browser tool calls in the e2e window | 24 | 24 | 7.5-40.5 |
| Snapshot calls | 24 | 1 | 0-2 |
| Reads of snapshot files | 24 | 1 | 0-3 |
| Input tokens in the e2e window, thousands | 24 | 21253 | 11251-31298 |
| Output tokens in the e2e window, thousands | 24 | 122 | 64.8-150 |
| Model seconds per turn (model minutes of the run x 60 / turns) | 24 | 7 | 5.6-8.3 |

Execution duration, median: red 63 s (n 136), green 31 s (n 172).
Runs that made a browser tool call in the e2e window: 20 of 24.
Discovery or probe specs: 20 of 320 executions (6.3%).
Red executions: 142 of 320 (44.4%); reds followed by an edit before the next run: 77 of 142.
Pooled shares of the e2e window (the way plan 071 reported them): before the first spec run 25.8%, inside spec processes 31.8%, gaps after a red 10.1%.

Reds by the first error line (heuristic classifier; plan 071 measured about 60% agreement with a hand check; intended reds are included):

| Cause | reds | share |
|---|---|---|
| other/unclassified | 53 | 37.3% |
| login/auth/tenant | 20 | 14.1% |
| value/API assertion | 20 | 14.1% |
| locator | 17 | 12% |
| UI assertion | 15 | 10.6% |
| test data/precondition | 6 | 4.2% |
| spec/script code error | 5 | 3.5% |
| env/server not up | 2 | 1.4% |
| timing/test timeout | 2 | 1.4% |
| kit/infra | 2 | 1.4% |

Reds on a locator, login or timing cause per run (plan 071's measure, about 3 before, target 1 or less): median 1, IQR 0-2, mean 1.6 (plan 071's 'about 3' is a mean: 179 such reds over 64 runs).

By playbook (median, cohort A):

| Playbook | n | e2e min | executions | turns | snapshot calls | min before first run |
|---|---|---|---|---|---|---|
| bug-resolution | 10 | 51.8 | 13.5 | 209 | 1 | 18.1 |
| feature-development | 7 | 65.4 | 16 | 133 | 0 | 9.4 |
| ticket-tester | 7 | 27.8 | 4 | 85 | 1 | 3.5 |

Sensitivity: the same medians in each cohort.

| Median | A (n=24) | B (n=18) | C (n=11) |
|---|---|---|---|
| E2e minutes | 44.1 | 38.1 | 51.2 |
| Spec executions | 13 | 8.5 | 13 |
| Red executions | 5 | 3 | 6 |
| Turns | 165 | 155 | 191 |
| Minutes before the first run | 10.8 | 10.8 | 16.4 |
| Snapshot calls | 1 | 1 | 1 |
| Model share of the e2e agent-time, % (pooled) | 41.8 | 43.2 | 44.3 |

Where the e2e agent-time goes (cohort A summed; categories under 0.5% left out):

| Category | minutes | share |
|---|---|---|
| model (thinking/generating) | 519 | 41.8% |
| spec run (red) | 200 | 16.1% |
| spec run (green/other) | 151 | 12.1% |
| waiting/polling | 102 | 8.2% |
| setup: login/env/port checks | 71.3 | 5.7% |
| browser MCP | 67.8 | 5.5% |
| other shell | 49.2 | 4% |
| run records (ledger/evidence/state) | 32.7 | 2.6% |
| setup: server/build/install | 26 | 2.1% |
| read output/code via shell | 14.6 | 1.2% |

Waiting, polling, login, env, port, server and build together: 16%.

## Against plan 071's baseline and targets (2026-12-03, 64 runs)

Plan 071 reported its shares pooled over the runs, so the pooled values are used for them.

| Measure | 2026-12-03 | Now, cohort A (B; C) | 071 target | Met |
|---|---|---|---|---|
| E2e phase, median minutes | 42 | 44.1 (38.1; 51.2) | 25 or less | no |
| Spec executions per run, median | 12.5 | 13 (8.5; 13) | 6 or less | no |
| Red execution, median | 79 s | 63 s | 30 s or less | no, lower |
| Green execution, median | 43 s | 31 s | not set | lower |
| Discovery or probe executions | 28% | 6.3% | 0 where the browser tool is available | no, much lower (probable) |
| Runs that used the browser tool | 2 of 64 | 20 of 24 (a call in the e2e window) | all | not yet |
| Before the first spec run, pooled | 25% | 25.8% | not set | about the same |
| Inside spec processes, pooled | 45% | 31.8% | not set | lower |
| Gaps after a red, pooled | 9% | 10.1% | not set | about the same |
| Reds on a locator, login or timing cause per run | about 3 (a mean) | mean 1.6, median 1 (probable: a heuristic classifier, 37% of reds unclassified) | 1 or less | median yes, mean no |

## What it says

1. **The browser tool and exploring first were adopted and made each execution faster; the e2e minutes show no clear change** (probable). Adoption rose from 2 of 64 runs to 20 of 24 and discovery specs fell from 28% to 6%; the median e2e phase is 44.1 minutes against 42, but cohort B gives 38.1 and cohort C 51.2, with wide IQRs, so this data neither shows a gain nor excludes one. Plan 071's decision D8 keeps R-TEST-05 only with a measured gain of about 10%: this baseline does not show one on the minutes, and it shows the faster executions and the lower share of discovery specs. Keeping the rule is the owner's decision (plan 088, questions).
2. **The model between tool calls is the largest share of the e2e agent-time** (probable): 41.8% in cohort A, 43.2% in B and 44.3% in C, against 28.2% in spec runs (16.1% in red ones). A run makes a median of 165 turns in its e2e window (measured; 155 in B, 191 in C), and the model takes a median of 7 s per turn by the same category split. This fits Slack's finding that turns dominate the cost of an agent run; Slack measured cost and we measured time.
3. **Snapshots are not the problem** (probable: the counts rest on tool names and path patterns): a median of 1 snapshot call and 1 read of a snapshot file per run. The count misses the snapshot the browser tool attaches to an action's result, but the pinned tool writes that one to a file, so it enters the context only as a link.
4. **Reds drive the loop** (probable): 142 of 320 executions were red (44%), and 77 of those reds were followed by an edit before the next run.
5. **Setup and waiting add up** (probable): waiting and polling, login, env and port checks, and server and build are 16% of the e2e agent-time, about 7 minutes of a 44-minute window. The kit's `stack`, `session` and `smoke` scripts remove this, and the project's kit does not have them yet (plan 084, slice D).
6. **Bug-resolution carries the turns** (measured medians, n of 7 to 10): 209 turns and 51.8 minutes, against 133 turns and 65.4 minutes for feature-development and 85 turns and 27.8 minutes for ticket-tester; bug-resolution has the longest time before the first spec run, 18.1 minutes.

## What this changes in plan 088

- S1 is built; the plan's slice log says what in its Done-when is met and what is not.
- S4 (a snapshot-mode trial) stays conditional. Its stated condition, "snapshots or exploration turns dominate", is met for the turns and not for the snapshots, and the trial would act only on snapshots; so the owner decides after S3 whether a trial is worth running.
- S2 (the project's kit on the current template) keeps the best support: it removes the setup and waiting share. It needs a session opened in the project.
- S3 compares the same measures, with the same three cohorts, after 10 runs since 2026-12-12.
