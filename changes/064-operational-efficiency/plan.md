# Plan 064: operational efficiency, measured before and after

Status: approved 2026-11-24. The owner asked for a solution per topic and an eval before and after ("cria uma solução, garanta que ela vai reduzir. Após a implementação, a gente precisa rodar um eval pra confirmar"), then for a last review of this plan with exploration and run records as the priorities, and to go ahead if it holds ("Faça uma última revisão e depois, se estiver ok, siga em frente"). That go-ahead came after the recommended answers to the three open questions were shown, so they stand: full eval with the field replay, the recommended closed ticket as the field replay (its key stays in the project's Vault), environment out of scope. Size L: a design review first, one phase per session ([R-DEL-05], [R-CTX-01]).

## Why

An audit of 36 bug-resolution and feature-development runs (2026-11-09 to 23, one client project, from their transcripts; the scripts are in that project's Vault, `metrics/efficiency-064/`) measured about 47 active hours, owner waits excluded:

| Topic | Active time | Share | What the transcripts show |
|---|---|---|---|
| T1 Run records and documents | 11.1 h | 24 % (37 % of cost) | about 76 ledger append calls per run in the two runs after plan 056 (211 and 241 lines: 34 to 38 `step`, 48 to 64 `process`, 16 to 39 `answer`, 80 to 100 `evidence`, of which 26 to 36 are command checks); 14 s and 875 output tokens per append on the main thread; run documents re-edited (report 2.5, ticket comment 2.2, state 3.8 per run) |
| T2 Exploration | 8.9 h | 19 % | 54 % of the file-naming exploration calls touched only files already explored in the run, 20 % by another agent; 30 % of explored files were explored by two or more agents; the main thread made 1,684 exploration calls, 47 per run: 429 before any dispatch, 280 after the investigation, 467 after the review; the reviewer made 223 calls on files others had explored |
| T3 e2e | 6.0 h | 13 % | e2e spec files took 36 % of all code re-edits; failures came from selectors, data and harness |
| T4 Unit, type and lint checks | 5.4 h | 11 % | 950 runs, 38 % failed; type and lint failures found after the fix kept 39 red loops open; the main thread ran jest 211 times |
| T5 Environment, servers, test data | 3.8 h | 8 % | out of scope, measured again after |
| Code edits | 3.3 h | 7 % | not a target: repeated edits of one file cost under 1 % |

Labels: times and counts confirmed from the transcripts; classing commands into topics and matching files by path probable. Only 2 of the 36 runs ran after plans 056 to 061, so the eval's `prev` arm, not these runs, is the baseline.

Plan 057 measured the hand-off from plan to fix in bug-resolution as cheap (2.7 minutes). This plan does not move reading into the plan phase there. It moves the main thread's own exploration into the agents that already explore, and makes one map the input of every later agent.

## Where the re-exploration comes from (confirmed, by step)

- `bug-resolution` P1 step 7: the main thread writes `work/context-map.md` itself, before any dispatch; the investigation subagent then explores the same path again.
- `bug-resolution` P3 "Callers before risks": the main thread `git grep`s every changed symbol after the investigation returned.
- `bug-resolution` P5 and P6: findings and verification lead the main thread to open code to judge them, then the fix subagent reads the same lines.
- Briefs pass conclusions and a file list, not places, so each new agent searches again; the reviewer starts from the diff alone.
- Nothing records what an agent already found, so a second agent cannot know it.

## Solutions and the targets each must hit

Guidance lives in `playbooks/_shared/operational-efficiency.md` (draft: `design-operational-efficiency.md` beside this plan), read when a step explores, maps, plans, briefs, edits or checks. It states aims and reasons, not procedures. What a rule alone cannot hold moves the work to another owner or to a tool that derives the fact ([R-ART-02]). The targets below are floors; slice 0 checks each against the `prev` counts and states in `baseline.md` the mechanism that reaches it, before any slice is built. A target no named mechanism reaches gets a further mechanism, or is lowered in `baseline.md` with its reason and reported to the owner at the slice 0 stop, before slice 1 starts.

### T2 Exploration: one map, the main thread does not explore

1. **The map has one owner.** In bug-resolution the investigation subagent writes the context map as its first output (P1 step 7 moves into its brief), and with the diagnosis the callers of the recommended option and the edit points: each place that changes, with the callers, types, tests, mocks and locale strings that change with it (P3's callers move into `work/diagnosis/options.md`, written by the subagent). The go-ahead shows those edit points instead of a file list; the main thread does not `git grep` for them. feature-development already has its map subagent.
2. **One format, extended by append.** Each place as `path:symbol:lines`, what it does, callers, the test that covers it and how to run it, selectors and data seen. The map names its base SHA once, from `git rev-parse` in the command that writes it (contract §4b). Every agent reads the map before it searches; an agent that finds more appends its additions in one shell `>>` with the SHA from git in that command; the reviewer, read-only, puts them in its findings. Map misses are counted by `measure/` from the transcripts, not taken from the agents' word.
3. **The main thread decides from records.** It opens code only to check one pointer a sheet relies on, by range. Review findings carry `path:line` and the quoted lines. Review-brief §1's rule that a finding stays `probable` until checked against the code stays: the continued fix subagent returns hold or drop per finding with the quoted lines and, for a hold, the failing test or the line that proves it; the main thread checks by range only the drops, so the author never clears a finding alone.
4. **The reviewer gets the diff and the map** as an index, never a limit: it reads beyond where the diff, the callers or its own doubt lead. Two guards keep the map from steering it away from what the investigation missed (below, Eval).
5. **Reading once** (design §6) is advice with a measured line: reads of a file the same agent already read, not followed by its own edit of that file.

Targets, `new` against `prev`, per case: main-thread exploration calls down at least 70 %; exploration calls on files another agent of the run already explored (cross-agent share, 20 % in the field) at or under 8 %; exploration calls and tokens summed over all agents down at least 30 %, so work that only moved into a subagent is not counted as saved; same-agent re-reads not followed by an edit down at least 50 %; review recall not lower (Eval).

### T1 Run records: tools write the facts, the model writes the judgments

Slice 0 first counts, on the `prev` trials and on the field transcripts, the append calls and the lines by kind and by writer (main thread or a subagent's lines file), and which documents are re-edited or read by no gate, sheet or report. The mechanisms:

1. **Checks record themselves.** A `check` command in `tools/run-state/` runs a bound command with its raw output in `<tmp>/eos/<run>/`, prints exit code, counts and at most 20 failure lines, and writes the `evidence` line (kind `check`, the command, exit code, counts, and the tree it ran on: HEAD plus a hash of `git diff HEAD` and of the untracked files `git ls-files -o --exclude-standard` lists, through `git hash-object`; never a stash or `git add -N`, [R-GIT-01]) itself: to the ledger from the main thread, to `subagents/<name>-lines.txt` with `--lines` from a subagent (§4b). It replaces the hand-written check lines (26 to 36 per run) and their summary files (EFF-21).
2. **Background processes record themselves.** A start and stop helper writes the `process` lines (`started`, `stopped`, `kept`, the PID or task ID) the same way: 48 to 64 hand-written lines per run today.
3. **Answers record themselves, in the strict form only.** `ledger.mjs answers <run> --sheet <kind>` reads the owner's turn after the sheet's waiting gate and writes the `answer` lines only for a whole-turn form it can map without judgment (`1A 2B`, a whole-turn "go" or "sim" on a one-item sheet); anything else it prints for the model to write ([R-ART-02]). It is tested offline on the 36 field transcripts, which is where its gain is measured: eval trials take standing answers.
4. **State rides on the step.** `ledger.mjs set <key> <value>` goes in the same batch as the step's lines, instead of rewriting `state.yaml` (3.8 rewrites per run where it was edited).
5. **One batch per step boundary.** Contract §4b already asks for it; slice 0 finds why lines go alone, and slice 2 fixes that cause. `append` keeps its per-line checks, so `validate` runs at gates only and [R-ART-01] still holds.
6. **Each document written once.** Outward texts (PR body, ticket comment) are written once at ship from `report.md` (EFF-28); a sheet is printed once; each document the slice 0 inventory finds unread is cut or merged, with the playbook test updated.

Targets, per case: append calls down at least 40 %; ledger lines written by the model, `answer` lines left out (their gain is measured offline), down at least 35 % (by kind, from the counts; lowered from 50 % at slice 3, see the Log and `baseline.md` §3); run-document writes down at least 30 % and re-edits down at least 50 %; T1 time down at least 35 %; `ledger.mjs validate` passes and the run-audit judge finds the records complete (no new contract fail).

### T4 Checks: static first, prove once

Type and lint on the touched files after an edit pass, then the related tests, then the suite once at the shipping HEAD (EFF-09); in feature-development's build, the new test's red run comes first ([R-TEST-01]). Nobody reruns a check whose `check` line already holds the same tree hash (EFF-08); a rerun needs a change in between. Targets: failed check runs down at least 30 %; checks rerun on an unchanged tree hash at zero.

### T3 e2e: the harness is known before the spec

Slice 0 checks whether the project's environment map holds the login, data and server recipes the field runs hunted for. The map step reads them; a run that finds a missing recipe puts it on its run note as a candidate for the owner, never into the Vault itself (`_shared/knowledge.md`, [R-LEARN-01]). For the eval, slice 0 adds the field case's missing recipes to the eval's pinned copy of the Vault for both arms (never the project's live Vault) before any trial, so T3 measures reading the recipe at the map step and no trial teaches the next. The spec is written once from the selectors the snapshot showed (`bug-resolution/references/reproduction.md` §2a, referenced); while iterating only the affected spec runs; one e2e subagent per run, continued. Targets: e2e invocations per run down at least 30 %; spec re-edits down at least 40 %; reproduction still red for the reported reason in every trial that reached it on `prev`. shelf-app's harness is almost empty, so T3 is judged on the field replay.

## Eval: today against the change

- **Arms:** `prev` = Core at this plan's start commit; `new` = `prev` plus this plan's commits only (cherry-picked onto `prev`, so plan 060's later changes stay out of both). The Vault and its maps are pinned for both arms.
- **Cases:**
  - `evals/fixtures/shelf-app`: `bug-ui-available-filter`, `bug-loans-api-error`, `feature-title-search`, to the end with standing answers: quality guard, T1 and T4.
  - The client project's replays (its Vault): `bug-resolution/diagnose-layer-read-only` and `feature-development/plan-with-design-and-reuse`, to the go-ahead or plan sheet on the real repository: T2 before the hand-off.
  - A new field replay in the same Vault, run to the end: the real repository at the base of a closed bug whose fix merged and whose field run missed two callers in its plan, the ticket as it was, standing answers; graded against the merged fix (the changed component and both callers) and its hidden tests, and on whether the review finds the callers when the fix misses them: T2 after the hand-off, T3, and the plan miss.
  - `evals/review/planted-defects`, three conditions: `prev` brief; `new` brief with a complete map; `new` brief with a map built the investigation's way that leaves out each defect's file. Recall is reported per condition and separately for the defects whose file the map left out.
- **Trials:** 3 per arm and case, at most 2 at once. A noise band comes from the spread of the `prev` trials; a case whose difference falls inside it gets 2 more trials per arm.
- **Measure:** one script with its failing test first in `measure/`, written from the audit's scripts with every path an argument: active minutes, cost, and every target above, per trial and per case, from the trial transcripts.
- **Quality guards:** each case's graders (fix correct, hidden tests, ACs proven, reproduction red for the reported reason), `ledger.mjs validate`, review findings by severity, planted-defect recall in all three conditions, and one blind judge of the sheets and `report.md` against the run's items.
- **Accept** `new` when every quality guard is at least as good as on `prev` within the noise band, median active time and cost per case are each at least 15 % lower, and each topic meets its targets. A topic that misses is reworked once, or reverted from the branch; it is never kept on faith (EFF-29). Results go to `evals/bug-resolution/RESULTS.md` and `evals/feature-development/RESULTS.md`; only then do EFF rows for the measured gains go into `docs/standards/playbook-authoring/efficiency.md`.
- **Cost:** about $300 and 8 to 10 hours of background time for both arms, plus about $30 for the review guard's three conditions.

## Slices

| Slice | What | Done when |
|---|---|---|
| 0 | `measure/` with its failing test first; the field replay case; the `prev` arm run; the T1 counts and document inventory; the environment-recipe check | `baseline.md` holds the table per case and target, and the mechanism that reaches each target |
| 1 | T2: `operational-efficiency.md`; investigation owns the map, callers and edit points; map-first briefs (investigate, fix, review, map, build, e2e); findings with quoted lines, hold or drop by the fix | playbook tests pass, including `budget.test.mjs` |
| 2 | T1: `check`, the process helper, `answers` (strict form) and `ledger.mjs set`, each with failing tests first; batching and validate at gates in the contract; documents cut from the inventory | records, playbook and lean-records tests pass; `answers` scored offline on the field transcripts |
| 3 | T4 and T3: checks order and prove-once by tree hash; recipes read from the environment map, missing ones to the run note; affected spec only | playbook tests pass |
| 4 | `new` arm, compare, RESULTS, EFF rows, keep or revert per topic | the acceptance rule is applied and recorded |

T1 comes before T4 and T3 because prove-once reads the `check` lines. One review over the combined diff after slice 3 ([R-REV-01]).

## Coordination

- Plan 063 (cockpit v2, `engineering-os-a3`) touches `tools/cockpit` and `tools/tracker-sync`: no overlap.
- Plan 060 (checks that hold) has deliveries left and may touch bug-resolution's phase files and the ledger tool: before slices 1 to 3, read its status and the tree, and message its session if it runs.

## Log

- 2026-11-24: plan written; the audit scripts read one project's paths, so they stay in its Vault (`metrics/efficiency-064/`) until slice 0 writes `measure/` from them.
- 2026-11-24: design review 1: 13 findings (5 High, 5 Medium, 3 Low), all applied above: review findings judged hold or drop with proof, the main thread checking drops; map-blind review conditions; T1 targets set from slice 0 counts, with `check --lines`, the process helper and `ledger.mjs set`; `answers` in the strict form, measured offline; prove-once by tree hash; edit points written by the investigation; cross-agent and all-agent exploration targets; map appends with SHAs from git; pinned arms with a noise band; EFF rows only after the eval. Recheck 1 closed four High and found finding 5 partial and one new High (recipe write-back against `_shared/knowledge.md`); both fixed, recheck 2 closed them. review: 1/5, no Critical or High open. Next: slice 0 in a fresh session.
- 2026-11-24: slice 0a (`d76fdea`): `measure/` with its test, `baseline.md` with the field numbers, the T1 inventory, the recipe check and the mechanism per target. Slice 0b: no commit on `plan-064` (git log shows none; its work is not in Core). Slice 0c (`4b22692`): the eval runner takes a case `cwd: repo:<key>[@<sha>]`, a shared local clone of the real repository with a scratch Vault. Deviation the eval needed: the runner ran only fixtures, so the field replay and the client replays could not run on a real repository; fixed in the runner with its tests, nothing in the plan's cases changed.
- 2026-11-24: slice 1 (`ea42e23`): one map per run owned by the exploring subagent, map-first briefs, findings with quoted lines and hold or drop by the fix, `operational-efficiency.md`. Slice 2 (`adb7b02`): `check` (with `--same`), `proc`, `commit`, strict `answers`, `ledger.mjs set`, batching and each document once; routed in run contract §4b.
- 2026-11-24: target change at slice 3: ledger lines written by the model, `answer` lines left out, down at least 35 % instead of 50 %, because `check`, `proc` and `commit` derive 30.5 to 37 % of the non-answer lines and the rest are judgments (step results, gates, reviews, evidence claims); `baseline.md` §3 holds the counts and the reason. To be shown to the owner as a changed target.
- 2026-11-24: slice 3 (the commit that adds this line): checks order (static first, then related tests, the suite once at the shipping HEAD, the new test's red run first), prove-once by tree hash through `check --same`, and the e2e harness (recipes read from the environment map at the map step, missing ones to the run note as candidates, the spec once from the snapshot, the affected spec only, one e2e subagent per run) in `operational-efficiency.md` §4 and §8, wired by reference into bug-resolution P1, P4, P6 and its fix and investigation briefs, feature-development's map brief, build brief and tests phase, ticket-tester's fix-to-green and prove steps, and pr-feedback. Tests: `lean-records.test.mjs` (3 new). Known gap: `check --same` reads the ledger only, so a subagent's own passing line in its not yet appended lines file is not seen within one continuation.
