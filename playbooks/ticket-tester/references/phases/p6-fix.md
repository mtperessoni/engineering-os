# P6 Fix to green (steps 25 to 30; G-FIX, G-GREEN)

Only after item 2 A or B; else Finish. Read `references/fix-to-green.md` before step 25; each step follows its section. A fix after a long proof is the costliest place to work in the main thread, so the main thread only shows the sheet, decides and records. The work runs in subagents, one at a time:

| Steps | Who | Brief |
|---|---|---|
| 25, reading the code | Part A subagent, `eos-investigator`, read-only | `assets/fix-brief.md` |
| 26 to 28 | Part B subagent, `eos-executor`, a new dispatch after G-FIX | `assets/fix-b-brief.md` |
| 29 | One read-only reviewer | `shared/review-brief.md` |
| 30 | A new proof subagent | `assets/prove-brief.md`, re-test form |

Part A is of type `eos-investigator`, because it names causes and options from failures, as a diagnosis does; part B is of type `eos-executor`, because the approved sheet settles what it does ([R-AGT-03]). Either is `general-purpose` where its type is not installed (`model: opus` for part A, `model: sonnet` for part B, each brief opening its `tier:` line), and so is part B when the `workspace` binding is a skill or has an `after:` skill. The proof subagent's type is step 14's. Part B is a new subagent started from `work/fix/options.md`, `sheets/fix.md`, the last part-A report and the answer, never a continuation of part A's. Contract §4b says how the threads work: lines file, progress file, the wait, the budget, an answer that continues a subagent. Each returns at most 15 lines into `subagents/` and asks the owner nothing. A report that starts with `ceiling`, or has no closing `report: done`, goes to the next subagent as contract §4b says, and only the last report goes on below. When one returns, the main thread appends its lines file as §4b says, each commit's `side_effect` line in it with the SHA from git, and rewrites `repos.<key>.fix_branch`. A round's brief, reports, lines and progress are named `fix-r<n>-*` and, at step 30, `prove-r<n>-*`, so an earlier round's stay.

25. **Fix sheet** (§2). From `work/fix/options.md` and the subagent's report, fill `assets/fix-sheet.md` into `sheets/fix.md`: per finding the cause, options, callers and risks, the regression test and the files; then the regression guard and `Done when:`. Stop every process the run started, append the waiting G-FIX line, the snapshot `E-G-FIX-snap` (contract §6), with `--check` on the sheet, set `status: waiting-human`, `next: 25`, and ask (**Asking** in `SKILL.md`). This sheet is the decision sheet of [R-SCOPE-01]; G-FIX is its gate (§2), whose `waiting` and `pass` lines carry a `summary` (contract §5, Story): what the fix will change, then what the owner chose.
26. **Fix tree and baseline** (§3): the PR branch, or `<branch>-green` from the anchor, in the session's tree when step 14 reused it; the P2 run at the anchor is the baseline. A second round reuses the tree at its HEAD and skips this step (the reference's **Rounds**: at most two per run).
27. **Regression test, then the fix** (§4), per finding ([R-TEST-01]): red before the edit, the smallest change, green, one commit.
28. **Related checks** (§4) after the last finding.
29. **Review**: read `shared/review-brief.md` and run its loop over the fix diff with the fix sheet's `Done when:` as the acceptance items ([R-REV-01]); a Critical or High fix goes back to the part B subagent, continued, through steps 27 and 28.
30. **Re-test to green** (§5), at the HEAD the last review round read: P2 (the full suite in each repository the fix changed), every row re-proved or carried, flag-off, layout, the verdict recomputed. G-GREEN is its gate (§5), whose line carries a `summary`: the verdict and what stayed red. Then steps 21 to 24 again for the fix HEAD (§6).
