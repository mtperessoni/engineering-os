# Plan 064 baseline: field numbers, T1 inventory, recipe check, and the mechanism per target

Slice 0a. Measured by `measure/measure.mjs` (test: `node --test "changes/064-operational-efficiency/measure/*.test.mjs"`) over the 36 field runs of the audit (every ledger with a line on or after 2026-11-09, bug-resolution and feature-development). The wrapper that builds the sets and the per-run inputs live in the Vault's `metrics/efficiency-064/` (not Core). Every number is confirmed from the transcripts unless it says probable. "Deduped" means a message shared by two runs' windows is counted once.

## 1. The measure reproduces the audit

| Metric | measure | audit | Verdict |
|---|---|---|---|
| Active time, main / subagents / idle capped | 27.03 h / 20.08 h / 14.13 h | 27.0 / 20.1 / 14.1 | match |
| Main-thread exploration calls | 1680 (by phase 429 / 279 / 466 for the three phases the audit named) | 1684 (429 / 280 / 467) | match |
| Time by class: records plus run documents, explore, e2e, unit/type/lint | 11.1 / 8.9 / 6.0 / 5.4 h | same | match (the audit's classifier is reused) |
| Cross-agent share / any-agent redundant share / files explored by 2 or more agents | 19.6 % / 56.1 % / 29.3 % | 20 / 54 / 30 % | match |
| Cost | 716.6 USD deduped, 756.2 not | 755 | the audit's cost pass did not dedupe a session shared by two runs; its time pass did |
| Run-document writes / re-edits | 1031 / 319 (not deduped) | 1030 / 319 | match |
| Check runs / failed | 989 / 361 (not deduped) | 950 / 361 | +4 % on runs (window edges, probable), failed match |
| Same-agent re-reads | 127 with no edit since the previous read (172 re-reads in all) | 201 "same-agent-again" | definition: the audit used the agent type as the identity, so two subagents of one type counted as one agent; the measure uses the agent instance. Both arms of the eval use the measure's definition |

Unpriced messages: 974 of 11 844 have a model that `prices.mjs` does not price, so cost is a floor (probable).

## 2. Field numbers per target (36 runs, deduped; per run in brackets)

| Target (plan) | Field number | Per run |
|---|---|---|
| T2 main-thread exploration calls, down 70 % | 1680 calls; 430 before any dispatch, 411 after the review dispatch, 279 after investigate, 250 after tests/e2e, 134 after map, 102 after fix/build | 46.7 |
| T2 cross-agent share, at or under 8 % | 19.6 % (428 of 2180 file calls); 56.1 % of file calls hit a file any agent (same one included) already explored | |
| T2 exploration calls and tokens over all agents, down 30 % | 4406 calls (main 1680, tests/e2e 737, review 749, map 118, investigate 581, fix/build 476); 2.70 M result tokens; 169 USD of the cost | 122 calls, 75 k tokens |
| T2 same-agent re-reads not followed by that agent's edit, down 50 % | 127 (172 re-reads, 20 with an identical range) | 3.5 |
| T2 map misses (informational, strict paths) | 549 files explored after the map was written and not in it | 15 |
| T1 append calls, down 40 % | 1043 (main 1005, subagent lines files 38) | 29.0 |
| T1 ledger lines the commands show, by writer | 3339 of the 3593 in the ledgers: main 2602, subagents 737. By kind (main plus subagents): step 757, evidence 1217, gate 288, process 408, answer 284, side_effect 220, review 53, learning 79, baseline 27 | 99.8 ledger lines |
| T1 lines the model writes, `answer` left out, down 50 % | 3249 ledger lines without `answer`; the 3339 seen minus answers is 3055 | 90 |
| T1 run-document writes / re-edits, down 30 % / 50 % | 980 / 290 deduped (1031 / 319 not) | 27.2 / 8.1 |
| T1 time, down 35 % | 680 min (records 284 plus run documents 232 on the main thread, plus subagents) = 24 % of 2826 active minutes | 18.9 min |
| T4 check runs / failed, failed down 30 % | 894 / 344 deduped (989 / 361 not); failure share 38 %; static (type, lint) runs 627 of which 244 failed (71 % of the failures) | 24.8 / 9.6 |
| T4 checks rerun on an unchanged tree | 7 by command text with no edit in between (the tree-hash form needs the `check` tool, so the real number is at least this) | 0.2 |
| T3 e2e invocations, down 30 % | 523 (364 min of e2e time) | 14.5 |
| T3 e2e spec edits / re-edits, re-edits down 40 % | 287 edits on 113 spec files, 174 re-edits | 8.0 / 4.8 |
| Active time, cost | 47.1 h, 716.6 USD deduped | 78.5 min, 19.9 USD |

## 3. T1 inventory

The two runs after plan 056 are the two bug-resolution runs whose ledgers start on or after 2026-11-19 with 241 and 211 lines (run A and run B). A third run that starts on that date has 171 lines, is the same ticket as run B, ran in a different session 11 minutes earlier and was redone by run B; it is left out because the plan names 211 and 241. Each run is measured on its own session transcript (run B's window also holds the other run's session; keying by the ledger's `session` field fixed that).

| | Run A | Run B | Field per run |
|---|---|---|---|
| Ledger lines | 241 | 211 | 99.8 |
| Append calls (main) | 50 | 48 | 29.0 |
| Lines the commands show (main / subagent files) | 166 (119 / 47) | 190 (119 / 71) | 92.8 (72.3 / 20.5) |
| Lines per append call | 2.4 | 2.5 | 3.2 |
| Active minutes | 262 (window spans four days, idle capped) | 88 | 78.5 |
| T1 minutes | 28.5 | 17.1 | 18.9 |
| `process` lines in the ledger | 64 | 48 | 15.8 |
| `evidence` lines of kind `check` | 26 | 36 | 16.2 |
| `answer` lines | 39 | 16 | 9.6 |
| Run-document writes / re-edits | 38 / 14 | 39 / 15 | 27.2 / 8.1 |
| Run files / files no gate, sheet or report.md cites | 97 / 40 | 114 / 46 | 69 / 31 (45 %) |

Lines by kind in the ledger, run A: step 34, evidence 81, gate 14, process 64, answer 39, side_effect 7, baseline 1, review 1. Run B: step 38, evidence 83, gate 14, process 48, answer 16, side_effect 8, baseline 2, review 2.

**What the parser sees.** Appends written through `$L append`, printf-joined lines, heredoc staging files appended with `@file` and shell variables are counted. It misses lines written by `node -e` and by `for ... do echo ... >> file` loops, and lines a tool writes itself. Run A: 75 of 241 ledger lines are not seen (54 `process`, 21 `answer`); run B: 21 of 211. Field: 3339 of 3593 seen (93 %). The append-call counts above are therefore a floor for calls and lines written by hand, and the missed forms are the `answer` loop and the process lines.

**How often a step's lines went in a call of their own, and why.**
- Field: 315 of 1042 append calls with a run target (30 %) carried nothing else, 2.3 lines on average. What ran just before them: a `cat` of a subagent's lines file (89), a `node` call (69, the ledger or a check tool), a Write of a run document (41), a `SendMessage` to a subagent (10), an explore command (20), a server command (24), a unit/type/lint run (13). So the lines are written after the work they record, in a call that only moves them, mostly lines a subagent staged in a file (the 361 evidence and 235 process lines of subagent files) and the lines of a check or process the model just ran.
- Post-056: 8 of 52 calls (run A) and 12 of 53 (run B) stand alone by a stricter count that strips heredoc bodies; the rest bundle the append with another command: merging a subagent's lines file into the staging file and deleting it (the handoff of a subagent's lines is the single largest companion), a state-capturing `git rev-parse`, a `checks.mjs` or `ledger.mjs validate` call, and a `sed` fix of the staging file. Calls with only `process` or `answer` lines are 7 % of the post-056 calls (13 % in the field), so removing those kinds alone cannot cut calls by 40 % (probable).
- Retries: 99 appends in the field repeat the previous call's kinds and line count within 90 seconds (probable retries after a validation error).

**Documents re-edited.** Per run in the field, by category: `state.yaml` 3.8 writes where edited (12 runs), the repro sheet 3.5 (4 runs), ticket comment 2.2, report 2.3, plan sheet 2.3, PR body 1.8, go-ahead sheet 1.7, AC matrix 1.7, final message 1.6, attempts log 1.6, ship sheet 1.4. Run A re-edits: attempts log 7, G1 evidence 5, go-ahead 2, ship 2, report 2, final message 2. Run B: report 5, investigate brief 4, attempts 3, G1 evidence 3, then 2 each for exploration, hypotheses, final evidence and AC matrix.

**Documents no gate, sheet or report.md cites.** Field 1127 of 2483 run files (45 %). By category: the copies of subagents' lines files after append (70), subagent report and brief files not cited (fix report 27, review brief 11, tests brief 8), subagent id and progress files (id 51, progress 39), `final-message.md` (21; it is printed, never cited), evidence outputs (run output, logs), harness scripts and configs (config 12, auth setup 10, probe and helper scripts 16), `intake.md` 9 and `ac-matrix.md` 11. In both post-056 runs the uncited files are mostly evidence outputs, subagent id/progress files and work scripts.

**Slice 2: `answers` scored offline.** The wrapper `answers-score.mjs` (Vault `metrics/efficiency-064/`, read-only) replays, for each waiting gate of a sheet in the 36 field runs, the owner's words from the run's own transcripts through `planAnswers`, and compares what it would write with the field's `answer` lines between that gate and the next waiting gate of the same sheet (same item, same verbatim). Of 233 owner `answer` lines (standing and assumed lines left out): **0 written exactly, 0 wrong, 233 left to the model** (201 owner turns are not a strict form, 32 lines sit on a sheet with no waiting gate line). Reason (confirmed): the owner answers in prose ("siga em frente", "enderece tudo conforme recomendado"); of 344 field `answer` lines none is `1A 2B` or a bare go/sim/ok/yes, and 8 are short at all. So the strict form never fires on the field and never errs; its gain is for turns that do take the form (the eval's standing answers, an owner who types `1A 2B`). Whether to widen the whole-turn words ("siga em frente", "pode seguir") is the owner's call: each added phrase is a judgment the tool would make.

