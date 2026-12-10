# F5 measure: fewer record calls (plan 081 slice F5)

Estimates are from `record-calls.md` "Ranked proposals" (6 sessions, bug-resolution and ticket-tester; per run in brackets); the saving is probable until a re-derive after the cuts on the next runs. Tests: `tools/run-state/tool-calls.test.mjs` (11 tests, 10 failing at the base, the 11th a negative control).

## F5a: the tool side

| Rank | Cut (what the tool does now) | Text lines changed | Calls per run removed (record-calls.md estimate) |
|---|---|---|---|
| 1 | `verify.mjs`, `checks.mjs` and `ledger.mjs` print a complete usage on `--help` (stdout, exit 0) and on no arguments (exit 2): every subcommand with its flags and one `e.g.` line | `bug-resolution/references/phases/p4-fix.md` step 18 and `p6-verify.md` step 20 give the exact `verify.mjs checks` line and say `--help` prints the rest; `_shared/ac-verify.md` §1a gives the `$RUN --repo --project` form for the first batch, the fix cycle and the final batch | 6 to 7 (35 to 45 over 6 sessions) |
| 2 | `ledger.mjs append` takes `--batch` several times (`@file`, `-` at most once): one validated batch, in order, numbered across the sources, every staging file deleted | `_shared/run-contract.md` §4 **Calls**: one sentence | 5 to 6 (ceiling 36 adjacent appends; a line that depends on the call before it cannot join) |
| 3 | The gate's own check inside the append. Already built before this slice: a G1 pass runs `g1`, a G4 pass `g4` and `proof`, a G3.4 or G-AC pass `proof`, a `verdict` its check, whatever the flags (`fidelityRefusal`, `g4Refusal`, `proofRefusal`). New: a `step` line with `brief: subagents/investigate-brief.md`, or that file as `--check`, runs `checks.mjs brief` (`--map <environment.md>`) and is refused as the standalone check is; the refusal is recorded as check `brief` in `refusals.jsonl` | `run-contract.md` §4 **Calls** cites the mapping once; `bug-resolution/SKILL.md` (The gate) and `p1-reproduce.md` (reproduction subagent) no longer ask for the standalone call; the dispatch line is appended before the dispatch | 4 to 6 (about 12 of the 25 to 35 already gone by plan 077); the new part is the `brief` call, about 1.5 per run |
| 6 | `append` fills `sha` from `git rev-parse HEAD` of `state.yaml` `repos.<repo>.worktree` when a `step`, `gate`, `baseline`, `evidence` or `review` line names `repo` and omits `sha`; a repo the state lacks is left alone | `run-contract.md` §4b **SHAs from git**: one sentence | up to 3 (the part of 15 to 21 over 6 sessions that is SHA queries; process appends are F5b) |

Total, probable: about 15 to 19 calls per run, before overlap between the ranks. Not done here: rank 4 (agent_id on the dispatch line), rank 5 (a status print), the classifier note (reading `tools/run-state/*.mjs` counted as a playbook read), and the feature-development and ticket-tester phase text, which names no tool without its command line.

A trap met while building: `String.replace` with a replacement string holding `$'` or `$&` (the `"$EOS_CORE/..."` example lines) corrupts a patched file; the usage constants were fixed by Edit.

## F5b: IDs, status, read-backs, classifier

Estimates are record-calls.md's, over the 6 sessions, per run in brackets; all probable until a re-derive on the next runs.

| Rank | Cut | Text lines changed | Calls removed |
|---|---|---|---|
| 4 | No ID file. The dispatch `step` line carries `agent_id` beside `agent`, `brief`, `report`; `ledger.mjs` validates it (a string without whitespace, only beside `agent`); resume reads it with `ledger.mjs has "$RUN" --kind step --agent <name>`; the `-id.txt` file is no longer written | `_shared/subagents.md` §4d (A subagent that is gone; the ceiling bullet), `_shared/resume.md` (A subagent), `_shared/run-contract.md` (step row), `bug-resolution/references/phases/p4-fix.md` (fix brief), `feature-development/references/steps.md` (step 9) | 23 (4) |
| 5 | Status printed, not read back. Every `ledger.mjs append` ends with `processes: pid <n> (<command>), ...` or `none`, and `last: step <id> <result> · gate <id> <result> · next <next>`; `ledger.mjs open <run>` prints those two lines alone | `_shared/run-contract.md` (Calls, the `process` row), `_shared/qa.md` (start and stop line; the `process` line already rides in the command that starts or stops the server, so rank 6's text half needed no change), `_shared/resume.md` (A process) | 25 to 30 (4 to 5) |
| 8 | No read-back the return already holds. The investigate brief's Return says the main thread reads `G1.md` and `attempts.md` only when a sheet quotes them, and p1-reproduce step 8 reads the last report only (the ceiling test uses the report's G1 status and attempt count); `subagents.md` §4d "Noisy work" says "only when a gate or a sheet needs a fact the return does not already hold" | `bug-resolution/assets/investigate-brief.md` (Return), `bug-resolution/references/phases/p1-reproduce.md` (ceiling clause, step 8 reads), `_shared/subagents.md` §4d | 10 to 15 (2) |
| classifier | `collect.mjs` `classifyCall` no longer counts as `records`: `verify.mjs suite` and `ids` (tests), a map read through a variable `$K`, `$KNOWLEDGE`, `$PROJECT_YAML` (knowledge), a reader (`grep`, `cat`, `sed`, ...) of `tools/<dir>/*.mjs` with no `node` run in the same command (playbook-read) | `tools/eval/collect.mjs` (4 constants, 3 lines) | none: a measurement fix for the 75 of 590 (13 %) |

Total, probable: about 58 to 68 calls over the 6 sessions (10 to 11 per run), on top of F5a's.

Tests: `tools/run-state/status.test.mjs` (6: `agent_id` validation, `has` by agent, `statusLines`, the append tail and `open`, no status on a refused append) and `tools/eval/collect.test.mjs` (1, the classifier), each written before the code and failing at the base (a missing export, a `records` class). `node --test tools/playbooks/*.test.mjs tools/run-state/*.test.mjs tools/eval/*.test.mjs`: 870 pass, 0 fail.

Not done here: rank 7 (`append --sheet`), left to the main thread's call against [R-EDIT-01].
