# P3 Prove the criteria

> Load this when you change how the tester runs the stack, proves a criterion through the UI or the API, writes a missing spec, exercises derived cases, or turns a failed row into a finding.

## Purpose

Execute every row of the test plan at the subject commit and record the result: e2e for what a user sees, calls to the public API for a service, the derived cases of each business rule. The proof methods, the stack-serves-HEAD rule, the team AC verifier (RUN-VER-09) and the matrix format are shared ([_shared/review-and-verification.md](../../_shared/review-and-verification.md)); this page holds what the tester adds.

## In and out

- **In**: `work/test-plan.md`, the detached tree at the subject commit, `evidence/checks.md`, the identities.
- **Out**: `verification/ac-matrix.md`, `evidence/e2e/`, `evidence/api/`, `work/specs/` (copies of every spec the run wrote), the findings (`F<n>` evidence lines with `evidence/F<n>.md`).

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-P3-01 | Before the first row the stack serves the subject commit and one health probe passes (RUN-VER-06). A probe that still fails after one retry with a named change of approach is a G-ASK item, asked as TT-P1-13 says: unblock (the owner's action named, then a re-probe), use a deployed environment that serves the subject commit (read-only, TT-P3-08), or stop. | The owner asked to be consulted when the run is stuck; without a running app no criterion can be confirmed. | `SKILL.md` step 16 |
| TT-P3-02 | An existing test proves a row only when it uses the row's method (e2e for a UI-observable criterion, RUN-VER-02) and fails at the base on the row's assertion (RUN-VER-03); otherwise it is cited as supporting evidence and the run writes its own spec for the row. | Tests written with the change can share its blind spots; the tester's value is a proof that does not depend on the implementer's own tests. | `SKILL.md` step 17; `references/checks-and-proofs.md` §2 |
| TT-P3-03 | A spec the run writes is an untracked file in the detached tree, written to the project's e2e conventions, copied with its output to the run folder, and never committed during the run (RUN-WS-05, RUN-WS-06). | The run is read-only until the final sheet; the spec outlives the tree and can be added to a repository later, as its own delivery (TT-P5-05). | `SKILL.md` step 17; `references/checks-and-proofs.md` §2 |
| TT-P3-04 | Each spec the run writes is run once at the base, where it must fail on the row's assertion (RUN-VER-03). A spec green at the base records "behaviour present before the change" and is checked for asserting the expected result; when the base cannot run, the skipped red run is a deviation on the final sheet. | A spec that cannot fail cannot show the implementation made the difference. | `SKILL.md` step 17; `references/checks-and-proofs.md` §2 |
| TT-P3-05 | A row is confirmed when its proving spec passes headless at the subject commit, on a front-end surface in desktop and mobile both: once for an existing spec, N of N with N at least 3 (RUN-VER-04) for a spec the run writes or one that proves a previous finding. Extra runs use the runner's repeat option filtered to those specs, never a rerun of the whole suite. A spec that fails is rerun alone up to 5 times (TT-P2-03); a row that passes only sometimes is a `flaky` finding, High when it proves a criterion. Support specs keep their one P2 run, and the reporter records each test's status, skips included, from the first run. | Repeating finds instability, which matters for a spec whose stability nobody knows yet (the run's own) and for a previous finding; an existing spec that passes already shows the behaviour, and its failures are still classified. Repeating the whole area's suite (67 tests × 4 runs, about 35 minutes, in the first field run's second attempt, where 2 specs proved rows) buys no proof. | `SKILL.md` step 17; `references/checks-and-proofs.md` §2 |
| TT-P3-06 | During every e2e run the browser console errors and failed network requests are captured; one the row does not expect is a finding even when the assertion passes. | A green screen can hide a failing call or a script error the user meets on the next click. | `SKILL.md` step 17; `references/checks-and-proofs.md` §2 |
| TT-P3-07 | On a back-end surface each endpoint the diff or the criteria touch is called through its public API with a bound identity: the success path of each criterion, invalid input, a missing resource, a role without the right (no data in the response), and the derived boundary cases. Each response is checked against the repository's contract (an OpenAPI or schema file) when one exists; each call is recorded redacted. | A service's rule is proven where its clients meet it, and the error paths are where contracts drift. | `SKILL.md` step 18; `references/checks-and-proofs.md` §3 |
| TT-P3-08 | Every write (an API call or a UI flow that creates, changes or deletes data) runs against the local stack. A deployed environment is used read-only; a row that can only be proved by writing there runs only on the owner's answer to that exact action (RUN-SAFE-07), asked at G-ASK from the plan's list of every write the specs and calls make, or as `X-SAFETY` when found later. Production is never called. | Test data in a shared environment changes other people's work and leaves the machine; the read-only promise holds until the owner answers each such action. Asked mid-run in the second field run, the question cost 10 minutes of waiting with the reruns it guarded queued behind it. | `SKILL.md` step 18; `references/checks-and-proofs.md` §3 |
| TT-P3-09 | A row that fails on a selector, a login or the environment is the test's failure: fixed and rerun once with a named change; failing again, the row is `not run: X-REPEAT` and shown on the final sheet, without stopping the run. A timeout keeps its measured duration in the record. A row that fails on its assertion is a finding: steps, expected against actual, evidence, the row it breaks and a severity. The run never changes the implementation. | The tester reports and the owner decides; a fix needs its own go-ahead in bug-resolution [R-SCOPE-01]; a recorded duration lets the owner see when a "timeout" is a slow feature. | `SKILL.md` step 19; `references/checks-and-proofs.md` §4 |
| TT-P3-11 | Results go to the AC matrix of `playbooks/_shared/ac-verify.md` §4, one row per criterion and derived case, with status `confirmed`, `probable`, `unmet` or `not run: <reason>`, at the subject commit. | One format across playbooks lets the owner read a tester matrix like a feature or bug one. | `SKILL.md` step 19; `_shared/ac-verify.md` §4 |
| TT-P3-12 | An external service the local stack cannot reach is served by interception with a response the ticket or the service's contract gives; the row is `confirmed` for the app's handling, and the integration itself stays `probable` with what would confirm it. | The app's behaviour can be proved without the partner, but the partner's real answer cannot (RUN-GATE-15). | `SKILL.md` step 18; `references/checks-and-proofs.md` §3 |
| TT-P3-13 | A row whose behaviour a feature flag gates runs once more at the subject commit with the flag off, and its result must equal its base run; a different result is a High finding, and a flag the local stack cannot set is a Low finding with the reason. | A flag exists so the change can ship dark; behaviour that leaks while it is off reaches every user before anyone turns it on. The base run already exists (TT-P3-04), so the comparison costs one run. | `SKILL.md` steps 12, 17; `references/checks-and-proofs.md` §2 |

## Severity

| Severity | A finding is this severity when… |
|---|---|
| Critical | a criterion is unmet in a way that loses or exposes data, or blocks the main flow for every user |
| High | a criterion is unmet, or a derived row whose expected result the ticket states; a flaky criterion; an introduced test failure; a red build; a row whose flag-off result differs from its base run |
| Medium | a derived row the ticket gives no expected result for fails (a question for the owner); an unexpected console or network error; a criterion with no test in the project; a test that contradicts a criterion; a diff change that implements an out-of-scope item |
| Low | a cosmetic difference outside the design rows, a missing check recorded `not run`, a flag-off run not run |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G-AC | evidence | every `AC-n` and `AC-n.k` row is `confirmed` at the subject commit, or `not run` only as a default the final sheet shows | the failed rows become `F<n>` findings and go to the verdict; no fix loop runs here |
