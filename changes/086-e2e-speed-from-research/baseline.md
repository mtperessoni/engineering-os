# Plan 086, S1: the e2e baseline, 2026-12-03 to 2026-12-11

Measured on 2026-12-12 with `measure/analyze.mjs` (plan 071's parser, patched here: it now counts `mcp__browser__*` as the browser, and adds turns, snapshot calls, snapshot-file reads and minutes before the first spec run), over the 25 runs of the e2e skills whose ledger starts in the window (`measure/build-runs.mjs`, 2026-12-03 to 2026-12-11; 24 had an e2e phase). The window sits after plan 071 and before plan 084's slices B and C. Per-run numbers without ticket keys are in `measure/baseline-runs.json`; the tables below are the output of `measure/baseline.mjs`.

Labels: the minutes, turns and token counts are measured from transcripts; the split of agent time into categories and "discovery spec" are heuristics (plan 071 checked its category labels at about 60% agreement with a hand check). Limits: seven ticket-tester runs of 2026-12-08 shared two sessions (four at 00:50, three at 20:00), so their e2e windows are attributed by the ticket key and may overlap; one feature run spans 53 hours of wall time (its active time is used).

## Result

Runs read: 25; with an e2e phase: 24 (bug-resolution 10, feature-development 7, ticket-tester 7).

| Measure (per run with an e2e phase) | n | median | IQR |
|---|---|---|---|
| E2e phase, minutes | 24 | 44.1 | 28.4-58.9 |
| E2e share of busy time, % | 24 | 48.7 | 27.8-56.3 |
| Spec executions | 24 | 13 | 6.3-17 |
| Red executions | 24 | 5 | 2-8.3 |
| Minutes before the first spec run (inside the e2e window) | 24 | 10.8 | 4.3-20.5 |
|   as a share of the e2e window, % | 24 | 22.5 | 12.4-36.5 |
| Minutes inside spec processes | 24 | 12.7 | 7.3-23.9 |
| Gaps after a red, minutes | 24 | 1.6 | 0.3-4.7 |
| Turns (assistant messages) in the e2e window | 24 | 165 | 97-217 |
| Browser tool calls | 24 | 24 | 7.5-40.5 |
| Snapshot calls | 24 | 1 | 0-2 |
| Reads of snapshot files | 24 | 0 | 0-0 |
| Input tokens in the e2e window, thousands | 24 | 21253 | 11251-31298 |
| Output tokens in the e2e window, thousands | 24 | 122 | 64.6-150 |

Execution duration, median: red 63 s (n 136), green 30.7 s (n 172).
Runs that reached a screen through the browser tool: 20 of 24.
Discovery or probe specs: 20 of 320 executions (6.3%).
Reds followed by an edit before the next run: see results.json (editsAfter); counted here: 77 of 142.

By playbook (median):

| Playbook | n | e2e min | executions | turns | snapshot calls | min before first run |
|---|---|---|---|---|---|---|
| bug-resolution | 10 | 51.8 | 13.5 | 209 | 1 | 18.1 |
| feature-development | 7 | 65.4 | 16 | 133 | 0 | 9.4 |
| ticket-tester | 7 | 27.8 | 4 | 85 | 1 | 3.5 |

Where the e2e agent-time goes (all runs summed):

| Category | minutes | share |
|---|---|---|
| model (thinking/generating) | 520 | 41.8% |
| spec run (red) | 200 | 16.1% |
| spec run (green/other) | 150 | 12.1% |
| waiting/polling | 102 | 8.2% |
| setup: login/env/port checks | 71.7 | 5.8% |
| browser MCP | 67.7 | 5.4% |
| other shell | 49.2 | 4% |
| run records (ledger/evidence/state) | 32.6 | 2.6% |
| setup: server/build/install | 26.1 | 2.1% |
| read output/code via shell | 14.6 | 1.2% |
| read/search code & docs | 5.8 | 0.5% |
| write/edit spec & helpers | 2 | 0.2% |
| other tool (Agent) | 1 | 0.1% |
| other tool (AskUserQuestion) | 0.6 | 0% |
| other tool (ToolSearch) | 0.1 | 0% |
| edit other files | 0.1 | 0% |
| other tool (SendMessage) | 0 | 0% |
| other tool (Skill) | 0 | 0% |
| other tool (TaskStop) | 0 | 0% |

Seconds per turn inside the e2e window, median: 18.2 (IQR 14.2-24.4).

## Against plan 071's baseline and targets (2026-12-03, 64 runs)

| Measure | 2026-12-03 | Now (n=24) | Target | Met |
|---|---|---|---|---|
| E2e phase, median minutes | 42 | 44.1 | 25 or less | no |
| E2e share of busy time | about 50% | 48.7% | not set | no change |
| Spec executions per run, median | 12.5 | 13 | 6 or less | no |
| Red execution, median | 79 s | 63 s | 30 s or less | no, but lower |
| Green execution, median | 43 s | 30.7 s | not set | lower |
| Discovery or probe executions | 28% | 6.3% | 0 where the browser tool is available | not yet, much lower |
| Runs that reached a screen through the browser tool | 2 of 64 | 20 of 24 | all | not yet, adopted |
| Time before the first spec run | 25% of the e2e time | 22.5% (10.8 min) | not set | about the same |

## What it says (confirmed unless marked)

1. **The browser tool and exploring first worked on adoption, and not on the minutes.** The tool is now used in 20 of 24 runs, discovery specs fell from 28% to 6%, and each execution is faster. The e2e phase still takes 44 minutes and 13 executions, so nothing in plan 071 cut the time a run spends on e2e.
2. **The largest part of the e2e time is the model between tool calls, not the specs.** 41.8% of the categorised agent time is the model thinking and generating, against 28% inside spec runs (16% in red runs, 12% in green). A run makes a median of 165 turns in its e2e window, about 18 s each. This is the Slack finding (cost is turns times resent context) shown in our own runs.
3. **Snapshots are not the problem.** The median is 1 snapshot call per run and 0 reads of snapshot files, so a snapshot-mode switch (lever L2) has nothing to save. Plan 086's conditional S4 is a no-go on this data.
4. **Reds still drive the loop.** 142 of 320 executions were red (44%), and 77 of those reds were followed by an edit before the next run (heuristic).
5. **Setup and waiting add up.** Waiting and polling is 8.2% of the time and login, env and port checks 5.8%, server and build 2.1%; together 16%, about 7 minutes of a 44-minute window. This is what the kit's `stack`, `session` and `smoke` scripts remove, and the project's kit does not have them yet (plan 084, slice D).
6. **Bug-resolution carries the turns.** Its median is 209 turns and 51.8 minutes, against 133 turns and 65.4 minutes for feature-development and 85 turns and 27.8 minutes for ticket-tester. Bug-resolution has the longest time before the first spec run (18.1 min), which is the exploration and the reproduction.

## What this changes in plan 086

- S1 is done.
- S4 (snapshot mode) is closed as no-go: its precondition, snapshots or exploration turns dominating, is not met on snapshots.
- S2 (the project's kit on the current template) stays the lever with the best support: it removes the setup and waiting share and the redoing of login and stack. It needs a session opened in the project.
- S3 compares the same measures after 10 runs since 2026-12-12; the new questions it must answer are whether turns per e2e window and minutes before the first run fall.