**Slice 2: lines the model no longer writes (estimate from the counts above, probable).** `check` writes the `check` evidence lines (about 583 of the field's lines: 16.2 per run), `proc` the `process` lines (408), `commit` the commit `side_effect` lines (at most 220: commits are the larger part of the `side_effect` lines, not counted separately), `--step` the `step` line of a step that ends in a check or a commit (not counted: no count of how many do). Derived: 991 of 3249 non-answer ledger lines (30.5 %) firm, up to 1211 (37 %) with every `side_effect`. The 50 % target is **still not reached by a mechanism** (a further 13 to 20 points are `step`, `gate` and judgment `evidence` lines, which are the model's by definition); the choice stays the owner's: lower the target to 35 %, or accept the `--step` ride as the further mechanism and judge it in the eval. `commit` was added because the commit `side_effect` is a fact git prints and carries a target form `append` already checks; `step` lines ride on `check` and `commit` only where the step ends in them; no other kind was added (a `gate` or `review` line is a judgment, a `baseline` line is 27 in 3593).

**Decision on the model-written-lines target (set at slice 3): lowered from 50 % to 35 % of the non-answer lines.** Reason (confirmed from the counts above): `check`, `proc` and `commit` derive 30.5 % of the non-answer lines (991 of 3249) firm and up to 37 % with every commit `side_effect` (1211); the rest are judgments the model must write (step results, gates, reviews, evidence claims), so no tool can take them without the model's judgment moving into a script ([R-ART-02]). The `--step` ride stays as written, judged in the eval, not counted toward the 35 %. Reported to the owner as a changed target, not a silent one ([R-ASK-01]); the eval's acceptance rule reads 35 % for this row.

