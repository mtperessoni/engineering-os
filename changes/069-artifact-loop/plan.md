# Plan 069: run records derived at checkpoints, and a learning loop that measures

Status: approved by the owner on 2026-12-02 ("Defina métricas claras, implemente todas as correções, comite elas, mande para a remote e depois rode um evaluation. Pode rodar tudo em modo automático ... Siga todas as suas recomendações"). Every decision below runs on its recommended option, as the owner said. Size L ([R-DEL-05]): it changes the run contract, `ledger.mjs`, the eval tools and the playbooks' record steps. Session `engineering-os-8f`, worktree `engineering-os-069`, branch `plan-069`.

## Why

An end-to-end audit of the artifact layer on 2026-12-02 (78 derived runs of projects `a` and `c`, 90 run folders, 553 run notes, the eval suites and the learning chain) found:

- **Capture is strong, consumption is weak.** A run can be rebuilt end to end (hypotheses refuted with evidence, gates, owner words, deviations with IDs). But no run-audit has run since 2026-11-18, 83 note candidates reached no audit, 23 case drafts became 1 grader, no judge was ever calibrated, and no rule change was proven by an eval.
- **Records cost 22.5% of the main thread's active time** (549 of 2,435 active minutes), about 7 minutes per run. The cost driver is the number of turns, not bytes: a run makes 58 record calls (median) of its 140 tool calls (40%), at 6.5 s each, and 76% of the turns that write a record make only that one call.
- **Much of it is written more than once.** 49% of `step` lines restate an `evidence` line of the same step; 346 of 661 `answer` lines (52%) repeat the same words in the same minute; 1,110 `process` lines (15% of all lines); 148 `-snap` lines restate `state.yaml`; 43% of the lines of `report.md`, `final-message.md` and the sheets restate a labelled ledger claim; 88% of the IDs the final message cites are in `report.md` too; sheets and the final message are written to a file and then printed (two generations); `checks.mjs budget` is called 112 times though every `append` already prints the budget.
- **What an audit needs is missing.** No run records its tokens or the Core version it ran on; ledger times are append times, so a subagent's phase lands in one millisecond; failed gates often have no summary; notes do not name their run; the digest's check commands are cut at the scratchpad prefix; `fidelity_questions` and `g1_coverage` are empty in all 67 derived lines.

The harness already writes every message, tool call, owner turn, commit and subagent to the session transcript as it happens. So facts need not be authored: a tool derives them at checkpoints, and the run authors only judgments ([R-ART-02]). The status stays current at every gate, and between two checkpoints the transcript itself holds what happened.

## Metrics

Baselines are from the 2026-12-02 audit; the measurement scripts and their output are in this folder (`measure/`).

| ID | Metric | How measured | Baseline | Target |
|---|---|---|---|---|
| M1 | Records share: main-thread active minutes on records / active minutes | `collect.mjs derive` `records_share`, median over runs | 22.5% (78 runs) | at most 15% (revised from 10% by the slice 1 replay, Log) |
| M2 | Record tool calls per run | transcript count of calls classified `records`, median | 58 | at most 40 (revised from 20, Log) |
| M3 | Ledger lines per run | `ledger.jsonl` lines, median | measured in `measure/` | at least 25% fewer |
| M4 | Derivation fidelity: facts a tool derives from the transcript that match the authored ledger | replay over the 78 runs, per fact kind | n/a | at least 95% per kind it takes over |
| M5 | Resume fidelity: a run stopped mid-phase shows its status | fixture test: `checkpoint --catch-up` and the cockpit read the right `next` and open items | n/a | pass |
| M6 | Audit power: runs whose first failure and stall point an audit can name from the records | run-audit r5 | not measured | at least 90% |
| M7 | Cost and version per run: derived lines with tokens and the Core SHA | `metrics/runs/*.jsonl` | 0% | 100% of new runs |
| M8 | Judge calibration: fidelity-judge TPR and TNR against owner answers | `calibrate.mjs --field` | never computed | printed, with n |
| M9 | Regression: one command runs the regression suite with k trials and records pass^k | `runner.mjs --suite regression --trials 3` | none | runs, records pass^3 |
| M10 | `validate` pass rate of runs created after this plan | `ledger.mjs validate` | 72% (65/90) | at least 95% |

