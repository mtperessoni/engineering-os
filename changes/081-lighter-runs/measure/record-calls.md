# F5: the main thread's record calls in the December runs, by kind

Measured 2026-12-10 on Vault project `a` (read on the owner's request, [R-PROJ-01]): tool names, run-folder path patterns and command kinds only.

## Method

- **Runs.** `metrics/runs/2026-12.jsonl` lines with `calls.main` for bug-resolution, feature-development and ticket-tester: 11 run lines, 6 sessions. Four ticket-tester lines share one session and three share another, so the unit is the session: 4 bug-resolution, 2 ticket-tester. **No feature-development run has `calls.main`**: its December runs predate the per-call fields, so it has no column of its own.
- **Calls.** Each session's main transcript, the tool calls inside the run window (first to last ledger line of that session, plus or minus 3 minutes), classified by `classifyCall` imported from `tools/eval/collect.mjs`; a `records` call then gets one kind by its tool, its run-relative path family (`<run>/sheets/*`, `<run>/evidence/E-*`, and so on) or its command (`ledger.mjs <sub>`, `checks.mjs <sub>`, the record kinds of an `append` batch). No sidechain entry falls in these windows.
- **Agreement with `calls.main.records`.** Per run line, 107/109, 75/79, 130/130, 110/112, 112/111 and 56/57: within 5 %. The gap is probably the classifier or the ledger changing after the derive. 590 distinct record calls in total, against 1,221 main-thread calls between each session's first and last record call (48 %).
- **Scripts and raw output** stay in the session's temp folder (`eos/f5-records/`); none of it is in Core.

## Per-kind table

Count per kind over the 6 sessions; per playbook, the total with the median per session in brackets; the last column is the median over all 6 sessions.

| # | Kind | All | Cum % | bug-resolution (4) | ticket-tester (2) | Median/run |
|---|---|---|---|---|---|---|
| 1 | `ledger.mjs append --batch -` with 2+ record kinds | 76 | 13 | 53 (13) | 23 (11.5) | 11.5 |
| 2 | learn a run-state tool: grep or sed of `checks.mjs`/`verify.mjs`/`ledger.mjs` source, `--help`, no-argument usage | 49 | 21 | 49 (11.5) | 0 | 8 |
| 3 | `ledger.mjs append --batch @<run>/subagents/<name>-lines.txt` | 46 | 29 | 30 (6) | 16 (8) | 7 |
| 4 | Write `<run>/sheets/*` | 32 | 34 | 18 (4) | 14 (7) | 5 |
| 5 | shell `echo <id> > <run>/subagents/<name>-id.txt` | 23 | 38 | 14 (4) | 9 (4.5) | 4 |
| 6 | shell read of `<run>/ledger.jsonl` (grep, tail) | 18 | 41 | 15 (3.5) | 3 (1.5) | 2 |
| 7 | shell read-back `<run>/evidence/*` | 14 | 44 | 13 (3.5) | 1 | 1.5 |
| 8 | Edit `<run>/subagents/*-brief.md` | 14 | 46 | 0 | 14 (7) | 0 |
| 9 | `ledger.mjs append step` (one kind) | 14 | 48 | 13 (3.5) | 1 | 2 |
| 10 | `verify.mjs suite` or `ids` | 14 | 51 | 14 (4.5) | 0 | 2 |
| 11 | Write `<run>/subagents/*-brief.md` | 13 | 53 | 11 (2) | 2 (1) | 1.5 |
| 12 | shell read-back `<run>/subagents/*` (state, progress, lines files) | 13 | 55 | 13 (3.5) | 0 | 2.5 |
| 13 | `ledger.mjs validate` alone | 13 | 57 | 6 (1.5) | 7 (3.5) | 2 |
| 14 | shell read of Vault knowledge through a variable (`$K/conventions.md`, `project.yaml`) | 12 | 59 | 9 (2) | 3 (1.5) | 2 |
| 15 | `ledger.mjs append gate` (one kind) | 12 | 62 | 7 (1.5) | 5 (2.5) | 2 |
| 16 | Edit `<run>/sheets/*` | 12 | 64 | 7 (2) | 5 (2.5) | 2 |
| 17 | git query for a run record (`rev-parse`, `status` into a record) | 11 | 65 | 11 (3) | 0 | 2.5 |
| 18 | Write `<run>/ship/*` (PR body, ticket comment) | 11 | 67 | 10 (2.5) | 1 | 2 |
| 19 | Write `<run>/evidence/E-*` | 10 | 69 | 9 (2) | 1 | 1 |
| 20 | `node -e` query of `<run>/ledger.jsonl` | 10 | 71 | 8 (1.5) | 2 (1) | 1.5 |
| 21 | `ledger.mjs append process` alone (not in the start or stop command) | 10 | 72 | 10 (3) | 0 | 1 |
| 22 | shell read `<run>/state.yaml` | 9 | 74 | 7 (2) | 2 (1) | 1 |
| 23 | `ledger.mjs append answer` (one kind) | 8 | 75 | 8 (2) | 0 | 1.5 |
| 24 | `checks.mjs brief` | 7 | 76 | 7 (1.5) | 0 | 1 |
| 25 | shell listing of the run folder | 7 | 78 | 4 (1) | 3 (1.5) | 1 |
| 26 | `ledger.mjs append side_effect` (one kind) | 7 | 79 | 7 (2) | 0 | 1 |
| 27 | shell read-back of another run file | 7 | 80 | 5 | 2 (1) | 0.5 |
| 28 | `log.mjs brief` | 6 | 81 | 5 (1) | 1 | 1 |
| 29 | `ledger.mjs new` | 6 | 82 | 4 (1) | 2 (1) | 1 |
| 30 | `checks.mjs labels` | 6 | 83 | 6 (1.5) | 0 | 0 |
| 31 | Write `<run>/work/*` (scripts, drafts) | 5 | 84 | 5 (1) | 0 | 1 |
| 32 | shell read-back `<run>/subagents/*-brief.md` | 5 | 85 | 3 | 2 (1) | 1 |
| 33-44 | Write `intake.md`, `report.md`, `final-message.md`, `subagents/*` reports (4 each); Edit `ship/*`, `state.yaml`, `intake.md` (4 each); `append evidence` alone, `checks.mjs g1`, `budget`, `render`, read-back `work/*` (4 each) | 48 | 93 | 37 | 11 | 0 to 1 |
| 45+ | 34 kinds of 1 to 3 calls (`checks.mjs g4`, `outward`, `verify`; `ledger.mjs has`; a PR script in `work/`; reads of `intake.md`, `verification/*`; `log.mjs note`; ...) | 40 | 100 | 37 | 3 | 0 |

Aggregates the proposals use (confirmed, same data):
- `ledger.mjs append` calls: 182, carrying 383 record lines; 88 of them carry one line.
- An append that directly follows another append, with no other main-thread call between: 36. An append that directly follows a Write or Edit of a run file: 36.
- Standalone `ledger.mjs validate` and `checks.mjs` calls (rows 13, 24, 30, 33-44, 45+): 49.
- Learn-a-tool calls by session: 6, 20, 13 and 10 in bug-resolution; 0 in ticket-tester.

**Not run records** (a measurement note for `collect.mjs`, confirmed from the command shapes): rows 10 (`verify.mjs suite` runs a suite: tests), 14 (the maps, read through a variable that `KNOWLEDGE` cannot see: knowledge), most of row 2 (reading Core's own tool source: playbook-read, lost because `RECORD_CMD` wins over the reader), a temp-folder `find` and a PR script in `work/` land in `records` because the command names `ledger|checks|verify.mjs` or a Vault path. About 75 of the 590 (13 %).

## Ranked proposals

Calls saved are over the 6 sessions (per run in brackets), against the counts above. "077" means plan 077, committed 2026-12-09, after these runs (its Log); the rules quoted were in place when the runs ran unless said otherwise (checked at `c7a73ad`, the last commit before the first run).

| Rank | Kind (rows) | Asked by | 077 removed it? | Cut | Saved | Label |
|---|---|---|---|---|---|---|
| 1 | Learn a run-state tool (2) | No step asks for it: bug-resolution `references/phases/p6-verify.md` (step 20), `p4-fix.md` (step 18) and `_shared/ac-verify.md` §1a name `verify.mjs checks` flags and `checks.mjs g4`/`proof`, but no full command line; the agent reads the tool's source or usage to find the arguments | No (077 cut words, not this) | **Let a tool say it**: each of `verify.mjs`, `checks.mjs`, `ledger.mjs` prints a complete usage (every subcommand, one example) on no arguments and `--help`, and each phase file gives the exact command line it runs. Fix the classifier at the same time: reading `tools/run-state/*.mjs` is playbook-read | 35 to 45 (6 to 7) | probable |
| 2 | Consecutive appends (1, 9, 15, 23, 26 with 3) | `_shared/run-contract.md` §4 **Calls** and §4b: one batch per moment, a call of its own only when nothing else runs; in place before the runs | No | **Batch**: the rule already asks for it, so the cut is a tool one: `ledger.mjs append` takes several sources in one call (`--batch @<lines file> --batch -`), and the main thread's answer, gate and next-step lines go with the subagent's lines. Measured ceiling: the 36 appends that directly follow another append | 30 to 36 (5 to 6) | confirmed count, probable saving |
| 3 | Standalone checks and validate (13, 24, 30, 33-44, 45+) | `run-contract.md` §4 **Calls** already says no separate `checks.mjs labels`, `render`, `budget` or `validate` after an append (in place before the runs); `_shared/state.yaml` comment (validate after a rewrite); bug-resolution `checks.mjs g1`/`g4` before their gates | Partly: 077 slice 6 `_shared/closer-brief.md` moves the Finish `validate` and `checks.mjs proof`/`verdict` into the closer subagent (about 2 per run) | **Delete** the rest: `append --check` of a gate runs that gate's own check (`g1`, `g4`, `brief` for a dispatch line) and prints it, as it already prints validate, budget, render and labels; the state.yaml comment points to the append. Then a standalone call has nothing to add | 25 to 35 (4 to 6), of which about 12 already gone by 077 | probable |
| 4 | Subagent ID files (5) | `_shared/subagents.md` §4d **A subagent that is gone**: the main thread writes the ID to `subagents/<name>-id.txt` (since plan 034) | No (still there) | **Delete** the file: the dispatch's `step` line carries `agent_id` beside `agent`, `brief`, `report`, which the main thread writes anyway; resume reads it from the ledger. 9 of the 23 already sit next to an append, the rest are calls of their own | 23 (4) | confirmed count, probable saving |
| 5 | Ledger reads (6, 20) and state.yaml reads (22) | No step: the agent looks up open processes, the last step or an ID (`run-contract.md` §4 "Processes", `_shared/qa.md` start and stop lines, [R-OPS-01]) | No | **Let a tool write it**: every append prints a two-line status (open processes with pid, last step and gate, `next`), and `ledger.mjs open <run>` prints it alone; the read-back goes | 25 to 30 (4 to 5) | probable |
| 6 | Process appends and SHA queries apart from their command (17, 21, 45) | `_shared/qa.md`: the `process` line in the command that starts or stops the server; `run-contract.md` §4b **SHAs from git**: in the same command | No | **Batch** into the command, as both rules say; for SHAs, let `ledger.mjs append` fill `sha` from `git -C <repo> rev-parse` when a line names `repo` and leaves `sha` out | 15 to 21 (3) | probable |
| 7 | Sheet Write then append (4, 16 against the 36 Write-then-append pairs) | `run-contract.md` §4 **Calls**: the gate's files go out in one response, then one append with `--check` | No | **Let a tool write it**: `append --sheet <kind>` takes the sheet text from the same heredoc as the lines. Weigh against [R-EDIT-01] (prose edited directly, never by a script): a new file written whole is no edit, an Edit after a `label:` line stays an Edit | up to 30 (5) | probable |
| 8 | Read-backs of evidence and subagent outputs (7, 12, 32) | bug-resolution `references/phases/p1-reproduce.md` (the main thread reads the last report, `evidence/G1.md`, `evidence/repro/attempts.md`); `subagents.md` §4d (reports read when a gate needs them) | No | **Delete** where the subagent's return already holds the gate's facts: the return names the G1 verdict and counts, so the main thread reads `G1.md` only for a sheet that quotes it | 10 to 15 (2) | probable |
| 9 | Briefs (8, 11, 24, 32: 39 calls) | `_shared/brief-common.md` and each playbook's `assets/*-brief.md`; ticket-tester edits each copied brief per ticket | Partly: 077 slice 6 adopted `brief-common.md` in 10 of 13 briefs (fewer words, same calls) | Out of F5: plan 081's tool-rendered briefs (077 audit proposal 3) cuts these | (counted there) | probable |
| 10 | `report.md`, `final-message.md`, `state.yaml` edits (33-44) | the playbooks' Finish | Yes: 077 slice 4 prints the report's Timeline, Deviations and H rows by tool, slice 6 hands the tail to the closer; plan 076 slice 6 (also 2026-12-09) moved a report's keys to the last line's `state` field | Nothing left to cut here | (already cut) | probable |

**Total of ranks 1 to 8:** about 165 to 215 of 590 record calls (28 to 36 %), 27 to 36 per run, before the 13 % that are not records at all (the classifier note above). The biggest unknown is rank 2's real merge rate: the 36 adjacent appends are a ceiling; an append whose lines depend on the result of the call before it cannot join it.

## Gaps

- **feature-development**: no December run carries `calls.main`, so its kinds are not measured; the shared kinds (ranks 2 to 6) probably apply, from the same run contract.
- **Six sessions** from one project and two playbooks: the per-run medians are thin; a re-derive after the F5 cuts on the next runs is the check.
- **Per-run agreement** with `calls.main.records` is within 5 %, not exact (probable cause: the classifier or the ledgers changed after the derive).
