# P4 Fix

> Load this when you change how the bug playbook cuts the fix branch, starts the baseline, promotes the reproduction to a regression test, makes the change or runs the related checks.

## Purpose

Make the smallest change inside the approved files that turns the reproduction green, with the reproduction promoted to a tracked regression test that was red first. The baseline separates failures the fix caused from failures already on the base.

## In and out

- **In**: the G2 answers, `approved-files.txt`, the reproduction in the run folder, the bindings.
- **Out**: a fix branch per repository, the baseline, the regression test red at the base and green at HEAD (`evidence/E-S17.md`), commits, the related checks' output.

## How it runs

```flow
start: G2 answered
step: Cut the fix branch | from the fetched base, clean
step: Start the baseline | related checks at the base, before the first edit
step: Promote the reproduction | to its approved tracked path
check: Red at the base for the same reason? | | yes
  another reason -> owner: Reopen the go-ahead
step: The smallest change | inside the approved files
check: Outside the file list, or budget reached? | approved-files check | no
  yes -> owner: Reopen the go-ahead | with the delta
step: Related checks | importers, lint, type check, build
end: Green at HEAD | failures only those in the baseline
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P4-01 | A fix branch is cut per repository the go-ahead names, from `origin/<pr_base>` after a fetch, and is clean before the first edit. | A branch from anything else carries unrelated commits into the PR. | `SKILL.md` step 16; `_shared/workspace.md` §2a |
| BUG-P4-02 | The baseline starts now, in the background, at the base SHA, with the exact command recorded (reporter flags included); final verification reruns that same command. | A different command at the end would compare unlike results. | `SKILL.md` step 16 |
| BUG-P4-03 | In the base tree the baseline runs in, each reproduction test and its output are first confirmed in the run folder and then deleted, until a status that includes ignored files shows nothing. That tree is kept until final verification ends. | The `repro` folder is often git-ignored, so plain status hides the file, and its red would enter the baseline. | `SKILL.md` step 16 |
| BUG-P4-04 | The reproduction is promoted into the tracked suite at its approved path (a browser test into the e2e folder, a forced-failure test into the related tests), styled as the team's test skill or conventions say; that skill's own approvals and retries are skipped. | The playbook holds the gates; the team decides the test's form. | `SKILL.md` step 17; `_shared/workspace.md` §2b |
| BUG-P4-05 | The promoted test runs red in the fix tree before the first code edit [R-TEST-01]. The G1 record still holds when the test is unchanged and the base SHA is the same; otherwise it is rerun red at the new base. A red for any other reason reopens the go-ahead. | A regression test that never failed for the reported reason would not catch the defect coming back. | `SKILL.md` step 17; `references/evidence-records.md` §3 |
| BUG-P4-06 | On the static path (no reproduction ran), the test the go-ahead names is run red for the predicted reason; that red is what turns the cause `confirmed`. | The static diagnosis stays an inference until a test shows it. | `SKILL.md` step 17 |
| BUG-P4-07 | The change is the smallest one inside the approved files; the test is green at HEAD. | A minimal change is faster to review and safer to ship. | `SKILL.md` step 17 |
| BUG-P4-08 | Before each commit the approved-files check runs; a file outside the list, an unlisted safety net, a further repository or the stop point reopens the go-ahead with the delta [R-SCOPE-03] [R-DEL-02]. | Scope changes go back to the owner, not into the PR. | `SKILL.md` step 17 |
| BUG-P4-09 | Commits follow the conventions map's format, with the message through a file and a side-effect record per commit [R-GIT-01]; test edits never loosen an assertion [R-TEST-03]. | Commits are reviewable, recorded and never rewrite shared history. | `SKILL.md` step 17 |
| BUG-P4-10 | Related checks run after the change: the tests that import the touched files, lint and type check on the changed files, the build when bound, output to files [R-TEST-02] [R-OPS-02]. Every failure is in the baseline or is fixed here. | A fix that breaks a neighbour is not done. | `SKILL.md` step 18 |
