# Plan 084: test loops and kit reach: a reruns signal that reads runs right, the kit first, no restart over a run in flight

Status: slices A, B and C built on 2026-12-11; D (the project's kit upgrade) and the field read wait for a session in the project. Owner's yes in the session of 2026-12-11 ("Siga em frente, implemente as correções").

**Request** (Portuguese, translated): find the root cause of the bottlenecks in the skill runs (instructions, or missing ones; agents lost in tests, repeating tests), map the last runs, then fix them with clear metrics that prove the fixes worked.

## Diagnosis (2026-12-11, project a, 54 runs from 11-19 to 12-11)

- **The reruns signal misread the runs.** It counted 216 spec reruns with nothing changed. A hand-labelled sample of 7 sessions showed 94 of 106 were not reruns (confirmed):
  - commands that only quote the runner (evidence and ledger writes, strings, heredocs);
  - a wrapper (`run-pw.ps1`) it did not recognise;
  - edits by `node -e`;
  - base and HEAD swaps;
  - `--grep` and line selections;
  - a data tool's mode.
- **The kit did not reach the agents that test.** Only 2 of about 35 sampled tests agents ran the kit's brief (confirmed). The reproduction, fix and build briefs did not route to it: `shared/qa.md` B6 binds the QA layer only.
- **The project's kit is on the template before plan 079** (a single `catalog.md`, with no `stack`, `session`, `learn` or `--from-diff`). Since kit v1, more agents redo stack and login: 3 per bug run, against 2 before; 6 per tester run, against 1 (M5 below).
- **Two loop rules lived only in the QA layer:** "the same failure after a named change is a gap" and "a fail then a pass with no change is flaky". In the sample, 5 of 106 were real faults of this kind. In one case, a continuation restarted a run its predecessor left in flight.

Out of scope: plan 083's slices (metrics S1, reproduction S3, evidence S4, design S5), review standards, proof bars, blocking a run on a metric.

## Slices

1. **A. Reruns signal and derived lines** (built). Changes to `tools/run-log/signals.mjs`:
   - commands are split outside quotes, and heredoc and here-string bodies are dropped;
   - a runner counts only outside quotes or under a launcher (`& "x.ps1"`, powershell, Start-Process); `run-pw.ps1` is recognised; variables set in the same command are expanded;
   - a script write, a stack start or stop, and a browser click or fill change the state;
   - the run key holds the env set before the runner and the test selection.

   Two new faults are read from the runs' output: `green_after_fail` and `same_failure` / `past_same_failure`. `collect.mjs derive` writes `tests_signals` and `handovers` into each run's line, so a cohort reads them after the transcripts expire. `measure/cohort.mjs` prints the scorecard.
2. **B. Kit first and the loop rules for every tests subagent** (built). `shared/brief-common.md` gets two blocks, written as the outcome contract asks (goal, reason, a default with its escape hatch, rules cited where they live):
   - **Kit first**: `qa.md` B6 holds for every tests agent. Its goal is to use what the kit knows rather than find it again; the kit's brief is the default first read, and the report says why a run started elsewhere.
   - **Test loops**: loops end where `qa.md` B4 and `ac-verify.md` §1 end them. A gotcha says that N separate runs of one spec paid N logins, and that the project's runner repeats a spec in one invocation.

   Every executor brief reads `brief-common` first.
3. **C. Hand-over of a run in flight** (built). The Ceiling block's state file names each run still in flight with its PID and output file, and a successor reads that output first.
4. **D. The project's kit on the current template** (waiting). `/e2e-kit` upgrade with `migrate-catalog`, in a session opened in the project ([R-PROJ-01]).

## Metrics

They are read with `measure/cohort.mjs` on the lines of `collect.mjs derive` and `collect.mjs --out`:
- **Per-run metrics:** each cohort's median with its IQR, plus the 90% bootstrap interval of the difference.
- **M4:** a pooled share. It is a diagnostic with no verdict, because it measures a step rather than an outcome (outcome-contract §6). The outcome it serves is M5.
- **Verdict:** "met" only when the target holds and the whole interval is on the better side.

| # | Metric | Baseline: bug-resolution, kit v1 (12-02 to 12-11, n=11) | Target | Proves |
|---|---|---|---|---|
| M1 | Precision of the reruns signal on the 7 labelled sessions | 11% before slice A | 90% or more | A |
| M2 | Reruns with nothing changed, per run (median) | 0 [IQR 0-1] | 0.3 or less | B, C |
| M3 | Green after a fail, plus kept running past the same failure, per run | 0 [IQR 0-0] | 0 | B |
| M4 | Tests agents whose first read is the kit brief (diagnostic) | 26% of 42 agents | none (a step, read beside M5) | B |
| M5 | Agents other than the first redoing stack or login, per run | 3 [IQR 2-3] (before the kit: 2) | 1 or less | B, D |
| M6 | Ceiling hand-overs, per run | 1 [IQR 0-1] | 0.5 or less | B, C |
| M7 | A continuation restarting a run in flight | 1 case in the sample | 0 (audit judges) | C |
| M8 | Reproduction minutes (median) | 25 [IQR 17-34] | 20 or less | B, D |
| M9 | Subagent test minutes, per run | 20.4 [IQR 13.6-26.8] | 18 or less | B, D |
| M10 | USD per run (median) | $28.04 [IQR 25.83-32.13] | $22 or less | joint |

The ticket-tester baseline (n=7) is M4 30% of 53 agents, M5 6 per run (1 before the kit) and M2 1 per run. The guards are plan 083's (J1, first pass, the not-reproduced share, J8, J3): none may drop beyond its interval.

**Reading.** The cohort is the runs started after the commit that installs B and C (and after D, for M5, M8 and M9), read at 10 bug runs. B, C and D land within the same week, so M10 is logged as a joint effect.

## Eval on a past ticket

Owner's ask: replay a ticket already done whose metrics were bad, with the new agent, and compare.
- **Ticket:** the one of run bug-resolution-20261207-36fa (project a, done; the key is in its run folder). Its original metrics: M4 1/5, M5 4, M6 1, M8 17, M9 19.8, $33.
- **Arm:** reproduction phase only (steps 7 to 10, the phase the loops live in) at the run's base, with the installed skill after B and C.
- **Graded by:** `log.mjs signals` and `cohort.mjs` against the original run's line.
- **Where it runs:** a replay drives the project's stack and TEST environment and writes in the project's kit, so it runs in a session opened in the project ([R-PROJ-01]).
- **How much it proves:** one trial is a probe, not a gate (EDD §2: a gate needs at least 2 trials per arm). The gate stays the field read above.

## Log

- 2026-12-11: diagnosis from the run audit, the signals of 43 sessions and a hand-labelled sample of 7. Owner's yes to the plan in the session.
- 2026-12-11: A, B and C built test-first; each new test was red at its base.
- 2026-12-11: M1 graded by the subagent that labelled the sample:
  - first grading: 10 of 17, from which the remaining fixes came;
  - after them: 12 of 13 flagged reruns real (92%), counting 4 k-of-N repeats run as separate invocations, which the new **Test loops** block makes a fault; 8 of 13 under the labels from before that rule.
  - The one false positive left is a read tool rerun after a wait (no command shows the data changed).
  - Known misses: a fail inside a multi-spec run whose output has no failed-test lines (the kit's summary format), and a rerun after a data change done in the browser.
- 2026-12-11: review 2/5.
  - Round 1: 2 High and several Medium findings (runner forms the split missed, outcome misreads), all fixed with a test each.
  - Round 2: no Critical or High. Fixed: a Windows path ending in a backslash, a launcher called by its full path, interrupted tests counted as failed, an echoed exit code only at a line start.
  - Accepted Low:
    - a bare launcher word inside an evidence command;
    - the "up to 5 runs as `--repeat-each`" wording sits in `brief-common.md`, not in `reproduction.md`, which plan 083 owns.
- 2026-12-11: slice A to C committed as 0a0021c. Full suite: 2,960 tests, 0 fail.
- 2026-12-11: the owner asked whether the changes follow the outcome contract. They did not, in five places. Four are fixed and one stays open:
  - **Kit first** fixed the order of work. It now states B6's goal, and the read order is a default with its escape hatch.
  - **Test loops** restated `qa.md` B4 and `ac-verify.md` §1 and named a runner flag. It now cites B4, the Loop guards (the attempt ceiling) and §1a, and names the runner by its role.
  - The test pinned sentences of method. It now checks structure only: the blocks exist and the rules they cite exist.
  - M4 measured a step. It is now a diagnostic with no verdict, and M5 is the outcome.
  - Open: the rule is not replayed yet. The probe in "Eval on a past ticket" above stays open.

  This also settles the second accepted Low of round 2 (the `--repeat-each` wording).
- 2026-12-11: independent review of that rework. One High: the attempt ceiling lives in `qa.md`'s Loop guards, not in B4, so the fix and build briefs would have lost it. One Medium (B6's own order against the default) and seven Lows. All are fixed.
  - Out of scope, reported: `qa.md` B6 itself still fixes the QA layer's read order with no escape hatch.
