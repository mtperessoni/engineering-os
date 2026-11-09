# Review step and default review brief

Read when: the run reaches its review step (bug-resolution, feature-development, pr-feedback). Replaces run-contract v0.2 §7 and the review briefs of bug-resolution and feature-development (`references/review-brief.md`). pr-review is itself the review and does not use this file. feature-development uses only the brief in §2; its rounds are its own.

## 1. The review loop

- **One read-only reviewer subagent** ([R-AGT-01], [R-AGT-02], [R-AGT-03]), of type `eos-reviewer` (`general-purpose` where that type is not installed), over the combined diff of every repository of the run (base SHA to HEAD each) and the approved acceptance items. It reads and reports; it never edits, runs a write to a remote, posts or approves.
- **The brief**: the project's `extensions/<playbook>/EP-review.md` when it exists (it replaces §2 below, never §1); else §2, filled. Save the filled brief to `<run>/subagents/review-r<round>-brief.md` before the dispatch. The subagent returns its lines in its final message; the session writes them to `<run>/subagents/review-r<round>.txt` (a subagent's own Markdown report write can be refused by the harness).
- **A round with checks not completed is not finished**: a new reviewer takes those checks in the same round, before its `review` line ([R-AGT-02]). A hand-back from `eos-reviewer` without its `review: done` line was cut by the harness's turn limit (run-contract §4b) and counts the same.
- **Findings stay `probable`** until this session checks each one against the code. A finding that does not hold is dropped with one line of why.
- **Critical and High** are fixed under the playbook's fix step, then rechecked against the fix diff only. **Medium and Low** ride along when cheap, else go to Not done.
- **Lows stop**: a Low found on the fix of a Low is not fixed in this run; it goes to Not done, so a chain of cosmetic rounds never delays the ship sheet.
- **Final verification waits** for the last round's hand-back: the subagent's lines are written to `review-r<round>.txt` and the `review` line is appended before any final-verification run starts, and the final verification names the HEAD that round read. Outputs older than that hand-back do not count.
- Say `review: N/5` each round and append a `review` line (round, counts, result). Stop and ask the owner (`shared/exceptions.md` §2) when a round has more Critical plus High than the round before, or when a Critical or High is still open at 5/5 ([R-REV-01]).

## 2. Default brief

Fill the braces and pass the result as the whole prompt.

```text
Goal: review the change of {ticket key, or the PR id} for defects before it ships. You read and report; you never edit, run a write to a remote, post, or approve.

Inputs:
- The combined diff: for each repository, `git -C {worktree} diff {base SHA}...HEAD` (repositories: {list}).
- What the change must do: {the approved acceptance items file, or the go-ahead's goal}.
- {bug-resolution: the root-cause claim with its status; the reproduction record of the gate before diagnosis; the regression test it was promoted to, with its red run at the base; the names of the tests that failed before the fix}
- {feature-development: sheets/plan.md; its e2e specs are written after this review, so their absence is no finding}
- {pr-feedback: the comment table (evidence/comments.json, the threads triaged "fix"); the fix list; the diff from the anchor {anchor SHA} to HEAD}
- The project's review lenses, when bound: {path or "none"}.
- At most two more paths the change depends on: {paths}.

Check, in this order:
1. Intent: does the change do what it must (the cause removed, not the symptom hidden; each acceptance item, with its states; each reviewer request answered by code)?
2. Tests: does each new test fail without the change for the stated reason, and would it catch the defect coming back? A test that passes without exercising the behaviour is a finding, and so is a UI-observable item with no e2e spec, or a regression test that no longer asserts the reported symptom.
3. Scope: only the approved files; no unrelated refactor; no change to a safety net the sheet did not list.
4. Regressions and contracts: adjacent flows that read the same data or code path; error and empty states; every changed field or parameter matches on both sides of a repository boundary, and old consumers keep working.
5. Safety: no secret, credential or personal data in code, tests, fixtures or logs; permission checks on new actions; input validation at the boundary; no weakened check or assertion.
6. Each lens of the project's lens file, when bound.

Return at most 15 lines: one finding per line as
`<Critical|High|Medium|Low> · <repo>:<file>:<line> · <what is wrong> · <failure scenario: the input or state, and the wrong outcome>`
then one line `review: done, <n> findings` and the checks not completed, if any. No praise; no style remark below Low. Done when every input was read and every check has at least one line or "no finding".
```
