# S2 Fix

> Load this when you change where the PR-feedback playbook makes its fixes, how each triage category is fixed or verified, or how commits are made on the PR branch.

## Purpose

Make the approved fixes on the PR's own branch, one at a time, test first for every defect, as new commits the reviewers can follow. The PR's history is never rewritten.

## How it runs

```flow
start: G1.1 answered, a fix approved
step: The PR's own branch | reuse its worktree; never a new branch
check: Worktree at the PR head or the kept local head? | | yes
  no -> owner: Reopen the feedback sheet
step: Approved files and baseline | baseline at the PR head, in the background
step: fix-defect | a failing test at the PR head first, then the smallest fix
step: fix-change | the change; its proof is the related checks
step: fixed-local | verify red at the PR head, green at the local commit; never redo
check: Outside the list, another repo, or budget? | | no
  yes -> owner: Reopen the feedback sheet | with the delta
step: New commit per change | message from a file, thread IDs in the body
end: On to verification
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-FIX-01 | Fixes are made on the PR's own source branch, reusing its worktree when one exists; a new branch is never cut. | The reviewers commented on this branch's commits, and a new branch would mean a second PR. | `SKILL.md` S2.0 |
| FB-FIX-02 | The worktree must be at the PR head, or at the local head the owner kept with item 6; anything else reopens the feedback sheet. | The fixes must build on exactly what was triaged. | `SKILL.md` S2.0 |
| FB-FIX-03 | The approved files are written first, and the baseline starts at the PR head in the background. | The failing test does not need the baseline; the related checks do (RUN-WS-09). | `SKILL.md` S2.0 |
| FB-FIX-04 | A fix-defect gets its failing test first [R-TEST-01], through the `tests` binding (a team skill through its adapter, the sheet's answer counting as its approval); the test fails at the PR head with a message that names the comment's defect; then the smallest fix, with the option the owner chose. | A defect fixed without a red test can come back unnoticed. | `SKILL.md` S2.1 |
| FB-FIX-05 | A fix-change gets no new test; its evidence is the related checks and the diff. | There is no behaviour to fail. | `SKILL.md` S2.1 |
| FB-FIX-06 | A fixed-local thread is verified, never redone: a defect's test is red at the PR head and green at the local commit; a change gets the related checks. A loosened test the owner chose to restore is a fix-change of its own. | The owner's work is respected and still proven. | `SKILL.md` S2.1; `references/triage.md` |
| FB-FIX-07 | A fix that needs a file outside the approved list, another repository, or reaches the stop point reopens the feedback sheet with the delta [R-SCOPE-03] [R-DEL-02]; test edits never loosen an assertion [R-TEST-03]. | Scope changes go back to the owner. | `SKILL.md` S2.1 |
| FB-FIX-08 | Each logical change is a new commit on the PR branch, its message through a file, the thread IDs in the body; never amend and never rewrite history [R-GIT-01]. | Threads point at the existing commits; a rewrite forces a force-push and breaks every "fixed in" link. | `SKILL.md` S2.2 |
| FB-FIX-09 | The commit format comes from the conventions map, else the repository's agent file, else recent history (a default); each commit is checked against the approved files first and recorded as a side effect. | Commits look like the team's and stay in scope. | `SKILL.md` S2.2 |
