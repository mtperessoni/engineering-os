# Checks and proofs: classifying failures, writing specs, calling the API, findings

Read when: §1 before P2 (step 14); §2 to §4 before P3 (step 16); §5 at the verdict (step 22). The stack-serves-HEAD rule, the health probe, the team verifier and the matrix are `shared/ac-verify.md` §2 to §4; this file adds what a tester needs.

## 1. Existing checks (steps 14 and 15)

- **Order** per repository: build, lint, typecheck, the full suite, the existing e2e specs that reach the touched area (traceability, step 10). The e2e run needs only the build that serves the stack: it starts then (step 16), while lint, typecheck and the suite run in the background. One output file per check in `evidence/checks/<repo>-<check>.txt`; a reporter that prints each failing test's name and assertion (contract §1). When the binding takes a project, lint and typecheck cover the projects the diff touches and every project that imports them, directly or not; they cover the whole repository when the diff touches root configuration, a lockfile or the workspace manifest (the list of `references/test-plan.md` §7, **P2**), or when those projects cannot be worked out. Each row of `evidence/checks.md` names its scope. They run at the base only to classify a failure (below), never up front.
- **CI at the subject commit**: the PR's build statuses, read once. Every status green (`SUCCESSFUL`, `pass`) and reported for the subject commit itself: the full suite is an `evidence` line `green in CI: <status keys>` with the status URL, `confirmed`, and the run executes locally only the tests step 10 maps; the CI's own scope is named on the scope line. No status, one red, pending or stopped, or a status for another commit: run the full suite here. Lint, typecheck and the build always run here: the build serves the stack.
- **No command** in the binding or the repository, or a check that needs a service, secret or device this machine lacks: `not run: <reason>`, an `evidence` line with status `unverified`. Never counted as green, never skipped inside the suite.
- **Classifying a failing test**, in this order:
  1. Rerun it alone at the subject commit up to 5 times, stopping at its third failure on the same assertion (the suite runs it already failed in count); passing in some is `flaky k/N`.
  2. A test the diff adds or changes is `introduced` (it has no meaningful base run).
  3. Any other: run every such test in one batch in its own detached tree at the base (`shared/workspace.md` §2a); failing there too is `pre-existing`, passing there is `introduced`.
- **`evidence/checks.md`**: one row per check (repository, command, result, counts, output file, evidence ID), then one row per failure of any check, a failing test or a lint or typecheck error (name, classification, runs, evidence).
- **A red build** is a High finding with its first error lines; the rows that need a running app are `not run: build red`.

## 2. Proving a UI row (step 17)

