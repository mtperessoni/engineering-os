# Finish

> Load this when you change how a ticket-tester run ends: its definition of done, what the report and final message carry, and what the run cleans up.

## Purpose

End every run the same way ([finish-and-exits](../../_shared/finish-and-exits.md)): stop what the run started, remove what it made, prove the definition of done, record lessons and close. A `FAIL` verdict is a successful run: the tester's job is a verdict the owner can trust, not a passing one.

## Definition of done

| Item | Met when |
|---|---|
| DoD-1 | every criterion and derived row has a result at the subject commit, or `not run` with its reason |
| DoD-2 | the subject commit and the commit the environment served are recorded, and they are equal for every confirmed row |
| DoD-3 | build, lint, typecheck, the full suite and the touched-area e2e specs have a result or `not run`, and every failure is classified |
| DoD-4 | every finding has steps, expected against actual, evidence and a severity |
| DoD-5 | on a front-end surface, P4 has its `D-n` rows or `not run` with the reason |
| DoD-6 | no tracked file changed, no commit was made, and nothing left the machine except what the final sheet's answers, or an answered `X-SAFETY` action, ran |

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-FIN-01 | Within the shared order (RUN-DONE-01), every spec the run wrote is copied to `work/specs/` with its outputs before the detached tree that holds it is removed. | The specs are the input of the follow-up delivery that adds them to a repository (TT-P5-05); removing the tree first would lose them. | planned: `SKILL.md` Finish |
| TT-FIN-02 | The run closes `done` when every DoD item is met, whatever the verdict; `partial` when an item is unmet or an exit fired (RUN-DONE-06). | Closing a `FAIL` as `partial` would punish the run for finding a defect. | planned: `SKILL.md` Finish |
| TT-FIN-03 | The final message opens with the verdict, then the counts (criteria confirmed of total, findings by severity, design rows), then the one next step from the report's Next. | The owner reads the answer to "is it 100 % working?" first. | planned: `SKILL.md` Finish; `_shared/final-message.md` |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G-DOD | evidence | every DoD item above has its evidence, and the shared run-hygiene items hold (RUN-DONE-02) | the run closes `partial` with the unmet items in the report |
| G-LEARN | evidence | at most three lessons, or "nothing worth keeping" with its reason, are in the project's inbox (RUN-DONE-04) | the run is not closed until they are written |