M1, M2, M3, M6 and M10 need new field runs: they are measured at run-audit r5, never a gate for landing.

## Decisions (the owner: "Siga todas as suas recomendações")

- D1. The legacy lessons (509 inbox bullets, the 127-row triage, the 10-entry promotion queue) are archive input: out of every count; run-audit cites one only when it matches a category. No inbox file is moved or edited.
- D2. The Kit retro stays; its eval is rerun with 3 trials per arm (slice 6).
- D3. Plan 060's slice 5 (red before, green after, counted at the next audit) folds into slice 5 here; its slices 3, 4 and 6 stay in plan 060.
- D4. A checkpoint runs at every gate and at every subagent return.
- D5. A sheet and the final message are written once, checked by the same `append --check`, then printed (revised by the slice 1 replay and the design review, Log: the printed text is an owner-language rendering, not a copy).
- D6. `report.md` stays authored; no generated sections (revised, Log: the story and the cockpit derive the timeline on read, and the review found generated sections would copy the ledger).

## Slices

1. **Derive and prove (offline).** `tools/run-state/derive.mjs`: from a session transcript slice, the owner turns, commits, pushes and PRs, background processes, dispatches (brief and answer), and the last assistant text before a gate. Replay over the 78 runs: per fact kind, how many authored lines a derived line matches (M4), and the lines and calls it would save (M2, M3). A kind under 95% stays authored.
2. **Checkpoint.** `ledger.mjs checkpoint <run>`: reads the transcript from the offset in `state.yaml`, appends the derived facts with their event time, copies sheets and briefs, takes the run's judgment lines (gate, evidence, steps) in the same call, syncs `state.yaml`, validates and prints the progress line. `--catch-up` on resume. Ledger cuts: a `step` line may carry its evidence (`claim`, `status`, `artifact`: one line, its id `E-<step>`); one `answer` line per owner turn with `items`; one `process` line per command with `pids`; snapshots derived (an `E-…-snap` citation resolves to the gate line's time); new `learning` lines refused. Contract and playbook text: one response per checkpoint, Edit never rewrite, the brief written once, `checks.mjs budget` calls dropped.
3. **Render.** At the close, `report.md` = the final message as printed + generated sections (timeline, rework, DoD from gate lines, AC matrix from `AC-n` evidence, evidence table, cost); `checks.mjs labels` keeps checking authored text only.
4. **Records that serve the audit.** Tokens, Core SHA and phase minutes in the derived run line; the digest's check command kept past the scratchpad prefix; `owner_turns`; a failed gate needs a summary; `log.mjs note --run`; test loops writing into `evidence/` counted as tests; the empty fields fixed or removed.
5. **Close the loop.** `calibrate.mjs --field` reads `fidelity-judge.jsonl` (TPR, TNR, n); a `regression` suite built from the audit case drafts with a check, run by one command with k trials and pass^k; closeable runs (open, PR merged) listed by housekeeping on request.
6. **Evaluation.** Rerun the slice 1 replay on the new code (M2 to M4), the resume fixture (M5), the tool metrics (M7 to M9), and record the field metrics to measure at run-audit r5.

Out of scope: plan 060's slices 3, 4 and 6; auditing engineering-os; cleaning `evidence/`; hooks, schedules, resident processes, caches and links.

## Done when

1. The slice 1 replay is recorded with its match rate per fact kind (M4).
2. A fixture run stopped mid-phase resumes with the right status (M5); old ledgers still pass `validate`; each change has a test red before and green after; the full suite matches the baseline.
3. After a checkpoint and the close, the run folder holds only the contract's files: no new process, cache or link.
4. The derived line carries tokens and the Core SHA (M7); `calibrate.mjs --field` prints TPR and TNR (M8); the regression suite runs by one command with pass^3 (M9).

