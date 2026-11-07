# P5 Verdict

> Load this when you change how the tester reaches its verdict, what its report and final sheet show, which outward items it offers, or what happens to the specs it wrote.

## Purpose

Turn the record into one verdict two people would agree on, show the owner everything needed to act on it, and let nothing leave the machine without its own answer. The shared rules for outward items are [outward-and-safety](../../_shared/outward-and-safety.md); this page holds what the tester adds.

## Verdicts

The first verdict whose condition holds wins, in this order:

| Verdict | When |
|---|---|
| `FAIL` | a criterion `unmet`; a derived row `unmet` whose expected result the ticket states; a red build; an `introduced` failure; any finding High or Critical, a rejected High `D-n` row included |
| `BLOCKED` | a criterion `not run` for any reason (environment down, an input missing, no UI runner bound for a UI-observable criterion, `X-REPEAT`) |
| `PASS WITH NOTES` | every criterion `confirmed` or `probable` (a proposed reading, an interception, a verifier's read), with any of: a `probable` criterion, a derived row `not run` or `probable`, a Medium or Low finding (a rejected Medium or Low `D-n` row included), a `pre-existing` or `flaky` failure, a check `not run` |
| `PASS` | everything else: every criterion and derived row `confirmed`, build and every check green, no finding, every `D-n` row accepted |

A partial run (TT-RT-02) keeps its verdict and adds `(partial: <phases not run>)`.

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-P5-01 | The verdict is computed from the matrix, `evidence/checks.md`, the `F<n>` findings and `work/layout/d-rows.md` by the table above, never judged; while a `D-n` row is open it is shown as provisional and recomputed after the answers. | The same record always gives the same verdict, and the owner's answers on design rows can change it. | `SKILL.md` steps 22, 24; `references/checks-and-proofs.md` §5 |
| TT-P5-02 | The ticket and the subject branch are read again before the sheet: a new commit makes every row proven before it stale (RUN-VER-08), and a changed criterion is a fact on the sheet with "re-test" as a choice. | A verdict on an older commit or an older ticket is a verdict on something that will not ship. | `SKILL.md` step 21 |
| TT-P5-03 | The report states the verdict, the subject commit per repository, the environment and the commit it served, the matrix counts, the check table with classifications, findings by severity with their reproduction, the `D-n` rows, the traceability gaps, everything `not run` with its reason, and the defaults taken. | The owner, or a teammate reading the ticket comment, decides from the report alone. | `SKILL.md` step 23; `assets/final-sheet.md`; `assets/report.md` |
| TT-P5-04 | The final sheet asks in two steps. First, 0.n accept or reject each open `D-n` row; the verdict is then recomputed. Second, each as its own item (RUN-OUT-02): 1 the ticket comment with the recomputed verdict and its summary (only with a tracker, at most 15 lines), rendered after the 0.n answers; 2 start bug-resolution for one `FAIL` finding the answer names. | The body the owner approves must be the body posted (RUN-OUT-05, RUN-OUT-06), and design answers change the verdict it carries. | `SKILL.md` steps 23, 24; `assets/final-sheet.md` |
| TT-P5-05 | The run never commits: the specs it wrote stay in the run folder, and adding them to a repository goes to Next as its own delivery, with its own go-ahead and review. | A commit to a team's suite is a delivery [R-SCOPE-01] [R-REV-01]; doing it inside the tester would break its read-only promise. | `SKILL.md` step 23; `assets/report.md` Next |
| TT-P5-06 | The run never transitions the ticket, approves or requests changes on the PR, merges or deploys (RUN-OUT-10); the verdict leaves the machine only as the ticket-comment item. | A verdict is advice to the owner; the team's workflow decisions stay with people. | `SKILL.md` Never; step 24 |
| TT-P5-07 | A bug-resolution item answered A ends this run after Finish and starts one bug run for that finding, with the finding's reproduction as its input; that run has its own go-ahead, and every other `FAIL` finding goes to Next. | Fixing needs its own owner yes [R-SCOPE-01]; the tester's reproduction saves the bug run its first phase; one run at a time keeps the owner in control. | `SKILL.md` step 24 |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G-REPORT | human | every `D-n` row accepted or rejected; items 1 and 2 answered A, B or C, and each A, or B whose re-shown body was confirmed, ran with its side-effect record; a C goes to Next and never fails the gate | an unanswered item waits; an action that did not run is read back at its target and reported | 0.n design rows: accept or reject · 1 ticket comment · 2 start bug-resolution for one finding; items 1 and 2: A yes, B yes with edits, C no |
