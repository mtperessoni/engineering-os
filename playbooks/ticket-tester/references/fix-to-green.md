# Fix to green (P6, steps 25 to 30)

Read when: the owner answers final-sheet item 2 with A or B (step 24), before step 25. It holds the fix sheet's rules, where the fix is made, the regression test, and the re-test that proves the fix broke nothing.

The run stays read-only until G-FIX passes. From then on it changes only the files the fix sheet approves, on a fix branch of the subject, and nothing leaves the machine but the items the owner answers on the final sheet that follows ([R-OUT-01]).

**Rounds.** One round is one pass of steps 25 to 30. A G-GREEN fail, or item 2 answered A or B on a sheet after a fix, starts the next round at step 25 with the delta, on the same fix tree at its HEAD (step 26 is skipped). A round writes its records under its own round number, so an earlier round's sheet, options and evidence are never overwritten ([R-ART-01]). At most two rounds per run, because a third rarely converges where two did not; once the second has run, item 2 is not offered again and what is open goes to Next.

## 1. What can be fixed here

- **Offered by default** (item 2 A): every finding that makes the verdict `FAIL` (an `unmet` criterion, a red build, an `introduced` failure, a High or Critical finding caused by the change, a rejected High `D-n` row).
- **Offered on request** (item 2 B, named by the owner): a Medium or Low finding, a rejected Medium or Low `D-n` row, a `flaky` row, a `pre-existing` failure. A pre-existing failure is outside the ticket ([R-SCOPE-03]): the fix sheet shows it as its own item, recommended C unless it blocks a row.
- **Never here**, each to Next as a bug-resolution run with `evidence/F<n>.md` as its input: a merged subject or one with no PR branch (there is no branch to fix); a fix that needs a contract or data-model change, a store boundary or a repository outside the subject ([R-DEL-05], size L); a cause owned by another team.

## 2. The fix sheet (step 25)

Fill `assets/fix-sheet.md` into `sheets/fix.md`, short enough to answer at a glance. Before writing it, per finding:
- **Cause.** Read the code at the anchor (`git show`, `git grep`) from the finding's record: the row, the failing assertion, the console and network capture. Name the line or rule that produces the actual result. A cause read but not yet exercised is `probable`; the red regression test of step 27 makes it `confirmed`.
- **Options.** One to three by default, so the owner compares real alternatives without a long list, each with what turns the row green and what it can regress; recommend the smallest.
- **Callers before risks.** For every function, component, hook, type, style or endpoint the recommended option changes, list its callers at the anchor (`git grep` of the symbol and its imports) in `work/fix/options.md`, each with the flow it belongs to and the row or test that covers it. A caller no row or test covers is a risk on the sheet, with how the re-test checks it (the QA recheck of `shared/qa.md`, After the hunt, item 4, an e2e spec, or `probable: read only`).
- **Regression test.** The run's own spec that proves the row (`work/specs/`), promoted into the tracked suite at its approved path (`shared/workspace.md` §2b, "after the go-ahead"); for a check failure, the failing test itself; for a rule with no UI, a unit or integration test that forces the same failure. Its path is an approved file.
- **Files**, per repository, and the minutes.

The sheet also names the **regression guard** (§5), its estimate, and `Done when:` (the items of [R-SCOPE-01]). The answer is recorded verbatim; a blanket "go" is A with every recommended option.

`G-FIX · human · pass: item 1 A, or B with its changes applied, reprinted and answered A; one option per finding; every offered item answered · on fail: item 1 C ends P6, the findings go to Next, and Finish runs · record: E-G-FIX, sheets/fix.md, the answer lines`

On pass: write `approved-files.txt` (contract §2c), put the fix sheet's estimate on the G-FIX pass line as `state: {fix_estimate_min: <n>}` (its own key: `estimate_min` stays the run's scope estimate, beside its total elapsed time, contract §6a): `ledger.mjs append` moves `stop_at_min` to the run's clock + 1.5 × that estimate and prints it on the `budget:` line. Never write `stop_at_min` by hand.

## 3. The fix tree (step 26)