## Log

- 2026-12-02: plan written; baseline full suite recorded at `main` 4787504 (2,347 tests, 7 failing on main before this plan).
- 2026-12-02, slice 1 replay (`measure/replay.mjs`, `measure/replay-baseline.json`, 78 runs, 7,206 ledger lines, median 88 per run, no transcript missing). Match of derived facts with authored records: answers 91.9%, background tasks 47.9%, dispatches 59.7%, briefs 95.3%, sheets 7.1%, outward commands 28.3%, final message 10.0%, report IDs covered by the ledger and final message 92.9%. Sheets and the final message are not printed copies: the chat gets an owner-language rendering, the file the English record ([R-LANG-01]), so there is no second generation of the same text to remove. Outward commands and tasks are often a subagent's (its own transcript) or a REST call.
- 2026-12-02, design review (14 findings: 1 Critical, 7 High, all taken). With the replay it changes slice 2: `side_effect` and `process started` lines stay written at the action, because `ledger.mjs has` and the alerts read them between checkpoints; briefs stay written before the dispatch, and the Task prompt points to the file; sheets and the final message stay written once, checked, then printed (D5 and D6 revised by evidence: no copy from the transcript, no generated report sections; the story and the cockpit already derive the timeline on read). What stays: fewer calls per gate (one `append --batch --check` per gate, which also prints `validate` and `budget`, so the separate `checks.mjs labels`, `render`, `budget` and `validate` calls go), a read normalizer in `readLedger` (an `answer` with `items` and a `step` with an `evidence` object expand to the per-item and evidence entries every reader keys on), snapshots derived on the waiting gate line, `learning` and a summary-less failed gate refused at append. Targets revised by evidence: M1 at most 15%, M2 at most 40 (the transcript route that the 10% assumed is closed).
- Handoff: slice 1 done (derive.mjs kept as the read-side library for M4 and later audits); slices 4 and 5 run in worktrees `engineering-os-069-s4` and `-s5`; next is slice 2 as revised above in `engineering-os-069`.
- 2026-12-02: slice 2 done (commit e1bb640): items, step evidence, snapshot stamp, render in `--check` (render only for `ship/` bodies), refusals; contract text in run-contract §4 and §6, final-message, outward and bug-resolution messages.
- 2026-12-02: slice 4 built on branch plan-069-s4: tokens, core and phases in the derived line (M7); test loops and wrapper scripts count as tests; G1 coverage read from the `- Coverage:` list item (it was null in all 67 lines because only a heading matched; older records with no table stay null); a digest check keeps the command past its setup; SDK-driven sessions count owner turns (`turnOrigin: sdk` was never counted); `log.mjs note --run`. Not done here: the failed-gate summary (slice 2 owns the ledger), the `--run` mention in the run-note rule R-LEARN-01 (Core rules file, outside this branch).
- 2026-12-02: slice 5 built on branch plan-069-s5 and merged: `calibrate.mjs --field` (fidelity judge: n 39 labelled of 103, TPR 1.0, TNR 0.0, agreement 0.23), `runner.mjs run --suite regression --trials 3` with 10 check-mode cases (pass^3 1), `tools/housekeeping/closeable.mjs` (12 closeable runs listed), the cockpit's legacy lesson count removed (D1).
- 2026-12-02: final review round 1 (C0 H3 M5 L3): every H and M fixed in 1e832a2, plus L1 and L2. Left: L3 (a check-mode trial whose test-name pattern matches no test passes; `isHumanTurn` in log.mjs lacks the exclusions of `usecases.mjs`). Full suite on the branch: only the 7 failures that were on main before the plan (two text tests the contract edit broke were fixed by rewording, not by changing the tests).
- 2026-12-02: slice 6 evaluation in `evaluation.md`. M4, M7, M8 and M9 measured; M1 to M3 projected (23.2% records share, 51 record calls, 17.1% fewer lines from the mechanical cuts alone); M1, M2, M3, M6 and M10 are measured on field runs at run-audit r5. M5 dropped with the checkpoint.
