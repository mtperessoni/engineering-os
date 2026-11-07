# P2 Build

> Load this when you change how the feature playbook builds a slice: branches and baseline, tests first, the change itself, related checks, the slice end, or the verify-only route.

## Purpose

Build one slice at a time, test first: every new spec fails at the slice's start commit for the missing behaviour, then the smallest change inside the slice's approved files turns it green. The owner is not asked again until the ship sheet, except between slices.

## In and out

- **In**: the G1.9 answers, `approved-files.txt`, `work/acceptance.md`.
- **Out**: a ticket worktree per repository (per slice under plan B), the baseline, red runs at the start commit, commits, related-check output.

## How it runs

```flow
start: G1.9 answered
check: Verify-only route? | | no
  yes -> note: Skip the build | AC-V at the base head, no branch, no PR
step: Branch and baseline | cut from the approved base; one existing test run first
step: Specs first | each red at the start commit for the missing behaviour
check: Red for the right reason? | | yes
  passes already -> owner: Reopen the go-ahead for that row | when the behaviour exists
step: The smallest change | inside the slice's approved files
check: Outside the list, another repo, or budget? | | no
  yes -> owner: Reopen the go-ahead | with the delta
step: Related checks | no lint auto-fix; failures only from the baseline
step: Slice end | diff against approved files; progress line
  another slice -> owner: G-SLICE | continue or re-scope
end: On to P3
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-BUILD-01 | Plan A repeats the build per slice, then verifies and ships once; plan B runs build to ship per slice, with evidence and ship files suffixed by the slice and G-SLICE after its ship gate. | The PR plan the owner chose decides what one loop covers. | `SKILL.md` P2 |
| FEAT-BUILD-02 | A ticket worktree is cut per repository the plan changes, from the fetched base the owner approved; never on another subject's worktree. | The base the owner corrected on the sheet is the one used. | `SKILL.md` step 11 |
| FEAT-BUILD-03 | The baseline starts now, with its exact command recorded for the final verification. | The go-ahead is the first point where it is known which repositories change (RUN-WS-10). | `SKILL.md` step 11 |
| FEAT-BUILD-04 | One existing test of the area runs first. | An environment that cannot run tests fails here, not halfway through the slice. | `SKILL.md` step 11 |
| FEAT-BUILD-05 | Each e2e row's spec is written at its approved path and run headless against the stack served from this worktree, at the slice's start commit, before any product file of the slice changes; the red reason is read from a name-printing reporter's output [R-TEST-01]. | Only a test that failed for the missing behaviour shows the change made the difference (RUN-VER-03). | `SKILL.md` step 12 |
| FEAT-BUILD-06 | A spec must fail on the assertion for the missing behaviour, not on a selector, a login or the environment; when the missing behaviour is the new element itself, its absence is the reason, and the record names it. | A red for the wrong reason proves nothing; an absent element is the honest red of a new feature. | `SKILL.md` step 12 |
| FEAT-BUILD-07 | A test that passes at the start commit is rewritten when it misses the behaviour; when the behaviour already exists, that fact reopens the go-ahead for that row. | Building what exists wastes the slice; a green-first test proves nothing. | `SKILL.md` step 12 |
| FEAT-BUILD-08 | With no UI runner bound, the row's unit test goes first and the manual check waits for AC-V. | The approved default holds; the method is never dropped silently. | `SKILL.md` step 12 |
| FEAT-BUILD-09 | The change is the smallest one inside the slice's approved files; a file outside the list, a further repository or the stop point reopens the go-ahead with the delta [R-SCOPE-03] [R-DEL-02]. No way to run a test at all is `X-DEP`, never worked around. | Scope changes go back to the owner; untested work is not a slice. | `SKILL.md` step 12 |
| FEAT-BUILD-10 | Commits follow [R-GIT-01], each with a side-effect record; test edits never loosen an assertion [R-TEST-03]. | Commits stay reviewable and recorded. | `SKILL.md` step 12 |
| FEAT-BUILD-11 | Related checks run on the slice's tests and specs, the importers of touched files, lint and type check on the changed files; a lint auto-fix flag is never used; the conventions map's toolchain traps are read before the first run. | An auto-fix rewrites files outside the slice. | `SKILL.md` step 13 |
| FEAT-BUILD-12 | At each slice end the diff is checked against the approved files and the progress line is printed; a defect found on the way is listed with an estimate and ships on its own [R-DEL-03]. | The slice stays what the owner approved. | `SKILL.md` step 14 |
| FEAT-BUILD-13 | The verify-only route skips the build: AC-V runs at the base head in a detached tree, with no baseline, no full suite and no review; a spec it needs is an untracked file copied to the run folder; a gap it finds is a follow-up delivery, never fixed inside this route. | There is no diff to build, review or test against a baseline. | `SKILL.md` P2 (Verify-only) |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G-SLICE | human | the owner says continue, or re-scopes [R-DEL-02] | stop goes to Finish with outcome partial | continue · re-scope · stop |
