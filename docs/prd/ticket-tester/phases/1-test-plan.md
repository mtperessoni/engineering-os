# P1 Test plan

> Load this when you change how the tester turns a ticket into testable rows, derives cases from business rules, traces the project's tests to the criteria, finds the design reference, or decides when to ask the owner.

## Purpose

Turn the ticket into rows a run can execute before anything runs: each criterion with an observable expected result and a proof method, the cases its business rules imply, a map of which existing test proves which criterion, the design reference for a front-end change, and where each method will run. This is the phase where the tester asks the owner, and only when an input cannot be defaulted.

## In and out

- **In**: `intake.md`, the subject commit and surface, the diff against the base, the project's tests, the project maps.
- **Out**: `work/test-plan.md` (rows, methods, derived cases, traceability, design reference, environment plan), the plan message, and the plan sheet (`sheets/plan.md`) when G-PLAN fails.

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-P1-01 | Each criterion becomes a row `AC-n` that keeps the ticket's wording and adds an observable reading (who, where, which input, which expected result) and its proof method (RUN-VER-01, RUN-VER-02). | A row the run cannot observe cannot be confirmed; the method is chosen before any result is seen. | `SKILL.md` step 8; `references/test-plan.md` §1 |
| TT-P1-02 | A vague criterion ("works well", "better UX") is never sharpened silently: the row proposes a reading as a default, marked `probable: reading`; a criterion with no observable reading at all is a G-ASK item. | A ticket passed against a criterion the tester invented is a false pass. | `SKILL.md` step 8; `references/test-plan.md` §1 |
| TT-P1-03 | Each business rule in the ticket gets derived rows `AC-n.k`: its boundaries (at, just inside, just outside), empty and invalid input, a role without the right, and each state the criterion names (RUN-VER-07). A derived row checks a stated rule and never adds a requirement: when the ticket does not state its expected result, the row's expectation is `probable: reading`. | Rules break at their edges more often than on the happy path, and "the rules are 100 % right" is part of the owner's bar; an expectation the tester supplied must not fail the ticket on its own (see the severity table in P3). | `SKILL.md` step 9; `references/test-plan.md` §2 |
| TT-P1-04 | The tests the diff adds or changes, the tests that import touched files, and the e2e and API specs that reach the touched routes, endpoints or selectors or name the ticket key, are each mapped to the row they prove. A row with no test, and a test whose assertion contradicts a criterion, are each recorded as a finding. | The owner asked that the project's tests agree with the ticket, not only that they pass; e2e and API specs import nothing, so they are found by what they reach. | `SKILL.md` step 10; `references/test-plan.md` §3 |
| TT-P1-05 | On a front-end surface the design reference is the frame linked in the ticket. With no link there, G-ASK asks the owner for it, proposing as the default a frame the `design` binding's source offers; an answer of "no design" records P4 as not run with that reason. When the frame is in a design tool, G-PLAN also checks that the connector can read it, else the same item asks for an export. | The owner's instruction: ask and confirm the layout reference instead of guessing one; a binding names where designs live, not which frame this ticket means. | `SKILL.md` step 11; `references/test-plan.md` §4 |
| TT-P1-06 | The environment plan names where each method runs and with which feature-flag states: the local stack at the subject commit by default; a deployed environment only when the environment map names it and the commit it serves equals the subject commit; production never. | A result from a server running another commit proves nothing about this one (RUN-VER-06). | `SKILL.md` step 12; `references/test-plan.md` §5 |
| TT-P1-07 | Identities come from environment-variable names and test data from the project's seeds or fixtures (RUN-SAFE-05); a role the rows need with no variable for it is a G-ASK item. | A missing login is the commonest blocker, and a guessed role hides permission defects. | `SKILL.md` step 12; `references/test-plan.md` §5 |
| TT-P1-08 | A complete plan is printed as a progress message (rows, methods, derived cases, traceability gaps, environment) and the run goes on without waiting. | The owner sees what will be tested and can interrupt, while the run stays autonomous. | `SKILL.md` step 13 |
| TT-P1-09 | The plan sheet carries at most five questions, each with a proposed default, plus "take every default" and "stop"; a run whose ticket has no criteria at all offers "derive criteria from the description, as defaults" or "stop". | One batched ask costs one owner turn; a default per question lets the owner answer in a word. | `SKILL.md` step 13; `assets/plan-sheet.md` |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G-PLAN | evidence | every criterion has an observable reading or a recorded default; the subject commit is resolved; every role the rows need has an identity; a front-end surface has a readable design reference or a recorded "no design" | the plan sheet (G-ASK) | none |
| G-ASK | human | the owner answered every question on the plan sheet | waits; a "stop" goes to Finish with verdict `BLOCKED` and the plan as its report, and the run closes as RUN-DONE-06 says for an owner's stop | answer each question · take every default · stop |

G-ASK may also fire later, from P3, when the environment does not start after one retry (TT-P3-01). This is a deliberate tightening of RUN-LIFE-04 for a run that has no go-ahead ([open-questions.md](../open-questions.md) item 6).
