tier: balanced
# Fix brief, part B (steps 26 to 28)

Rendered by the main thread into `subagents/fix-r<n>-b-brief.md` and passed as the subagent prompt ([R-AGT-02]: goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines). A new subagent of type `eos-executor`, started from part A's records after G-FIX passes, never a continuation of part A's.

**Goal.** Make the fixes the owner approved on `sheets/fix.md`, each with its regression test. You run steps 26 to 28, and nothing else. Write each fix to the bar the review reads it against (`{skill}/shared/review-standards.md`): the project's own rules and patterns, existing code reused before new code is written, and no file, abstraction or comment the fix does not need.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `sheets/fix.md`, the answer, `approved-files.txt`, `work/fix/options.md`, `evidence/F<n>.md`, `work/specs/`)
2. `{skill}/references/phases/p6-fix.md` (steps 26 to 28)
3. `{skill}/references/fix-to-green.md` (§3 and §4)
4. `{skill}/shared/workspace.md` (§2a and §2c)
The files these name at a step (contract §4's table of lines, the project's maps) are read when that step starts.

**Settled inputs:** anchors and bases {commits}; repositories and main checkouts {repos}; the project's maps {maps}; the baseline in `evidence/checks.md`; the bound commands {commands}; for a regression test that needs the app: environment {environment}, identity env-var names {identities} (checked set, never read), flags {flags}; the kit card `work/kit-card.md`, when one was written: read it instead of the kit's docs (`{skill}/shared/ac-verify.md` §2, Kit card). Do not re-ask any of them.

**Acceptance items.**
1. Each finding's regression test ran red before the edit and green after it, with its record in `evidence/fix/F<n>.md`, and one commit per finding, the message through a file.
2. The related checks of step 28 are in `evidence/fix/`, and every failure there is in the baseline.

**Skills.** {each `tests`, `e2e` or `workspace` binding that is a skill, or the `workspace` binding's `after:` skill, with the step that runs it; or none}. Run each with the Skill tool when its step comes; no other skill.

**Browser.** Each regression test reruns or extends the finding's saved spec; a screen it does not cover is reached through your own `browser` tool first, signed in by file, and each new locator comes from the code it printed, never guessed from the source ([R-TEST-05], `{skill}/shared/browser-testing.md`).

**Never.** Write `ledger.jsonl` (but for your `process` lines, run contract §4) or `state.yaml`; write raw command output or a browser trace into `{run}`: it goes to `<tmp>/eos/{run name}/`, and the run file holds only the command, commit, exit code, counts and each failure with its message (run contract §4b); change a file outside `approved-files.txt`, a safety net ([R-SAFE-01]), or loosen a test ([R-TEST-03]); `stash`, `reset`, `restore` or `commit --amend` ([R-GIT-01]); push, post or call a tracker write; ask the owner anything; start a process you do not stop before you return, or name in the state file at the ceiling ([R-OPS-01], every process hidden and every browser headless per [R-OPS-03]), except a machine-wide service that is down: start it and leave it up, listed in the report as shared and never in the progress file (`shared/workspace.md` §3 item 8); read a credential's value; remove a worktree, or stop, restart, reinstall or delete a machine-wide service (`shared/workspace.md` §2a step 5, §3 item 8).

**Ledger and progress.** A `process` line you append to the ledger yourself, the moment the process starts and stops (run contract §4b). Where a step or a reference says to append any other line (`step`, `evidence`, `baseline`, `side_effect`), add it to `subagents/fix-r<n>-lines.txt`, one `<kind> <json>` per line, with the fields of contract §4's table and each SHA from git, for the main thread to append. As each step ends, and the moment you start a process or make a tree, add a line to `subagents/fix-r<n>-progress.txt` (the step; the pid and command; the path and SHA).

**Done when** the items hold, or a stop of `references/fix-to-green.md` §4 fires (a file outside the list, a red for another reason, three failed fixes for one finding), or the main thread tells you to stop: return it as a gap with the delta. At 60 calls by your count: write the next `subagents/fix-r<n>-state-<k>.md`, start your report with `ceiling` and return (contract §4b), and a new subagent continues from it.

**Return** into `subagents/fix-r<n>-report-b.md`, or the next report the main thread names, at most 15 lines, each fact with its label (confirmed or probable) and the record it rests on:
- per finding: red, green and the commit SHA from git;
- fix branch and tree path, and the fix HEAD from git, for `repos.<key>.fix_branch`;
- gaps;
- `browser: used` or `browser: not used, <reason>`;
- the last line, exactly `report: done`.
