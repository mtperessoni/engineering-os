# P1 Range and diff

> Load this when you change how a review pins its SHAs, measures base drift, decides which commits are this PR's own, builds the diff, or decides when to run a check.

## Purpose

Build the diff locally between two recorded SHAs, from this PR's own work only, and prove it complete. Read code at the head without a checkout. Run a check only when its result could change a finding.

## How it runs

```flow
start: Review state read
step: Fetch and pin | merge base and head recorded; no checkout
check: Behind the base, or conflicting? | merge-tree | no
  conflict that reverts base work -> note: A High finding | the verdict is request changes
  only behind -> note: A fact and an update choice | never a finding
step: The range rule | own commits only; stacked or carried-in PRs set apart
step: Local diff | integrity: diff headers equal numstat lines
step: Read at the head | git show and git grep, never a checkout
check: Could a check change a finding? | | no
  yes -> step: One detached tree at the head | related tests, lint, type check
end: On to the intent
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-RANGE-01 | The source branch is fetched into remote-tracking refs and never checked out; the merge base and the head are recorded. For a merged PR whose branch is gone, the head is the source commit the host recorded. | Every later read and quote refers to these two SHAs. | `SKILL.md` step 9 |
| REV-RANGE-02 | A follow-up says whether the head moved since the previous round; a first round on a PR someone already reviewed compares with the head their newest review saw. | That one line settles "were there really many changes?" before any reading. | `SKILL.md` step 9 |
| REV-RANGE-03 | Base drift is measured (commits behind, the host's merge state, a merge-tree run that writes no ref). A conflict where a branch-side resolution would revert base work is a High finding and makes the verdict request changes; plain drift is a fact and an update choice, never a finding. | Reverting someone else's merged work is a real defect; being behind is not. | `SKILL.md` step 9 (Base drift) |
| REV-RANGE-04 | When an earlier head was force-pushed away and the host still serves it, the security lens reads its diff for secrets, checks the base for the same secret, and names both locations by file and line, never the value. | Removing a secret from the PR does not remove it from the repository. | `SKILL.md` step 9 (Earlier pushed heads) |
| REV-RANGE-05 | The range is this PR's own work: a stacked PR starts at its dependency's head; a PR that carries another PR's commits is reviewed on its own commits only, unless the owner asked for a full pass or the carried PR had no review, and then each finding names the PR that introduced it. The sheet says which range and why. | Carried commits have their own review; the author is judged for their own work. | `SKILL.md` step 9 (Range rule) |
| REV-RANGE-06 | The diff and the log are built locally through the passthrough, never taken from the host; the number of diff headers must equal the numstat lines, rerun once on a mismatch, then read file by file. Every count on the sheet comes from a command over an evidence file. | A truncated diff hides files; a count from a skim is a guess. | `SKILL.md` step 10 |
| REV-RANGE-07 | A follow-up reviews the delta since the previous head when that head is an ancestor of the new one; otherwise the full range again, and the sheet says so. | A rewritten history makes a delta meaningless. | `SKILL.md` step 10 |
| REV-RANGE-08 | Code is read at the head with `git show` and callers searched with `git grep` at the head, never through a checkout in the shared tree [R-GIT-01]. | Every quote comes from the reviewed commit, and the owner's checkout stays untouched. | `SKILL.md` step 11 |
| REV-RANGE-09 | A check runs only when a Critical or High candidate depends on runtime behaviour, or the diff changes tests and no passing build was read for this head; then in one detached tree at the head, prepared as the contract's worktree recipe says (ignored files copied, the setup step run) even when the project's recipe links the dependencies. A load failure from a missing ignored file is a setup fault, never a finding. | Running is expensive; it is spent only where it can change a finding. | `SKILL.md` step 11 |
| REV-RANGE-10 | A check runs at the merge base only for what fails at the head, to tell a pre-existing failure from a new one; a check's own warnings go beside its result, and an unbound check is listed as not run. | A second tree and its install cost more than the review itself on a large PR. | `SKILL.md` step 11 |
