# Cases and exits

> Load this when you want to know what the ticket-tester does in an unusual situation, or you change one of those behaviours. Each row names the rules that decide it; the standard exits are in [_shared/finish-and-exits.md](../_shared/finish-and-exits.md).

## Intake and plan

| Case | What happens | Rules |
|---|---|---|
| The ticket has no acceptance criteria | plan sheet: derive criteria from the description as defaults, or stop | TT-P1-02, TT-P1-09 |
| Criteria live in comments, subtasks or a linked document | intake collects them in order, each with its source | TT-S0-01 |
| A criterion is vague | a proposed reading marked `probable: reading`; G-ASK only when no reading is observable | TT-P1-02 |
| No PR or branch is linked, or several are | G-ASK names the candidates with their commits | TT-S0-02 |
| The PR is already merged | tested at the merge commit on the fetched base | TT-RT-03 |
| The change spans several repositories | one subject commit per repository; the stack runs them together as the environment map says | TT-S0-02, TT-P1-06 |
| A front-end ticket with no design link | G-ASK asks for the link, proposing a frame from the design source as default; "no design" records P4 `not run` | TT-P1-05, TT-P4-01 |
| The design connector is not authorised | G-ASK asks for an export of the frame; without one, P4 is `not run` | TT-P1-05, TT-P4-02 |
| A role the criteria need has no identity variable | G-ASK item; a credential the owner pastes is used only in the run's process environment | TT-P1-07, RUN-SAFE-05 |
| A service the stack needs is down and only the owner can start it (its start opens a window) | readiness asks before P2, with the exact action: done and re-probe, run without it (its rows `not run`), or stop | TT-P1-12, R-OPS-03 |
| The owner answers a question without picking an option | the run re-probes and asks the same question again, quoting the answer; it never guesses a path | TT-P1-13 |
| The ticket is pasted and no tracker is bound | the binding's default: external claims stay `probable`; the final sheet has no ticket-comment item | RUN-BIND-03, TT-P5-04 |
| "Only test the layout" or "only the API" | the named phase plus P2; the verdict carries `(partial: …)` | TT-RT-02 |
| A feature run of the same ticket is still open | routed to that run's final verification unless the owner asks for an independent pass | [routing.md](routing.md) Neighbours |
| A closed feature run or a grooming state exists for the ticket | their criteria are rows too, each with its `Source`; their out-of-scope items are checked against the diff | TT-S0-08, TT-P1-10, TT-P1-04 |
| The ticket and the approved plan state a criterion differently | the row follows the go-ahead, then the grooming, then the ticket; the final sheet lists the disagreement | TT-P1-10 |
| The diff implements something a source put out of scope | a Medium finding with the paths | TT-P1-04 |
| The owner asks to re-test after a fix | a re-test of the last closed run: full P2, failed and touched rows re-proved, the rest run once; each previous finding shown as fixed, still failing or not re-tested | TT-RT-06, TT-P1-11 |
| A criterion changed since the run being re-tested | the re-test becomes a full run, said on the scope line | TT-P1-11 |
| The last run stopped `partial` or `abandoned` and the owner asks to test again | a new run continues it: at the same commit only what it did not finish runs; the owner's answers are asked again | TT-RT-07 |

## Running

| Case | What happens | Rules |
|---|---|---|
| The build is red | the build error is a finding; static checks and traceability still run; verdict `FAIL` | TT-P2-05 |
| CI is green at the subject commit | the full suite is `green in CI`; only the build, lint, typecheck and the mapped tests run here | TT-P2-06 |
| CI is missing, red, pending or ran another commit | the full suite runs here | TT-P2-06, TT-P2-01 |
| A test fails at the base too | `pre-existing`; reported, not attributed to the change | TT-P2-03 |
| A test passes on rerun | `flaky k/N`; never counted as proof | TT-P2-03, TT-P3-05 |
| The stack does not start or the probe fails | one retry with a named change, then G-ASK: unblock, a deployed environment at the same commit (read-only), or stop | TT-P3-01, RUN-EXIT-05 |
| Only a shared environment can run the rows | used read-only, and only when it serves the subject commit; each row that must write there is an `X-SAFETY` stop with the exact action | TT-P1-06, TT-P3-08 |
| No UI runner is bound | UI-observable criteria are `not run: no UI runner`; the verdict is no better than `BLOCKED` | TT-P3-11, the verdict table in P5 |
| An existing test proves a row but passes at the base, or is a unit test of a UI criterion | cited as supporting evidence; the run writes its own spec for the row | TT-P3-02 |
| A third-party API the flow calls is not reachable | the response is served by interception; the row is confirmed for the app's handling, and the integration itself stays `probable` | TT-P3-12 |
| A feature flag gates the behaviour | the flag state is part of the environment plan, a default when the ticket does not say; each row records the state it ran with, and runs once more with the flag off, where it must match its base run | TT-P1-06, TT-P3-13 |
| With the flag off, a row behaves differently from the base | a High finding: the change leaks past its flag | TT-P3-13 |
| A new spec is green at the base | "behaviour present before the change"; the spec is checked for asserting the expected result | TT-P3-04 |
| A spec fails on a selector or a login | the test's failure: fixed and rerun once, then the row is `not run: X-REPEAT` on the final sheet; the run goes on | TT-P3-09 |
| A derived row fails and the ticket never stated its expected result | a Medium finding, a question for the owner; it does not fail the ticket | TT-P1-03, the severity table in P3 |
| The assertion passes but the console shows an error | a Medium finding on that row | TT-P3-06 |
| An existing test asserts the opposite of a criterion | a finding: the test or the criterion is wrong, the owner decides which | TT-P1-04 |
| The subject branch gets a new commit during the run | rows proven before it are stale; the sheet offers to re-test the touched rows | TT-P5-02, RUN-VER-08 |

## Layout and verdict

| Case | What happens | Rules |
|---|---|---|
| The frame has no mobile viewport | the widths of the project maps, listed as defaults; a silent map is an open question at the plan | TT-P4-03 |
| The frame was changed after the ticket | a fact on the final sheet; the owner's `D-n` answers say whether the differences matter | TT-P4-02, TT-P4-06 |
| A criterion contradicts the design | the row follows the criterion; the contradiction is a Medium finding | TT-P4-06 |
| The owner asks the tester to fix a finding | not in this run: the bug-resolution item starts one new run with its own go-ahead | TT-P5-07 |
| The owner wants the new specs in the repository | not in this run: Next carries them as their own delivery | TT-P5-05 |
| Every row passes but a check could not run | `PASS WITH NOTES`, the check listed as `not run` | TT-P2-02, TT-P5-01 |
