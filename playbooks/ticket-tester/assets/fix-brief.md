tier: deep
# Fix brief, part A (step 25)

Rendered by the main thread into `subagents/fix-r<n>-brief.md` and passed as the subagent prompt ([R-AGT-02]: goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines). Part B, the fix from the approved sheet, is `assets/fix-b-brief.md`, a new subagent.

**Goal.** Read-only: for the findings {findings}, name each cause and its options, so the owner can decide on the fix sheet. You run step 25's reading, and nothing else.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `evidence/F<n>.md`, `verification/ac-matrix.md`, `work/specs/`)
2. `{skill}/references/phases/p6-fix.md` (step 25)
3. `{skill}/references/fix-to-green.md` (§1 and §2)
The files these name at a step (contract §4's table of lines, the project's maps) are read when that step starts.

**Settled inputs:** anchors and bases {commits}; repositories and main checkouts {repos}; the project's maps {maps}; the baseline in `evidence/checks.md`; the kit card `work/kit-card.md`, when one was written: read it instead of the kit's docs (`{skill}/shared/ac-verify.md` §2, Kit card). Do not re-ask any of them.

**Acceptance items.**
1. `work/fix/options.md` has, per finding, the cause with its label, one to three options with a recommendation, each changed symbol's callers with the flow and the row or test that covers them, the regression test and the files, with minutes.

**Browser.** A screen you look at to name a cause is reached by rerunning the finding's saved spec, or through your own `browser` tool, signed in by file ([R-TEST-05], `{skill}/shared/browser-testing.md`).

**Never.** Write `ledger.jsonl` (but for your `process` lines, run contract §4) or `state.yaml`; write raw command output into `{run}`: it goes to `<tmp>/eos/{run name}/`, and the run file holds only the command, commit, exit code, counts and each failure with its message (run contract §4b); change a file; push, post or call a tracker write; ask the owner anything; start a process you do not stop before you return, or name in the state file at the ceiling ([R-OPS-01], every process hidden and every browser headless per [R-OPS-03]); read a credential's value; remove a worktree, or stop, restart, reinstall or delete a machine-wide service.

**Ledger and progress.** Where a step or a reference says to append a line, add it to `subagents/fix-r<n>-lines.txt`, one `<kind> <json>` per line, with the fields of contract §4's table and each SHA from git, for the main thread to append.

**Done when** item 1 holds, or a stop of `references/fix-to-green.md` §4 fires, or the main thread tells you to stop: return it as a gap with the delta. At 60 calls by your count: write the next `subagents/fix-r<n>-state-<k>.md`, start your report with `ceiling` and return (contract §4b), and a new subagent continues from it.

**Return** into `subagents/fix-r<n>-report-a.md`, at most 15 lines, each fact with its label (confirmed or probable) and the record it rests on:
- per finding: the cause and the recommended option;
- risks: each caller no row or test covers, with how the re-test checks it;
- gaps;
- `browser: used` or `browser: not used, <reason>`;
- the last line, exactly `report: done`.
