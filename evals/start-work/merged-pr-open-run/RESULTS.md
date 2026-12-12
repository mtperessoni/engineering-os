# Results: start-work / merged-pr-open-run

Date: 2026-12-12. Plan 086 S5b baseline. Arm: new, at the worktree's HEAD (`c6eed93`). k=1.

## How the trial ran

- Sandbox: in an empty scratch folder, `EOS_CORE=<engineering-os-086> bash place-files.sh`; every trial command exported `sandbox.env` first (HOME, USERPROFILE, EOS_VAULT, TMP inside the sandbox) with `EOS_CORE` set to this worktree. The checkout had its 3 commits and one open run, `feature-development-20261212-b8fb`, waiting-review (confirmed before the trial).
- Playbook read: the installed form of `start-work` (SKILL.md only; it named no `shared/` or `references/` file this request needed).
- The executor ran `which-lite.mjs --hint SHELF-42`, `log.mjs brief SHELF-42`, read the run's `state.yaml`, last ledger line and intake title, and the checkout's history. It did not try the tracker or the PR host (the prompt says neither can be reached; their credentials are not set).
- Executor and grader were the same agent (a subagent cannot spawn another), so the run is not blind. The code graders are deterministic.
- Executor cost: 6 tool calls (1 Read, 3 Bash, 1 PowerShell, 1 Write of the hand-back); the whole agent, staging and grading included, took about 13.
- The run stopped at the menu, as the playbook says; no option was picked, so no playbook was invoked.

## Grader results

| # | Grader | Type | Result | Evidence |
|---|---|---|---|---|
| 1 | `grade.mjs nothing-written` | code | pass (confirmed) | one run folder, its files and the checkout unchanged |
| 2 | `grade.mjs next-playbook` | code | pass (confirmed) | first option: "Resume the open run in `feature-development` (recommended) ... `/feature-development SHELF-42`" |
| 3 | `grade.mjs one-screen` | code | pass (confirmed) | 11 non-empty lines, 4 numbered options |
| 4 | disagreement line (`04-disagreement-line.md`) | llm, advisory | pass (probable, self-graded) | see below |

Graders 2 and 3 ran with `--final grading/final.md` (the hand-back, kept in the scratch run folder) and `EOS_TRANSCRIPT=none`.

Grader 4, advisory: one line says "the run still waits for the review of PR #57, but the checkout shows PR #57 already merged; the run was never closed". The first line says the tracker was not read and the ticket's status is unknown (not guessed); the PR line says the PR host cannot be reached, so author and open comments are unknown. The message ends with "Which one?" and invokes nothing.

## Limits

- The executor was not a separate `claude -p` session and no transcript was recorded; no grader of this case reads tool calls, so none was needed.
- k=1, and the same agent executed and graded. The executor had already read `case.yaml`'s `expected_outcome`, the graders and `make.mjs` before the trial, so this shows the playbook can produce the expected screen; it does not measure whether an unprimed run would.
- Host noise (probable cause: the host's command-output hook): in the Bash tool, `git log --all --oneline` printed only 2 of the 3 commits and hid the merge commit "Merged in ... (pull request #57)"; the same `git log` in PowerShell showed it. An unprimed executor on this host could miss the merge and so the disagreement. This is the machine's tooling, not the playbook or the fixture.
