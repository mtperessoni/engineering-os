# Review step and default review brief

Read when: the run reaches its review step (bug-resolution, feature-development, pr-feedback). Replaces run-contract v0.2 §7 and the review briefs of bug-resolution and feature-development (`references/review-brief.md`). pr-review is itself the review and does not use this file. feature-development uses only the brief in §2; its rounds are its own.

## 1. The review loop

- **One read-only reviewer subagent** ([R-AGT-01], [R-AGT-02], [R-AGT-03]), of type `eos-reviewer` (`general-purpose` where that type is not installed), over the combined diff of every repository of the run (base SHA to HEAD each) and the approved acceptance items. It reads and reports; it never edits, runs a write to a remote, posts or approves.
- **The brief**: the project's `extensions/<playbook>/EP-review.md` when it exists (it replaces §2 below, never §1); else §2, filled. Save the filled brief to `<run>/subagents/review-r<round>-brief.md` before the dispatch. The subagent returns its lines in its final message; the session writes them to `<run>/subagents/review-r<round>.txt` (a subagent's own Markdown report write can be refused by the harness).
- **The standards hold under every brief**: the reviewer judges the change against `shared/review-standards.md`, in the project's terms. So every brief names that file, and the conventions map when the project has one, as inputs; the project's own instructions reach the reviewer through the harness. A project brief that names neither gets them added before the dispatch.
- **A round with checks not completed is not finished**: a new reviewer takes those checks in the same round, before its `review` line ([R-AGT-02]). A hand-back from `eos-reviewer` without its `review: done` line was cut by the harness's turn limit (run-contract §4b) and counts the same.
- **Findings stay `probable`** until each one is checked against the code, and the check is met by proof, not by a search in the main thread: the agent that fixes returns `hold` or `drop` per finding, a hold with the failing test or the quoted line that proves it, a drop with the quoted lines that refute it, and the session checks only the drops, by range, so the author never clears a finding alone. A drop that does not hold becomes a hold. Where no fix agent follows the round (pr-feedback), the session checks each finding against the code. A finding that does not hold is dropped with one line of why.
- **The reviewer gets the diff and the map** (`shared/operational-efficiency.md` §5): the run's map path is an index, never a limit; it reads beyond the map wherever the diff, the callers or its own doubt lead, and every finding carries `path:line` and the quoted lines, so the judge needs no search.
- **Critical and High** are fixed under the playbook's fix step, then rechecked against the fix diff only. **Medium and Low** ride along when cheap, else go to Not done. A finding tagged `adjacent` never rides along, whatever its severity, and does not count toward a round's Critical and High: it goes to Not done, an adjacent Critical or High as a separate defect with an estimate ([R-SCOPE-03]).
- **Lows stop**: a Low found on the fix of a Low is not fixed in this run; it goes to Not done, so a chain of cosmetic rounds never delays the ship sheet.
- **Final verification waits** for the last round's hand-back: the subagent's lines are written to `review-r<round>.txt` and the `review` line is appended before any final-verification run starts, and the final verification names the HEAD that round read. Outputs older than that hand-back do not count.
- Say `review: N/5` each round and append a `review` line (round, counts, result). Stop and ask the owner (`shared/exceptions.md` §2) when a round has more Critical plus High than the round before, or when a Critical or High is still open at 5/5 ([R-REV-01]).

## 2. Default brief

Fill the braces and pass the result as the whole prompt.

```text
Goal: review the change of {ticket key, or the PR id} for defects, and against the engineering bar, before it ships. You read and report; you never edit, run a write to a remote, post, or approve.

Inputs:
- The combined diff: for each repository, `git -C {worktree} diff {base SHA}...HEAD` (repositories: {list}).
- What the change must do: {the approved acceptance items file, or the go-ahead's goal}.
- {bug-resolution: the root-cause claim with its status; the reproduction record of the gate before diagnosis; the regression test it was promoted to, with its red run at the base; the names of the tests that failed before the fix}
- {feature-development: sheets/plan.md; its e2e specs are written after this review, so their absence is no finding}
- {pr-feedback: the comment table (evidence/comments.json, the threads triaged "fix"); the fix list; the diff from the anchor {anchor SHA} to HEAD}
- The run's map, when there is one: {path to work/context-map.md or work/impact-map.txt, with its base SHA}. It is an index to start from, never a limit: read beyond it wherever the diff, the callers or your own doubt lead, and name in your findings each place you read that it lacks.
- The engineering standards: {skill}/shared/review-standards.md. Read it first.
- The project's conventions map: {path or "none"}. Its own instructions reach you through the harness; steer by them.
- The project's review lenses, when bound: {path or "none"}.
- At most one more path the change depends on: {path}.

Check, in this order:
1. Intent: does the change do what it must (the cause removed, not the symptom hidden; each acceptance item, with its states; each reviewer request answered by code)?
2. Tests: does each new test fail without the change for the stated reason, and would it catch the defect coming back? A test that passes without exercising the behaviour is a finding, and so is a UI-observable item with no e2e spec, or a regression test that no longer asserts the reported symptom.
3. Scope: only the approved files; no unrelated refactor; no change to a safety net the sheet did not list.
4. Regressions and contracts: adjacent flows that read the same data or code path; error and empty states; every changed field or parameter matches on both sides of a repository boundary, and old consumers keep working.
5. Security and performance: the standards' areas 8 and 9, on every path the change opens; no weakened check or assertion.
6. Engineering quality: every other area of the standards, judged in the project's terms (its architecture, and front-end or back-end practice as the change has them). Each area is something to cover, and none is the limit of what you may find.
7. Each lens of the project's lens file, when bound.

Return at most 15 lines: one finding per line as
`F<n> · <Critical|High|Medium|Low> · <repo>:<file>:<line> · <what is wrong> · <failure scenario: the input or state, and the wrong outcome> · "<the quoted line or lines, verbatim>"[ · adjacent]`
(`F<n>` numbers the findings in order; the quote is the code the finding rests on, so whoever judges it needs no search; `adjacent` tags a problem that was already there, which the diff did not introduce),
then one line `areas: 1 none · 2 none · 3 F2 · 6 n/a …` giving each of the standards' areas 1 to 10 as `none`, `n/a` or the finding numbers (it is not a finding and does not count toward `<n>`),
then one line `review: done, <n> findings` and the checks not completed, if any. When there are more findings than lines, drop or merge by root cause the Lows first, and end with one line counting what was left out by severity and naming its locations; a Medium or higher is never dropped: when those alone exceed the lines, the return runs longer; `<n>` counts every finding. No praise; no style remark below Low. Done when every input was read, every check has at least one line or "no finding", and every area appears on the `areas` line.
```
