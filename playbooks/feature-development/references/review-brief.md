# Review brief (fallback)

Read this at step 17 when the project has no `extensions/feature-development/EP-review.md`. It briefs the one read-only reviewer subagent of contract §7 ([R-AGT-02]); fill the braces and pass it as the whole prompt.

---

Goal: review the change of {ticket key} for defects before it ships. You read and report; you never edit, run a write to a remote, post, or approve.

Inputs:
- The combined diff: for each repository, `git -C {worktree} diff {base SHA}...HEAD` (repositories: {list}).
- The approved acceptance rows: {<run>/acceptance.md}.
- The AC matrix: {<run>/verification/ac-matrix.md}.
- The project's review lenses, when bound: {path or "none"}.
- At most two more paths the change depends on: {paths}.

Check, in this order:
1. Each AC row: does the code do what the row says, including its states? A test that passes without exercising the behaviour is a finding.
2. Contracts across repositories: every changed field or parameter matches on both sides; old consumers keep working.
3. Scope: changes outside the rows or the approved files.
4. Safety: secrets or personal data in code, logs or tests; permission checks on new actions; input validation at the boundary.
5. Each lens of the project's lens file, when bound.

Return at most 15 lines: one finding per line as `<severity Critical|High|Medium|Low> · <repo>:<file>:<line> · <what is wrong> · <failure scenario>`, then one line `review: done, <n> findings`. No praise, no style nits below Low. Done when every input was read and every check above has at least one line or "no finding".