- **Can an existing test prove it?** Only when it uses the row's method (e2e for a UI-observable row) and, run in the base tree, fails on the row's assertion. It runs there in the base batch below. Otherwise it is support, named in the matrix's Note, and the run writes its own spec.
- **Explore first**, when the way to the screen is not already known: a short discovery spec reaches it, prints its text snapshot and the requests it makes, and gives the selectors. Headless is how the browser runs, never a reason to skip this. It proves no row and is not kept.
- **Writing a spec**: an untracked file in the subject commit's tree (the session's tree step 14 reused, else the detached one), in the folder and style `conventions.md` gives (else the `e2e` binding's folder, else the runner config's), named `tt-<subject>-<row>.spec.<ext>`. Selectors by the project's convention (roles and labels before CSS); identities from environment variables; one assertion per row's expected result.
- **Base stack**: the base runs need the app at the base, never the subject's stack. The base runs come last, once the subject's runs of steps 17 and 18 and the captures of step 20 are done, so the subject stack usually starts once. Reuse or make the detached tree at `repos.<key>.base` (`shared/workspace.md` §2a, the same tree §1 uses), stop the subject stack by PID first (the two would share ports), start the base stack from it as `environment.md` says with its own `process` line, record the commit it serves and pass the probe; run every base run there in one batch and stop it by PID. Start the subject stack again, with a new `process` line and served-commit record, when a base run changed a spec, which then reruns at the subject commit, or showed that an existing test is only support, whose row then gets the run's own spec: N of N at the subject commit, then once at the base.
- **Red at the base**: copy the spec into the base tree and run it once against the base stack; it must fail on the row's assertion, not on a selector, a login or the environment. Green at the base: record "behaviour present before the change" and check that the spec asserts the expected result; the row can still be confirmed. A base that cannot run: the skipped red run is a deviation on the final sheet.
- **Dev run's proof** (`references/test-plan.md` §0, source `dev`): a spec of that run proves a row only as an existing test does (the row's method, an assertion on the row's expected result); else it is support. When that run recorded it passing N of N (N ≥ 3) headless with no failing run of it at that commit, and that commit is the one this run tests, or the PR head whose merge this run tests when `git diff <PR head> <subject> -- <the PR's changed files>` is empty, the spec is stable: in each runner project **Green at the subject** names, it runs once where that record holds, and that run is its proof, and N of N where it lacks. Its red-at-base record at this run's `repos.<key>.base` is the row's base run, not run again: an `evidence` line `reused: <dev run> <its evidence ID> <result>`, citing a copy of the record under `work/previous/`, as `references/test-plan.md` §7 does.
- **Green at the subject**: an existing spec that proves a row passes once; a spec the run writes, and one that proves a previous finding, passes N of N headless runs, N ≥ 3 (its stability is unknown, and it may be handed to the repository). A spec that fails in any run is classified as §1 says (rerun alone up to 5 times); passing only sometimes is a `flaky` finding, High when the row is a criterion. A run of the spec that already happened at the subject commit (the area's one e2e execution) counts toward N, so the extra runs are N minus those, in one invocation with the runner's repeat option (Playwright `--repeat-each`) filtered to those specs by file or title, never the whole folder and never a rerun of the whole suite; on a front-end surface run them on desktop, and on mobile only when the screen is reachable at the mobile viewport (a menu entry or link the app shows at that width, or a mobile frame in the design; a runner with no mobile project adds one at the design's mobile viewport, else 390 pixels wide); a screen with no mobile surface is `mobile: not run: no mobile surface`, listed under Defaults taken. A reporter that records each test's status, skips included (JSON beside the line output), from the first run.
- **Flag off**: a row whose behaviour a feature flag gates runs once more on the subject stack with that flag off, set as the environment plan says (`references/test-plan.md` §5). Its result must equal the row's base run: failing on the same assertion when the base did, green when the base was. A different result is a High finding (the change leaks past its flag). The matrix's Note records the flag-off result; a flag the local stack cannot set is `flag-off: not run: <reason>` in the Note, a Low finding. API rows behind a flag do the same with their calls (§3).
- **Console and network**: on every run, collect console errors and failed requests (status ≥ 400 not asserted by the row) into `evidence/e2e/<row>-console.txt`; one the row does not expect is a Medium finding, even when the assertion passes.
- **Copy** each spec with its base and subject outputs to `work/specs/` as soon as it is final.

## 3. Proving an API row (step 18)

- **Calls** with the bound identity, each through the public route the environment map gives, never a direct database read. Per endpoint: each criterion's success path; invalid input; a missing resource; a role without the right (the response must carry no data); the derived boundaries.
- **Contract**: when the repository has an OpenAPI or schema file, validate each response's status and shape against it; a mismatch is a finding.
- **Record** in `evidence/api/<row>.md`: method, path pattern, status, body shape (keys, counts), never values (contract §4a).
- **Writes** (create, change, delete) run only on the local stack. A row that can only be proved by a write to a deployed environment: read `shared/exceptions.md`, stop as `X-SAFETY` with the exact call, and run it only on that answer.
- **External services** the stack cannot reach: intercept the call and serve the response the ticket or the service's contract gives. The row is `confirmed` for the app's handling; the integration stays `probable`, with what would confirm it.

## 4. Failures and findings (step 19)

- **The test's failure** (selector, a login form the spec cannot drive, environment, timeout): fix the spec, rerun once with the change named; failing again, the row is `not run: X-REPEAT`. A timeout records its measured duration. A credential the app rejects is `X-BLOCKED`, not this.
- **The row's failure** (the assertion): a finding. It gets an `evidence` line `F<n>` (claim: the row and what failed; `status: confirmed` when a run of this run showed it), which the proof subagent gives in its report, and `evidence/F<n>.md`: row, severity, steps from a fresh session, expected against actual, evidence files, the commit, flags and identity variable used.

| Severity | When |
|---|---|
| Critical | a criterion unmet in a way that loses or exposes data, or blocks the main flow for every user |
| High | a criterion unmet; a QA finding the judge settled at High; a flaky criterion; an introduced test failure; a red build; a row whose flag-off result differs from its base run |
| Medium | a QA finding with no expected result in any source (a question, `shared/qa.md` outcome item 3); an unexpected console or network error; a criterion with no test; a test that contradicts a criterion; a criterion that contradicts the design; a diff change that implements an out-of-scope item (`references/test-plan.md` §0) |
| Low | a cosmetic difference outside the design rows; a check `not run`; a flag-off run not run |

- **Matrix**: `verification/ac-matrix.md` as `shared/ac-verify.md` §4, at the subject commit, statuses `confirmed`, `probable`, `unmet` or `not run: <reason>`; the Note column gives the flag state and the support tests.

## 5. The verdict (step 22)

The first verdict whose condition holds wins; the same record always gives the same verdict.

| Verdict | When |
|---|---|
| `FAIL` | a criterion `unmet`; a red build; an `introduced` failure; a High or Critical finding caused by the change (a QA finding the judge settled `already there` is adjacent and counts under `PASS WITH NOTES`) (a rejected High `D-n` row counts) |
| `BLOCKED` | a criterion `not run`, for any reason (environment down, an input missing, no UI runner, `X-REPEAT`) |
| `PASS WITH NOTES` | every criterion `confirmed` or `probable`, with any of: a `probable` criterion, a QA area reported not tested, a Medium or Low finding (a rejected Medium or Low `D-n` counts), a `pre-existing` or `flaky` failure, a check `not run` |
| `PASS` | everything else: every row confirmed, every check green, no finding, every `D-n` row accepted |
