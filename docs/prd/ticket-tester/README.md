# ticket-tester

> Load this when you want to know, in one page, what the ticket-tester playbook does, for whom, how its phases run and where it stops for the owner. Describes `playbooks/ticket-tester/` 0.1.0 (draft); the PRD was written on 2026-11-07 before the playbook, which plan 019 built from it.

## Problem

"Are we 100 % green on all ACs?" is the owner's bar, but today it is answered only inside a feature or bug run, by the same agent that wrote the change (RUN-VER-01 to RUN-VER-09). An implementation made outside such a run, by a teammate, in an earlier session or by hand, has no independent check that executes it: acceptance criteria are judged by reading the diff, the e2e suite is not run, the build is assumed, and the layout is eyeballed against the design. The feature scan shows the demand inside other runs (e2e in 12 and AC verification in 5 of 23 feature sessions, `playbooks/feature-development/SKILL.md` `eos-origin`); standalone testing sessions have not been measured yet ([open-questions.md](open-questions.md)).

## What it does

One ticket's implementation, at a fixed commit, tested against that ticket. The playbook builds the code and runs every existing check. It proves each acceptance criterion by executing it: e2e for what the UI shows, calls to the public API for a service. It exercises the ticket's business rules at their boundaries, checks that the project's tests agree with the criteria, and compares the screens with the design frame. It ends with a verdict and a report. It changes nothing tracked and fixes nothing: a failure becomes a finding with its reproduction. It runs on its own and stops only when it lacks an input it cannot default, and at the final sheet.

## Goals

- Every acceptance criterion has a row, a proof method and a result executed at one recorded commit.
- Build, lint, typecheck, the full suite and the e2e specs that reach the touched area run at that commit; each failure is classified as introduced, pre-existing or flaky.
- A criterion is proved independently: an implementer's test counts only when it fails at the base and uses the right method; otherwise the tester writes its own spec.
- The project's existing tests are traced to the criteria: a criterion with no test, and a test that contradicts a criterion, are named.
- Every business rule in the ticket is checked at its boundaries, with invalid input and with a role that lacks the right.
- On a back-end change, each endpoint the ticket touches is called through its public API, on its success and failure paths.
- On a front-end change, each screen is captured at the design's viewports and compared with the frame, and every difference is listed.
- One verdict (`PASS`, `PASS WITH NOTES`, `FAIL`, `BLOCKED`), derived from the record, with every claim labelled [R-EVID-01].

## Non-goals

- Fixing what fails: a failed row becomes a finding the owner may route to bug-resolution.
- Committing anything: the specs the tester writes stay in the run folder; adding them to a repository is its own delivery.
- New requirements: a case the tester derives checks a stated rule and never adds a criterion.
- Reading code for quality (pr-review) or answering review comments (pr-feedback).
- Load, performance or security testing, unless a criterion names it.
- Testing against production; transitioning the ticket, approving, merging or deploying.

## Flow

| Phase | What it produces | Gate | Detail |
|---|---|---|---|
| S0 Start | project, run state, bindings, intake, surface, subject commit, scope line | none | [S0](phases/0-start.md) |
| P1 Test plan | criteria as testable rows with methods, derived cases, test traceability, design and environment plan | G-PLAN (evidence) / G-ASK (human) | [P1](phases/1-test-plan.md) |
| P2 Build and existing checks | build, lint, typecheck and every suite at the subject commit, failures classified | G-BUILD (evidence) | [P2](phases/2-build-and-checks.md) |
| P3 Prove the criteria | each row executed: e2e, API calls, derived cases; findings | G-AC (evidence) | [P3](phases/3-prove-criteria.md) |
| P4 Layout | captures compared with the frame, design rows (front-end only) | none | [P4](phases/4-layout.md) |
| P5 Verdict | the verdict, the report and the final sheet | G-REPORT (human) | [P5](phases/5-verdict.md) |
| Finish | DoD, report, lessons, closed run | G-DOD (evidence) / G-LEARN (evidence) | [Finish](phases/6-finish.md) |

**The owner is asked once on the main path**: the final sheet (G-REPORT). G-ASK fires only when an input the run cannot default is missing (no readable criteria, no design link on a front-end ticket, no identity for a role, an environment that will not start); an `X-SAFETY` stop fires only when a row can be proved only by writing to a shared environment (TT-P3-08). Invoking the playbook is the request for a read-only test run, so there is no go-ahead sheet ([R-SCOPE-01], TT-RT-01).

## Dependencies

Needs a shell, git and a browser runner; uses a tracker, a PR host and a design connector when the project binds them. Bindings: `tracker`, `pr_host`, `pr`, `pr_api`, `pr_base`, `workspace`, `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`, `e2e`, `design`, `ac_verify` ([_shared/bindings-and-workspace.md](../_shared/bindings-and-workspace.md)); the build command and the API route are defaults, not bindings ([open-questions.md](open-questions.md) items 2 and 3). Project maps read: `environment.md` (how the stack starts, its health probe, identities, deployed environments) and `conventions.md` (where tests and specs live, selector conventions). A missing binding or map section is a default on the scope line, never a guess presented as fact.

## Files

| File | Load when you want to know… |
|---|---|
| [routing.md](routing.md) | which asks start this playbook, which go elsewhere, and its entry variants |
| [phases/](phases/0-start.md) | the rules of one phase, with its gate |
| [cases.md](cases.md) | what happens in an unusual situation (no criteria, no design, red build, environment down, a shared environment, …) |
| [artifacts.md](artifacts.md) | what the owner sees at each stop, and what the run leaves behind |
| [metrics.md](metrics.md) | how success is measured, and which eval would check which rule |
| [open-questions.md](open-questions.md) | known gaps and decisions still open before the playbook is built |

The proof methods and the AC matrix are shared with bug-resolution and feature-development: [playbooks/_shared/ac-verify.md](../../../playbooks/_shared/ac-verify.md), summarised in [_shared/review-and-verification.md](../_shared/review-and-verification.md). The agent's text is `playbooks/ticket-tester/SKILL.md`, with its phase detail in `references/` and its sheets in `assets/`.
