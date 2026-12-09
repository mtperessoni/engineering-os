# Bindings and workspace

> Load this when you change how a project plugs its own tools into a playbook, or how worktrees, specs, approved files, check commands and the baseline keep edits safe.

## Purpose

The playbooks are generic; each project differs in its tracker, PR host, test commands, browser suite and branch names. Bindings let a project supply that delta without changing the playbook. The workspace rules keep the owner's checkout untouched, keep every proof out of tracked files until the owner approves, and separate failures the change caused from those already on the base.

## Bindings

| Binding | What it names | Default when missing |
|---|---|---|
| `tracker` | how tickets are read and commented | none: the owner pastes the ticket, external claims are `probable`, no ticket comment is drafted |
| `pr_host`, `pr`, `pr_api` | the PR host and its read and write route | reads still run; every PR-host write stops at its sheet as `X-DEP` |
| `pr_base` | the branch PRs target, per repository | the remote's default branch, marked as a default on every sheet |
| `workspace` | how a worktree is made | the recipe of `_shared/workspace.md` §2a |
| `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite` | the team's test skill and check commands | the project's `bindings.check_defaults`, else the commands the repository's agent file or README names; none: not run (plan 075) |
| `repro`, `repro_unit`, `e2e` | where reproductions and browser specs live and how they run | `repro` drafted in the run folder; `e2e` the repository's own browser suite; none: no UI runner |
| `e2e_kit` | the project's reusable e2e kit and its catalog, built by `/e2e-kit` (plan 067) | none: runs build their own harness, as before |
| `design`, `ac_verify`, `review` | design source, team AC verifier, review lenses | none: the playbook's own method, core review passes only |
| `plan_dir` | where a size-L plan lives in a repository | none: the plan stays in the run folder |

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-BIND-01 | A binding is a skill, a recipe, a command or `none`, and may differ per repository. A step names bindings, never commands, and never invents one. | The playbook stays the same in every project; the project supplies only its delta. | `_shared/run-contract.md` §2; `_shared/workspace.md` §2c |
| RUN-BIND-02 | A team skill wins over a generic one. An adapter says how to use it (what to pass, which of its approvals and retries to skip, how its verdicts map to labels) and wins over the skill's own text, but never removes a gate of the playbook. | Team skills often approve, retry or post on their own; the playbook keeps its gates. | `_shared/run-contract.md` §2 (Kinds, Adapter) |
| RUN-BIND-03 | A missing binding never stops a run before the go-ahead: its documented default is taken, listed under Defaults taken, and claims resting on it are `probable`. | A missing piece lowers what the run can claim; it does not block an investigation the owner asked for. | `_shared/run-contract.md` §2 (Missing binding) |
| RUN-BIND-04 | A `pr_base` taken by default is marked as a default on every sheet that shows it. | A wrong base is the most expensive mistake of a PR; the owner corrects it on the sheet. | `_shared/run-contract.md` §2 |
| RUN-BIND-05 | The playbook never creates a plan folder in a team repository; a plan is copied there only when `plan_dir` names a folder and the go-ahead approved that file. | Where a plan lives is the team's choice, not the playbook's. | `_shared/run-contract.md` §2; `_shared/workspace.md` §2c |

## Worktrees and specs

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-WS-01 | The owner's main checkout is never switched or edited; code at the base is read with `git show` and `git grep` [R-GIT-01]. | The owner and other sessions work in that checkout. | `_shared/workspace.md` §2a; `bug-resolution/SKILL.md` step 5 |
| RUN-WS-02 | A worktree is made only when a step needs one: a detached tree at a fixed SHA for read-only work, a new branch from the fetched base only after the go-ahead, the PR's own branch for PR feedback. Never inside another checkout or on another subject's tree. | A branch cut before the answer is wasted when the owner stops or corrects the base, and both happen. | `_shared/workspace.md` §2a |
| RUN-WS-03 | Every tree is prepared as the team's is (git-ignored files copied, the setup step run) before a check runs in it. | A suite that reads an ignored file at import fails for setup reasons, which would read as a finding. | `_shared/workspace.md` §2a step 3 |
| RUN-WS-04 | At the end only the trees this run made are removed, never with force; a tree with unpushed work stays and is listed in the report. | Nothing the run started is left behind, and nothing the owner needs is destroyed [R-OPS-01]. | `_shared/workspace.md` §2a step 5 |
| RUN-WS-05 | A proof written before the go-ahead (a bug's reproduction) is an untracked or ignored file of a detached tree, copied with its output to the run folder; after the go-ahead it is promoted to a tracked path the go-ahead approved. | Nothing tracked changes before the owner's yes [R-SCOPE-01], yet the proof outlives the tree. | `_shared/workspace.md` §2b |
| RUN-WS-06 | A spec is never committed before the go-ahead, never weakened to pass and never deleted to get green [R-TEST-03]. | Each of these turns a red proof into a false green. | `_shared/workspace.md` §2b (Never) |

## Approved files, checks and baseline

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-WS-07 | The go-ahead's file list is written to `approved-files.txt`; before each commit and at each slice end a check lists every changed file outside it, and such a file reopens the go-ahead with the delta [R-SCOPE-03]. | Scope creep is caught by a check, not by memory. | `_shared/workspace.md` §2c |
| RUN-WS-08 | A bound check that does not exist at the commit being checked is never run from a newer tree: the repository's equivalent at that commit runs, or the check is recorded `not run: absent`. | A newer tree's check applies the newer tree's rules to old code. | `_shared/workspace.md` §2c |
| RUN-WS-09 | A baseline (the full suite at the base SHA, then the related checks of the approved files) runs once per repository and base, in a detached tree, before the first edit; a failure counts against the change only when it is not in the baseline. | Pre-existing failures are separated from new ones, so the run neither hides nor chases them. | `_shared/workspace.md` §3 |
| RUN-WS-10 | The baseline starts only once the run knows which repository it changes; an analysis, a handoff or a verify-only route runs none. | A pilot run spent a full suite before attribution and never used it. | `_shared/workspace.md` §3 (When) |
| RUN-WS-11 | A reused base tree first loses every untracked reproduction spec before the baseline runs in it. | The reproduction's red would enter the baseline and hide the very failure the fix must turn green. | `_shared/workspace.md` §3 step 4 |
