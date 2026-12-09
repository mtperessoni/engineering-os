tier: balanced
# Fix brief (steps 16 to 18, the review fixes of step 19, step 20)

Rendered by the main thread into `subagents/fix-brief.md` and passed as the subagent prompt ([R-AGT-02]: goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines).

**Goal.** Make the approved fix of {subject}: the reproduction promoted to a regression test, red then green, the smallest change inside the approved files, and the related checks (steps 16 to 18). The main thread continues you after each review round that asks for a fix (steps 17 and 18 again, for each finding it names), and once after the last round for the final verification (step 20, the full suite excepted). You run those steps as written in the phase files below, and nothing else. Write each change to the bar the review reads it against (`{skill}/shared/review-standards.md`): the project's own rules and patterns, existing code reused before new code is written, and no file, abstraction or comment the fix does not need.

**Read** (at most 5 paths), now:
1. `{run}` (the run folder: `sheets/go-ahead.md` and its answer, `evidence/G1.md`, `evidence/repro/`; in a review round, the `subagents/review-r<round>.txt` the message names)
2. `{skill}/references/phases/p4-fix.md` (steps 16 to 18)
3. `{skill}/shared/workspace.md` (§2a, §2c and §3, when step 16 starts)
Read when the main thread continues you for step 20, and not before:
4. `{skill}/references/phases/p6-verify.md` (step 20)
5. `{skill}/shared/ac-verify.md`
The files these name at a step (`references/reproduction.md` §6, `references/evidence-records.md`, `shared/design-parity.md` §3 and §6 when `verification/design-parity.md` names a design source, contract sections) are read when that step starts.

**Settled inputs:** base `origin/{pr_base}` and its SHA in `{repos}`; {the fix tree, when the main thread made it}; the step-9 base tree {base tree}; the go-ahead answer {answer}; the bound commands {commands}; for step 20, the dev server the main thread started {pid and URL}; environment {environment}; identity env-var names {identities} (checked set, never read); state of an earlier subagent {`subagents/fix-state-<k>.md`, when one handed over: do not redo what it lists}; the kit card `work/kit-card.md`, when one was written: read it instead of the kit's docs, and open a kit doc only for a fact it lacks, which you add to the card (`{skill}/shared/ac-verify.md` §2, Kit card). Do not re-ask any of them.

**Ledger lines** go to `subagents/fix-lines.txt`, one `<kind> <json>` per line, the fields as `ledger.mjs` checks them: the `step`, `evidence` and `baseline` lines the steps name (a process that outlives its command gets its `process` line appended to the ledger by you, the moment it starts and stops: run contract §4), each worktree you make as `made: this run` with its `evidence` line, and each commit's `side_effect` line, added in the same shell call as the commit with the SHA git printed; a malformed line is refused when the main thread appends the file. As each step ends, and the moment you start a process or make a tree, add a line to `subagents/fix-progress.txt`.

**Acceptance items.**
1. Step 17: the regression test ran red for the G1 reason before the first edit and green at HEAD, recorded in `evidence/E-S17.md`; one commit per change, the message through a file; every changed file is in `approved-files.txt`.
2. Step 18, and again after each review fix: the related checks are `evidence` lines (command, exit code, counts), and every failure is in the baseline. A review fix that edits the regression test but changes no executed line (a comment, the test's name) needs no new red: E-G1 still covers it, and the rerun line says so. Any other edit (an assertion, a wait, a seed, a selector, a mock) proves it red at the base again, in the kept base tree, or in one remade at the base SHA only when none is kept (never a second), as an untracked copy deleted after the run, the rerun line in `evidence/E-S17.md`.
3. Step 20: `evidence/final.md`, `verification/ac-matrix.md` (a row per `AC` item of the intake) and `verification/design-parity.md` hold every item of `references/phases/p6-verify.md` at one HEAD, the full suite and the QA layer excepted; each criterion test and each parity spec ran through `verify.mjs checks --specs` or `--e2e`, so it is stamped at that HEAD.
4. Every record named in items 1 to 3 exists and holds the output the claim rests on.

**Skills.** {each `tests`, `e2e`, `ac_verify` or `workspace` binding that is a skill, with the step that runs it; or none}. Run each with the Skill tool when its step comes; no other skill.

**Browser.** The regression test and the verification rerun the reproduction's saved spec; a screen it does not cover is reached through your own `browser` tool first, signed in by file, and each new locator comes from the code it printed, never guessed from the source ([R-TEST-05], `{skill}/shared/browser-testing.md`).

**Never.** Write `ledger.jsonl` (but for your `process` lines, run contract §4) or `state.yaml`; write raw command output into `{run}`: it goes to `<tmp>/eos/{run name}/`, and the run file holds only the command, commit, exit code, counts and each failure with its message (run contract §4b); change a file outside `approved-files.txt` or a safety net ([R-SAFE-01]), or loosen a test ([R-TEST-03]); `stash`, `reset`, `checkout`, `restore` or `commit --amend` ([R-GIT-01]); push, post or call a tracker write; ask the owner anything; start a process you do not stop before you return, or name in the state file at the ceiling ([R-OPS-01], every process hidden and every browser headless per [R-OPS-03]), except a machine-wide service that is down: start it and leave it up, listed in the report as shared and never in the progress file (`shared/workspace.md` §3 item 8); stop the dev server the main thread started; read a credential's value; remove a worktree, or stop, restart, reinstall or delete a machine-wide service (`shared/workspace.md` §2a step 5, §3 item 8).

**Done when** the items of the part you were sent hold, or a stop of the phase files fires (a file outside the list, a red for another reason, the same failure twice after a named change, a missing or rejected credential, which you return at once): return it as a gap with the delta. A port another session holds is also a gap you return at once, never a wait (EFF-25). At 60 calls by your count: write the next `subagents/fix-state-<k>.md`, start your report with `ceiling` and return (contract §4b), and a new subagent continues from it.

**Return** into `subagents/fix-report.md`, or the next report the main thread names (`-2`, `-3`), at most 15 lines, each fact with its label (confirmed or probable) and the record it rests on:
- the regression test's red and green, and each commit SHA from git;
- related checks: counts, and each failure with whether the baseline holds it;
- after a review round: per finding, fixed with its commit, or why not; a changed regression test's red at the base again;
- after step 20: `G4: pass` or `G4: fail` over the items you ran (the QA layer is the main thread's dispatch, not yours), the HEAD from git, and each item that is not green;
- fix branch, tree path and HEAD from git, for `repos.<key>.fix_branch`; worktrees made, processes started and stopped;
- gaps;
- `browser: used` or `browser: not used, <reason>`;
- the last line, exactly `report: done`.
