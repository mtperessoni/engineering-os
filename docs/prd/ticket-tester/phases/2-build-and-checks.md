# P2 Build and existing checks

> Load this when you change how the tester builds the subject, which existing checks it runs, or how it tells an introduced failure from a pre-existing or flaky one.

## Purpose

Answer "is the build green and is every test green?" at the subject commit, before any criterion is proved: the build, lint, typecheck, the project's full suite, and the existing e2e specs that reach the touched area. A failure is classified, so the verdict can say whether the change caused it.

## In and out

- **In**: the detached tree at the subject commit, the check bindings, the base commit (merge base with `pr_base`).
- **Out**: `evidence/checks/` (one output file per check), `evidence/checks.md` (each check: command, result, counts, classification of each failure).

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-P2-01 | In the tree prepared as the team's (RUN-WS-03), the run executes the build, lint, typecheck and the full suite (`full_suite`, else every unit and integration suite), then the existing e2e specs that reach the touched area (TT-P1-04), each with its bound command and its output written to a file [R-OPS-02]. The e2e run starts once the build that serves the stack is green, while lint, typecheck and the suite go on in the background, and that one execution is also P3's run of every existing spec. The whole e2e suite runs only when `full_suite` includes it; otherwise its scope is a default on the scope line. | The owner's bar names the build and every test; the whole browser suite can take hours, so its scope is stated rather than silently narrowed. In the second field run the e2e waited 13 minutes for lint and typecheck it does not depend on. | `SKILL.md` step 14; `references/checks-and-proofs.md` §1 |
| TT-P2-06 | The PR's build statuses are read once per subject commit. When every one is green and reported for that exact commit, the full suite (and the whole e2e suite, when CI runs it) is recorded `green in CI` with the status keys and URL, and the run executes locally only the build, lint, typecheck and the tests the traceability maps (TT-P1-04); otherwise it runs the full suite as TT-P2-01 says. | The mission is the criteria: in the first field run (metrics.md, Baseline) the full front-end suite took about 25 minutes plus 10 to classify 33 failures, none in a file the diff touched, repeating what CI had already judged at that commit. | `SKILL.md` step 14; `references/checks-and-proofs.md` §1 |
| TT-P2-02 | A check with no command in the binding or the repository is recorded `not run: <reason>` and shown on the final sheet; it is never counted as green (RUN-GATE-03). | A missing check reported as green is the false pass the tester exists to prevent. | `SKILL.md` step 14 |
| TT-P2-03 | Each failing test is rerun at the subject commit up to 5 times, stopping at its third failure on the same assertion, the suite runs included (`flaky k/N` when it passes in some). A failing test the diff adds or changes is `introduced`. Every other failing test is run at the base, in one batch, in its own detached tree: failing there too is `pre-existing`, passing there is `introduced`. | The change is judged by what it introduced (RUN-WS-09), and the owner still sees every red test; a test the diff wrote has no meaningful base run. | `SKILL.md` step 15; `references/checks-and-proofs.md` §1 |
| TT-P2-04 | A test that cannot run in this environment (a service, a secret or a device it needs is missing) is `not run` with the reason, never skipped in the suite or edited [R-TEST-03]. | The owner sees what was not checked and why, instead of a suite made green by exclusion. | `SKILL.md` step 14; `references/checks-and-proofs.md` §1 |
| TT-P2-05 | A red build stops only the rows that need a running app; static checks and traceability still run, and the build error becomes a finding. | The owner gets every result the run could still produce, with the cause of the rest. | `SKILL.md` step 15 |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G-BUILD | evidence | the build succeeded and every check ran green or is recorded `not run` with its reason, with no `introduced` failure | the run continues with what can still run; the verdict cannot be better than `FAIL` for a red build or an `introduced` failure, nor better than `PASS WITH NOTES` for a `pre-existing` one |
