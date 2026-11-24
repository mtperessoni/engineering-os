# Fix brief (step 25, then steps 26 to 28)

Rendered by the main thread into `subagents/fix-r<n>-brief.md` and passed as the subagent prompt ([R-AGT-02]: goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines).

**Goal.** Part A, read-only: for the findings {findings}, name each cause and its options, so the owner can decide on the fix sheet. Part B, sent only after G-FIX passes, by continuing this subagent with the answer: make the approved fixes, each with its regression test. You run step 25's reading and steps 26 to 28, and nothing else. Write each fix to the bar the review reads it against (`{skill}/shared/review-standards.md`): the project's own rules and patterns, existing code reused before new code is written, and no file, abstraction or comment the fix does not need.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `evidence/F<n>.md`, `verification/ac-matrix.md`, `work/specs/`; in part B `sheets/fix.md`, the answer and `approved-files.txt`)
2. `{skill}/references/phases/p6-fix.md` (the steps)
3. `{skill}/references/fix-to-green.md` (§1 and §2 in part A, §3 and §4 in part B)
4. `{skill}/shared/workspace.md` (§2a and §2c in part B)
The files these name at a step (contract §4's table of lines, the project's maps) are read when that step starts.

**Settled inputs:** anchors and bases {commits}; repositories and main checkouts {repos}; the project's maps {maps}; the baseline in `evidence/checks.md`; the bound commands {commands}; for a regression test that needs the app: environment {environment}, identity env-var names {identities} (checked set, never read), flags {flags}. Do not re-ask any of them.

**Acceptance items.**
1. Part A: `work/fix/options.md` has, per finding, the cause with its label, one to three options with a recommendation, each changed symbol's callers with the flow and the row or test that covers them, the regression test and the files, with minutes.
2. Part B: each finding's regression test ran red before the edit and green after it, with its record in `evidence/fix/F<n>.md`, and one commit per finding, the message through a file.
3. Part B: the related checks of step 28 are in `evidence/fix/`, and every failure there is in the baseline.

**Never.** Write `ledger.jsonl` or `state.yaml`; write raw command output or a browser trace into `{run}`: it goes to `<tmp>/eos/{run name}/`, and the run file holds only the command, commit, exit code, counts and each failure with its message (run contract §4b); change a file in part A; change a file outside `approved-files.txt`, a safety net ([R-SAFE-01]), or loosen a test ([R-TEST-03]) in part B; `stash`, `reset`, `restore` or `commit --amend` ([R-GIT-01]); push, post or call a tracker write; ask the owner anything; start a process you do not stop before you return, or name in the state file at the ceiling ([R-OPS-01], every process hidden per [R-OPS-03]), except a machine-wide service that is down: start it and leave it up, listed in the report as shared and never in the progress file (`shared/workspace.md` §3 item 8); read a credential's value; remove a worktree, or stop, restart, reinstall or delete a machine-wide service (`shared/workspace.md` §2a step 5, §3 item 8).

**Ledger and progress.** Where a step or a reference says to append a line, add it to `subagents/fix-r<n>-lines.txt`, one `<kind> <json>` per line, with the fields of contract §4's table and each SHA from git, for the main thread to append. The tools write the facts (contract §4b), each with `--lines subagents/fix-r<n>-lines.txt`: every check through `check`, every process through `proc`, every commit through `commit`; by hand only the `step`, `baseline` and judgment `evidence` lines. As each step ends, and the moment you start a process or make a tree, add a line to `subagents/fix-r<n>-progress.txt` (the step; the pid and command; the path and SHA).

**Done when** the part's items hold, or a stop of `references/fix-to-green.md` §4 fires (a file outside the list, a red for another reason, three failed fixes for one finding), or the main thread tells you to stop: return it as a gap with the delta. Past about 60 calls: write the next `subagents/fix-r<n>-state-<k>.md`, start your report with `ceiling` and return (contract §4b), and a new subagent continues from it.

**Return** into `subagents/fix-r<n>-report-a.md` or `subagents/fix-r<n>-report-b.md`, or the next report the main thread names, at most 15 lines, each fact with its label (confirmed or probable) and the record it rests on:
- per finding: the cause and the recommended option (part A); red, green and the commit SHA from git (part B);
- risks: each caller no row or test covers, with how the re-test checks it;
- fix branch and tree path, and the fix HEAD from git, for `repos.<key>.fix_branch`;
- gaps;
- the last line, exactly `report: done`.
