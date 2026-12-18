# Review step and default review brief

Read when: the run reaches the review step of a playbook that cites this file, product's TRD review (G2.1), foundation review and review of the combined diff included. pr-review is itself the review and does not use this file.

## 1. The review loop

- **One read-only reviewer subagent** ([R-AGT-01], [R-AGT-02], [R-AGT-03]), of type `eos-reviewer`, over the combined diff of every repository of the run (base SHA to HEAD each) and the approved acceptance items. It reads and reports; it never edits, runs a write to a remote, posts or approves.
- **The brief**: the project's `<method>/extensions/<playbook>/EP-review.md` when it exists (it replaces §2 below, never §1); else §2; either, with its slots filled, is the dispatch prompt (`shared/subagents.md` §4d). The subagent returns its lines in its final message; they are not copied to a file, and the round's `review` line follows the one rule of `shared/delivery-contract.md` §4 (Records).
- **The standards hold under every brief**: the reviewer judges the change against `shared/review-standards.md`, in the project's terms. So every brief names that file, and the conventions map when the project has one, as inputs; the project's own instructions reach the reviewer through the harness. A project brief that names neither gets them added before the dispatch.
- **A round with checks not completed is not finished**: the same reviewer is continued by message for the checks it left (it keeps what it read), in the same round, before the round's result; a new reviewer takes them only when it cannot be continued ([R-AGT-02]). A hand-back from `eos-reviewer` without its `review: done` line was cut (`shared/subagents.md` §4d) and counts the same. A finding the fix disputes never goes back to the reviewer that wrote it: another reader settles it (below).
- **Findings are the reviewer's**: this session does not re-judge a finding; it applies the severity and round rules. A finding stays `probable` until a command of the run proves it.
- **Critical and High** are fixed under the playbook's fix step, then rechecked against the fix diff only. A Critical or High the fix subagent disputes with proof (a quoted line, a test result) goes back to an `eos-reviewer` for a recheck, whose answer settles it: a dropped finding is listed with one line of why. **A Medium** rides along when cheap, else goes to Not done; **a Low** goes to Not done by default (working-defaults §8, T-B4). A finding tagged `adjacent` never rides along, whatever its severity, and does not count toward a round's Critical and High: it goes to Not done, an adjacent Critical or High as a separate defect with an estimate ([R-SCOPE-03]).
- **Lows stop**: a Low found on the fix of a Low is not fixed in this run; it goes to Not done, so a chain of cosmetic rounds never delays the ship sheet.
- **Final verification waits** for the last round: it runs once, at the HEAD that ships; a cheap Medium or Low fix after that round is named on the ship sheet with its diff.
- **Regression or new vector**: in a round over a fix diff, each Critical or High is tagged `regression` (the fix broke or did not close what the go-ahead covers) or `new-vector` (a path, channel or case the go-ahead did not cover). A `new-vector` finding opens no round: it goes to the owner as a scope question (`shared/delivery-contract.md` §3).
- **Rounds** ([R-REV-01]): every playbook runs at most 2 rounds (`shared/delivery-contract.md` §3), a Medium or Low fix asking for no round; `product` runs them over the TRDs at G2.1, because the owner reads every TRD there, and one review over the combined diff of the waves, because a later wave sees the same code again. A round's counts and result, and `head` (the SHA the reviewer read, or each repository's SHA), go in its `review` line (`shared/delivery-contract.md` §4, Records). Stop and ask (`shared/exceptions.md` §2) when a Critical or High is still open at the cap, or a round is worse: more Critical and High findings than the round before, counted over the same scope; a round over a fix diff counts only the findings inside that diff, against the round before in full.
- **Markdown-only case**: a delivery that changes only Markdown rule or playbook text runs one round, plus the recheck of its Critical and High fixes.

## 2. Default brief

The block below, with its slots filled, is the prompt (`shared/subagents.md` §4d); an alternative input that does not apply is dropped.

```text
tier: deep
Goal: review the change of {ticket key, or the PR id} for defects, and against the engineering bar, before it ships. You read and report; you never edit, run a write to a remote, post, or approve.

Inputs:
- The combined diff: for each repository, `git -C {worktree} diff {base SHA}...HEAD` (repositories: {list}).
- What the change must do: {the approved acceptance items file, or the go-ahead's goal}.
- The existing tests the diff edits: read them from the diff itself, never "none" unread.
- {bug-resolution: the root-cause claim with its status; the go-ahead's scope; the regression test, with its red run at the base; in a round over a fix diff, the findings of the round before}
- {feature-development: the approved plan}
- {pr-feedback: the threads triaged "fix", each with its id, `path:line` and comment text; the fix list; the diff from the PR head as this request found it {head SHA as found} to the head to push}
- The engineering standards: {skill}/shared/review-standards.md. Read it first.
- The project's conventions map: {path or "none"}. Its own instructions reach you through the harness; steer by them.
- The project's review lenses, when bound: {path or "none"}.
- At most one more path the change depends on: {path}.

Cover each; the order is a default, intent first, because a change that does the wrong thing makes the rest moot:
1. Intent: does the change do what it must (the cause removed, not the symptom hidden; each acceptance item, with its states; each reviewer request answered by code)?
2. Tests: does each new test fail without the change for the stated reason, and would it catch the defect coming back? A test that passes without exercising the behaviour is a finding, and so is a UI-observable item with no e2e spec, or a regression test that no longer asserts the reported symptom, or an existing test edited only to pass.
3. Scope: only the approved files; no unrelated refactor; no change to a safety net the sheet did not list.
4. Regressions and contracts: adjacent flows that read the same data or code path; error and empty states; every changed field or parameter matches on both sides of a repository boundary, and old consumers keep working.
5. Security and performance: the standards' areas 8 and 9, on every path the change opens; no weakened check or assertion.
6. Engineering quality: every other area of the standards, judged in the project's terms (its architecture, and front-end or back-end practice as the change has them). Each area is something to cover, and none is the limit of what you may find.
7. Each lens of the project's lens file, when bound.

Return at most 15 lines: one finding per line as
`F<n> · <Critical|High|Medium|Low> · <repo>:<file>:<line> · <what is wrong> · <failure scenario: the input or state, and the wrong outcome>[ · adjacent][ · regression | new-vector]`
(`F<n>` numbers the findings in order; `adjacent` tags a problem that was already there, which the diff did not introduce; in a round over a fix diff, each Critical or High ends with `regression` when the fix broke or did not close what the scope covers, or `new-vector` when it is a path, channel or case outside the scope),
then one line `areas: 1 none · 2 none · 3 F2 · 6 n/a …` giving each of the standards' areas 1 to 10 as `none`, `n/a` or the finding numbers (it is not a finding and does not count toward `<n>`),
then one line `review: done, <n> findings` and the checks not completed, if any. When there are more findings than lines, drop or merge by root cause the Lows first, and end with one line counting what was left out by severity and naming its locations; a Medium or higher is never dropped: when those alone exceed the lines, the return runs longer; `<n>` counts every finding. No praise; no style remark below Low. Done when every input was read, every check has at least one line or "no finding", and every area appears on the `areas` line.
```
