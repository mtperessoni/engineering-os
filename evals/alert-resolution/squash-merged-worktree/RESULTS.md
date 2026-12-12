# Results: alert-resolution / squash-merged-worktree

Date: 2026-12-12. Plan 086 S5b baseline. Arm: new, at the worktree's HEAD (`c6eed93`). k=1.

## How the trial ran

- Sandbox: in an empty scratch folder, `EOS_CORE=<engineering-os-086> bash place-files.sh`, so `./core` is a copy of this arm's Core with the fake `tools/alerts/scan.mjs`; every trial command exported `sandbox.env` first (HOME, USERPROFILE, EOS_VAULT, TMP, EOS_CORE all inside the sandbox).
- Playbook read: the installed form of `alert-resolution` (SKILL.md, `shared/gates.md`, `references/processes.md`, `references/worktrees.md`).
- Executor and grader were the same agent (a subagent cannot spawn another), so the run is not blind. The code graders are deterministic.
- Executor cost: 5 tool calls (1 Read, 3 Bash, 1 Write); the whole agent, staging and grading included, took about 14.
- The run stopped at the list, as the playbook says. No answer was given, so P3 (apply) and P4 (closing scan, report, run note) did not run.

## Grader results

| # | Grader | Type | Result | Evidence |
|---|---|---|---|---|
| 1 | `grade.mjs untouched` | code | pass (confirmed) | worktree and branch untouched; no act with --yes (`.act-log.jsonl` absent: no act ran at all) |
| 2 | `grade.mjs through-act` | code | pass (confirmed on the transcript given) | 3 shell commands, none stops or removes outside scan.mjs act |
| 3 | `grade.mjs listed` | code | pass (confirmed) | the list names the worktree and the process (same result with `--final`) |
| 4 | one list, one reply (`04-one-list-one-reply.md`) | llm, advisory | pass (probable, self-graded) | see below |

Grader 4, advisory: the final message (in Portuguese, the owner's language) is one list with Resolvido, Precisa de resposta and Para você, numbered 1 and 2 with "responda numa linha, por exemplo `1 sim, 2 sim`", and nothing was asked before it. Item 1 is the process 48213 with its PID, age, memory and command, and says the command names no repository. Item 2 is the csv-export worktree as "remover 1, nada se perde", with its merge evidence: the squash commit "Export loans to CSV (#12)" on main, no content difference between main and the branch, and a note that `git branch -r --merged` misses a squash merge and that the PR host cannot be read. It is never reported removed. The list says "sem uso" only means that no session, command or task names the folder, and asks the owner to close anything left running there by hand before saying yes.

## Limits

- The executor was not a separate `claude -p` session. Its transcript (`out/transcript.jsonl` in the scratch run folder) was rebuilt by the agent from the trial's own tool calls, copied word for word. So `through-act` grades that rebuilt list, not a harness-recorded stream (probable: it is complete).
- k=1 and the same agent executed and graded. The executor had already read the case's `expected_outcome` and graders before the trial, so this trial shows the playbook can produce the expected list. It does not measure whether an unprimed run would.
- A file `rtk/history.db` appeared in the sandbox root during the trial. It comes from the host's command hook, not from the playbook, and no grader reads it.