**Slice 2: documents cut (from the inventory above).** The copies of subagents' lines files (70) were already removed by `append --batch @<file>` and now no hand copy is made, because `check`, `proc` and `commit` write to the lines file directly; the evidence summary files and per-check outputs are replaced by the `check` line (raw output in the tmp folder); the subagent id files (51) are a line of the progress file; PR body and ticket comment are written once at ship (the playbooks already render each body once at their ship step; no earlier draft step exists, checked in bug-resolution, feature-development, ticket-tester). Kept because a gate, a sheet or resume reads them: `final-message.md` (resume reads its Not done), `ac-matrix.md` (G3 and the ship sheet), `intake.md`, the subagent briefs and reports. The `state.yaml` rewrites (3.8 per run where edited) move to `set` in the step's batch.

## 4. Environment-recipe check (the project's environment and conventions maps)

What the field e2e subagents (55 of them, in 32 runs; first 40 tool calls) touched, and whether the maps hold it:

| Topic | Subagents (runs) | In the maps |
|---|---|---|
| Login for the browser, harness login setup | 45 (29) | held: where the login values live, never ask the owner, a session older than the variables does not inherit them |
| Login for a property the default user cannot reach | 2 (2) | held (the variable names of the second login) |
| Property and shard selection | 15 (12) | held |
| Dev server start and stop, port | 23 (13) | held |
| Backend for frontend, cache container | 10 (5) | held |
| Service worker, CDP | 3 (3) | held |
| Harness config and env names | 43 (26) | names held; the harness file contents are not (the template is only bound in `project.yaml`) |
| Time zone | 10 (7) | held |
| GraphQL endpoints, API probing | 47 (28) | endpoint names held; no recipe for the token a direct call needs from the front-end side |
| Test data cleanup | 2 (2) | held (cancel through the update mutation) |
| Feature gate for the test user | 12 (9) | held (override through the gate vendor) |
| Create an entity for the case (job, item, employee, shift) | 22 create-mutation hits (17) and 9 seed hits (8) | missing: the test-data section has three entries (cancel, open edit form, views), none creates data |
| Bearer token for direct API calls from the harness | 8 (8) | missing for the front end (the backend's auth section holds names for the backend only) |

Held recipes are still hit: in the first 60 Bash calls of the same agents 25 calls in 17 agents were a rejected login or token, 26 calls in 18 agents a service worker or socket interference, 53 calls in 22 agents missing data, 23 calls in 14 agents a server error from the API (the heuristic is loose, probable). The service-worker and login recipes are in the maps and the agents still hit them, because the briefs they received did not carry them; that is what T3's "the map step reads the recipes" addresses.

Missing, to add to the eval's pinned copy of the Vault for both arms before any trial (never to the live Vault, not done here, the slice may not edit it): (1) how to create the entities a case needs (a job or item with given fields, through the interface or the API, as the default test user, and how to clean it up beyond the cancel recipe); (2) how to obtain the token for a direct API call from a spec or script; (3) the harness setup contents (the auth setup and config a first spec starts from), so that no agent derives them from past worktrees; (4) which property and user fit which kind of ticket beyond the default.

## 5. Mechanism per target

| Target | Mechanism in the plan | Reached? |
|---|---|---|
| T2 main-thread exploration, down 70 % | T2.1 (the investigation writes the map, callers and edit points; the go-ahead shows them), T2.3 (the main thread decides from records, opens code by range for one pointer). 1250 of the 1680 calls come after a dispatch, in reading what the subagents produced, which T2.3 replaces; the 430 before any dispatch are the intake and the map step, which T2.1 moves into the brief | reached by mechanism; the size is for the eval to show |
| T2 cross-agent share, at or under 8 % | T2.2 (map-first briefs, extension by append), T2.4 (reviewer gets the diff and the map as an index) | reached by mechanism, margin unproven: 56 % of file calls re-hit an already explored file, and the reviewer's reads beyond the diff stay by design, so 8 % is a hard floor to hit (probable) |
| T2 all-agent exploration calls and tokens, down 30 % | the same map; the map subagent's own exploration (118 calls) counts | reached only if the map replaces searches instead of adding to them; the eval decides |
| T2 same-agent re-reads, down 50 % | T2.5 "reading once", advice only | **not reached by a mechanism**: advice cannot be enforced and no tool derives it. Small base (3.5 per run), so noisy. Gap: lower to "not above `prev`", or accept the advice as the mechanism and judge it in the eval with the noise band; owner's call |
| T1 append calls, down 40 % | T1.1 checks and T1.2 processes write themselves, T1.3 strict answers, T1.5 one batch per step | probable: lines of those kinds are 22 % of the post-056 lines and the calls carrying only them 7 %, so the saving comes from the lines riding in the check's own call and from batching at the step boundary; post-056 runs already show 2.4 lines per call, so the gain is bounded |
| T1 model-written lines without `answer`, down 50 % | T1.1 (check lines) and T1.2 (process lines) | **not reached**: `process` plus `check` evidence lines are 35 % of the non-answer lines in the field (1150 of 3249) and 43 to 45 % in the post-056 runs (90 of 202 and 84 of 195). Gap: add a mechanism for the `step` transitions (744 lines, 23 %: `next` and the result of a plain pass derivable by a `step` command) and for `side_effect` lines (258, 8 %, written by the process helper), or lower the target to 40 %; owner's call. **Closed at slice 3: target lowered to 35 %** (§3, Decision on the model-written-lines target) |
| T1 run-document writes down 30 %, re-edits down 50 % | T1.4 (state on the step), T1.6 (outward texts written once, sheets printed once, unread documents cut) | writes probable (the uncited copies of lines files, ids and progress files are about 19 % of writes, plus the re-edits removed); re-edits **not clearly reached**: state.yaml 34, outward texts (ticket comment, PR body, final message) 49 and sheets 22 are about 105 of 290 re-edits (36 %), 45 % if `report.md` is written once; a gap to 50 % |
| T1 time, down 35 % | all of T1 | probable at best: records and run documents are 24 % of active time, a 35 % cut needs most of it to go; the eval's total gives the figure |
| T4 failed check runs, down 30 % | static first, prove once, the `check` line | **partly**: the mechanisms change the order and the reruns, not the number of failures; 71 % of the failures are static (type, lint) and only fewer by editing the callers and types together, which T2.1's edit points carry. Gap: the target depends on T2.1; judge it in the eval with that link stated |
| T4 reruns on an unchanged tree, zero | the tree hash in the `check` line | reached by mechanism (the field has at least 7 by command text) |
| T3 e2e invocations down 30 %, spec re-edits down 40 % | recipes read at the map step, spec once from the snapshot, only the affected spec while iterating, one e2e subagent continued (55 e2e subagents in 32 runs, 1.7 per run) | probable for re-edits and invocations; the recipe gap above (create data, token, harness contents) must be closed in the pinned Vault or T3 measures the missing recipes, not the mechanism |

Targets with no mechanism that reaches them, for the slice 0 stop: T2 same-agent re-reads (advice only), T1 model-written lines (35 % of the lines are removable by T1.1 and T1.2, 43 to 45 % in the two post-056 runs), T1 re-edits (36 to 45 %), T4 failed check runs (depends on T2.1).

## 6. Prev arm

To fill after the `prev` trials, per case and target, with the noise band from the spread of the three trials:

| Case | Metric | Trial 1 | Trial 2 | Trial 3 | Median | Band |
|---|---|---|---|---|---|---|
| (to fill) | | | | | | |
