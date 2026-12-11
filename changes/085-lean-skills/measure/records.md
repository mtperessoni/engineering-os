# Plan 085 S5: what a run records, who reads it, what stays

Read when: a playbook rewrite (S3, S4, S7) decides what its text still asks a run to record.

Method: the readers are a grep of `tools/cockpit/`, `tools/eval/collect.mjs`, `tools/run-state/` (`ledger.mjs`, `checks.mjs`, `proof.mjs`, `audit.mjs`), `tools/run-log/` and `playbooks/_shared/resume.md`. The call counts replay one audited, closed bug-resolution run of 2026-12-07 (main thread 105 record calls, the cohort mean is 98; 117 ledger lines in 33 appends), classed with `collect.mjs classifyCall`. Counts are confirmed; the "after" figures are estimates (probable).

## Where the 105 main-thread record calls went

| Class | Calls | Verdict | After (probable) |
|---|---|---|---|
| `ledger.mjs append` alone (an answer, a waiting gate, a step) | 27 | merge: an answer or a step's lines ride on the next call that does work; the files they cite ride in the same batch (`file` blocks, below) | about 12 |
| `append` on the work command | 2 | keep | 2 |
| Reading the ledger or `state.yaml` back (`node -e`, `sed`, `grep`, `tail`) | 8 | cut: `append` prints `last:` and `processes:`, `ledger.mjs open` prints them alone | 1 |
| A subagent's ID written to `subagents/<name>-id.txt` | 4 | cut: the dispatch `step` line's `agent_id` holds it (`ledger.mjs has --kind step --agent`) | 0 |
| A standalone `checks.mjs` call, or reading its source to learn a check | 10 | cut: the checks run inside `append --check`; `--help` prints the formats (S2b) | 1 |
| `mkdir` of run folders | 2 | cut: Write and `file` blocks create folders | 0 |
| Write of a sheet, evidence file, ship body, brief (`sheets/`, `evidence/`, `ship/`, `subagents/`, `intake.md`, `report.md`, `final-message.md`, `work/`) | 24 | merge: written by a `file` block in the append that cites it, when the gate or step line follows at once | about 14 |
| Edit of a sheet's Answers line | 2 | cut: the `answer` lines hold the owner's words and what followed; the label check reads no sheet Answers line it needs | 0 |
| Edit of `state.yaml` (`repos`, `handoff`) | 3 | keep (no line key carries them yet) | 3 |
| Edit of a ship body, evidence, report or final message | 6 | keep (a correction is an Edit, never a rewrite) | 6 |
| Read of `evidence/`, `verification/` | 2 | keep | 2 |
| `ledger.mjs new`, `validate`, `log.mjs` | 5 | keep | 5 |
| Other (`orca worktree`, a git status read, a progress tail) misfiled as records | 10 | not records | 10 |
| **Total** | **105** | | **about 56** |

Subagents: 76 record calls in this run (the cohort mean is 103). The same classes apply (a lines file plus its files in one append per step, no state read back, no ID file); at the same ratio about 40 (probable).

## Every record, its readers and its verdict

| Record | Writer | Readers | A transcript holds it | Verdict |
|---|---|---|---|---|
| `gate` lines | main | cockpit lanes and marks (`sources/runs.mjs`), `collect.mjs` phases and bounds, `checks.mjs` g1/g4/proof/verdict, `ledger.mjs` stop stamp and `do_not_redo`, resume | partly | keep |
| `answer` lines | main | `checks.mjs outward` (owner answers), `ledger.mjs` owner-word check, cockpit, `collect.mjs` (owner turns, first fail) | yes, but transcripts go after 30 days | keep (proof and safety) |
| `side_effect` lines | main | `ledger.mjs has` (never repeat), `collect.mjs` R-OUT-01, cockpit | partly | keep |
| `evidence` lines | main, subagent | `checks.mjs` labels, proof, uncited IDs; sheets and report cite them | no | keep; one per claim a reader cites |
| `review` lines | main | `collect.mjs` phases, `checks.mjs` proof, cockpit | no | keep |
| `baseline` lines | main | `checks.mjs` proof (P-REGRESSION) | no | keep |
| `process` lines | whoever starts one | `ledger.mjs` status `processes:`, leak check | partly | keep (R-OPS-01) |
| `artifact` lines | main | `checks.mjs` sha check, Vault sync | no | keep |
| `step` lines (a step-less ledger is pinned by `tools/cockpit/sources/stepless-ledger.test.mjs`) | main, subagent | cockpit marks (optional: lanes also come from gates), `do_not_redo`, `collect.mjs` (deviation, back, an S19 review step) | yes | optional: write one for a dispatch (`agent_id`, `brief`), a deviation, a `back`, a milestone; any other step's fact rides on the line the moment writes, `next` and `progress` included |
| `state.yaml` `next`, `progress`, `status`, `route`, estimates | `append` | cockpit, resume, `collect.mjs` | no | keep, written by `append` from any line (S5) |
| `state.yaml` `repos`, `handoff` | main (Edit) | resume, `ledger.mjs` sha fill, cockpit | no | keep |
| `intake.md` | main | cockpit, `checks.mjs`, `proof.mjs` | partly | keep, one write |
| `sheets/<kind>.md` | main | owner, `checks.mjs` render and labels | yes (printed) | keep, written in the gate's append |
| sheet Answers line | main (Edit) | `checks.mjs` labels checks it when present, nothing requires it; `cockpit/shared/reply.mjs` does not read it (its only match is the function name `quickAnswers`) | yes | cut by default: the `answer` lines hold the words, the gate line's `summary` what followed (`sheets.md` §7, `run-records.md` §4e) |
| `evidence/E-*.md` | main, subagent | gates and sheets cite them; `proof.mjs` | no | keep only when it holds more than the claim (run-records §4b) |
| `verification/ac-matrix.md` and design parity | main, subagent | `checks.mjs proof`, `g4` | no | keep |
| `ship/*` bodies | main | outward check, audit | partly | keep |
| `subagents/<name>-brief.md` | main | the Task prompt, `checks.mjs brief`, `collect.mjs` | yes | keep, written in the dispatch's append |
| `subagents/<name>-id.txt` | main | none (`agent_id` on the step line) | yes | cut |
| a subagent's answer copied to `subagents/` by the main thread | main | none when the subagent wrote its own record | yes | cut: the subagent's own files and its step line's `report` hold it |
| `work/` files | main, subagent | `checks.mjs` (G1 coverage), resume | partly | keep what a gate or resume reads |
| `report.md` | closer | cockpit, `run-log` story, `checks.mjs` | no | keep |
| `final-message.md` | closer, main | `checks.mjs` uncited IDs, `collect.mjs` | yes (printed) | keep |
| `refusals.jsonl` | `ledger.mjs` | `collect.mjs` refusal counts | no | keep |

## What each playbook's text must drop (S3, S4, S7)

- **bug-resolution**: any `-id.txt` file; reading `ledger.jsonl` or `state.yaml` back; a standalone `checks.mjs` call before or after an append; `mkdir` of run folders; the sheet's Answers-line Edit; a `step` line for a step whose fact another line carries; a brief, sheet or evidence file written in a call apart from the append that cites it.
- **feature-development**: the same list; its slice-end `step` lines become optional where a `review` or `gate` line closes the slice.
- **ticket-tester, pr-review**: the same list, but the scope line stays a `step` line carrying `state: {estimate_min}`: `ledger.mjs` stamps `stop_at_min` only from a step line on these two playbooks, so that step line is kept.
- **pr-feedback**: the same list.
- **every playbook**: no copy of a subagent's answer when the subagent wrote its own record.