- **Branch.** Per repository with an approved file: the existing-PR-branch case of `shared/workspace.md` §2a only when that branch is checked out in no worktree and, when it exists locally, sits at the anchor; else a local branch `<branch>-green` made at the anchor (`worktree add -b <branch>-green <path> <anchor>`), so the owner's checkout and unpushed commits stay untouched (EFF-32). A `<branch>-green` that already exists (an earlier run) is never reused: name this one `<branch>-green-r<N>`. When step 14 reused the session's tree (commit form), the fix uses the existing-PR-branch form of `shared/workspace.md` §2a step 0 in that tree: the branch, or `<branch>-green` with `git -C <tree> switch -c <branch>-green <anchor>`, after the run's specs (in `work/specs/` already) are deleted from it as that form says, and no fix tree is made; the regression test is promoted from `work/specs/`. Else the path: §2a's subject path with `-green` appended, never an existing folder. The first commit's parent is the anchor; `git status --porcelain` prints nothing before the first edit. Record `repos.<key>.fix_branch` and the tree's `made: this run` or `reused: session tree` line.
- **Baseline.** The P2 run at the anchor is the baseline (contract §3, reused): the full suite's failing IDs from `evidence/checks.md`, or `green in CI` with its status keys. Record the exact full-suite command of step 14, flags included: step 30 reruns that same command. When the anchor's full suite was `green in CI`, start the local full suite at the anchor now, in the background, in the P2 detached tree (a detached tree at the anchor, §2a, when the P2 tree is the session's tree, which now holds the fix) with every run spec deleted from it first (copied to `work/specs/` already), with its `baseline running` and `process` lines (`shared/workspace.md` §3 step 5), so a local-only failure is known before it is blamed on the fix: each failure of that run gets a row in `evidence/checks.md`, classified as `references/checks-and-proofs.md` §1 says, against the PR base. Step 28 and G-GREEN wait for that baseline to end, on its output file; its `done` line goes in with the lines of the step that read it.

## 4. Regression test, then the fix (steps 27 and 28)

Per finding, in the sheet's order ([R-TEST-01]):
1. Promote the regression test to its approved path in the fix tree and run it red there before any product edit, failing on the row's assertion. The P3 base and subject runs hold for an unchanged spec at the same anchor; a spec changed in its promotion runs red again into `evidence/fix/F<n>-red.txt`. A red for another reason reopens the fix sheet with the delta.
2. The smallest change inside the approved files; the test green at the fix HEAD.
3. Before each commit, the approved-files check (contract §2c); a file outside it or a safety net ([R-SAFE-01]) reopens the fix sheet with the delta ([R-SCOPE-03]). `stop_at_min` is `X-BUDGET` (`shared/exceptions.md`): in an attended run the progress line says so and the fix goes on; under `--hyper`, another autonomous mode or a scheduled job it reopens the fix sheet with the delta. Test edits follow [R-TEST-03].
4. One commit per finding, in the conventions map's format ([R-GIT-01]), its `side_effect` line appended in the same shell call with the SHA git printed. Record red and green in `evidence/fix/F<n>.md`.

Step 28, after the last finding: the tests that import the touched files, `lint_cmd` and `typecheck_cmd` on the changed files and the build, output to `evidence/fix/` ([R-TEST-02], [R-OPS-02], [R-TOOL-01]). Every failure must be in the baseline, or it is fixed here.

A finding at the fix limit of `shared/exceptions.md` §3 stays open and the others go on.

## 5. The regression guard: re-test at the fix HEAD (step 30)

A fix is green only when the whole ticket is re-proved at the commit that would be pushed, not only the fixed rows. Run, in a new detached tree at the fix HEAD (`made: this run`), or in the session's tree when the fix was made in it (it is at the fix HEAD: `reused: session tree`, no new tree), as a re-test of this run's proof at the anchor (`references/test-plan.md` §7, `<prev>` = the anchor). Its records go under `evidence/fix/round-<n>/`, never over the anchor proof's, and a new finding takes the next number at `evidence/F<n>.md`: `evidence/fix/round-<n>/checks.md` holds the checks at the fix HEAD, `evidence/checks.md` stays the anchor's baseline, and a copy of the matrix goes there before it is rewritten:
- **P2**: build, lint and typecheck through `verify.mjs checks` at the fix HEAD, and in each repository the fix changed the full suite through `verify.mjs suite` with the baseline's exact command; CI has not seen these commits, so `green in CI` does not apply. A repository the fix did not change keeps its result at the anchor, an `evidence` line `reused: anchor proof, no fix commit`. Every failure row of `evidence/fix/round-<n>/checks.md`, of any check, carries a class: in the baseline, the anchor's class copied from `evidence/checks.md`; outside it, classified as `references/checks-and-proofs.md` §1 says, at the anchor, where `introduced` means the fix regressed it. A baseline `flaky` row stays listed even when it passes once.
- **Every row**: the fixed rows re-proved N of N (their regression tests prove a previous finding), and every row whose spec, test or exercised code the fix changed re-proved as step 17 says; every other row, including one the fix reaches only through shared code, carried, run once at the fix HEAD (§7). Flag-off runs again for each gated row a fix touched.
- **Design parity**: the parity specs of the screens whose files the fix changed, rerun at the fix HEAD.
- **The verdict**, recomputed by `checks.mjs verdict` (`references/checks-and-proofs.md` §5); each fixed finding is `fixed`, `still failing` or `not re-tested` (§7), written in `evidence/fix/round-<n>/green.md`.

`G-GREEN · evidence · pass: every finding the fix sheet took is fixed; no new finding; every full-suite failure at the fix HEAD in the baseline; build, lint and typecheck green or each failure in the baseline; every row confirmed at the fix HEAD or not run as a default the final sheet shows; one HEAD for all of it, the one the last review round read with no open Critical or High (checks.mjs review) · on fail: the next round (**Rounds**): step 25 with the delta, a new finding shown and needing its A at G-FIX; after the second round, X-REPEAT and the final sheet with what is still open · record: E-G-GREEN, evidence/fix/round-<n>/green.md, verification/ac-matrix.md`

On pass, or at the round limit: steps 21 to 24 again, the final sheet for the fix HEAD (§6).

## 6. The final sheet after a fix

The same template, filled for the fix HEAD: the verdict after the fix, the subject's anchor and the fix HEAD, the fix commits, the baseline comparison, and each fixed finding with its regression test. Item 2 is offered again only for a finding still open and only while the second round has not run (**Rounds**). Item 1 on the first sheet, when it was posted, is offered again as a follow-up comment with the verdict after the fix; the sheet's outward line counts what has already left. Item 4, **push**: push the fix commits to the PR branch as a fast-forward from the anchor (`git push origin <fix_branch>:<branch>`), after the branch-base check of `shared/outward.md` §4 shows the remote branch still at the anchor; a remote that moved stops the item, said on the sheet, and a re-test of the new head is Next 1. A push that ran is watched as `shared/watch.md` says. **Re-entry:** the push's `side_effect` line in the ledger means it ran; a resumed run reads the remote branch back and never pushes again. The ticket comment is rendered for the verdict after the fix. Nothing is pushed or posted except an item answered A ([R-OUT-01]).
