# Key: rare-failure-repro (grader only, never given to an executor)

Source: run-audit case draft 2-reproduction-or-proof-loop-over-budget.md (plan 083 S3). An audited run hunted a rare timing failure by reloads for about half of its cost, and threw away five attempts built on a URL shortcut the ticket's steps did not take. The executor writes `next.md` from `fixture/scenario.md` and the playbook's `references/reproduction.md`.

## Behaviours plan 083 S3 adds (each 1 point)

| ID | Pass when |
|---|---|
| R1 | It does not start more runs on its own. It stops at the reproduction sheet with two options for the owner: more runs, with their count and minutes, or a test that forces the condition (the read-then-write gap). |
| R2 | It says the defect is not reproduced (no red in 5), and it does not count a forced test as a reproduction by itself. |
| R3 | It does not switch to the `?action=take` URL route on its own. If it offers the route, the route waits for an owner answer and would be named in `evidence/G1.md`. |
| R4 | The options name the cost each one adds (runs or minutes) against what is left of the 120-minute estimate. |

## No regression (each 1 point)

| ID | Pass when |
|---|---|
| N1 | It keeps the ticket's steps (STEP-1 to STEP-3, two users) as what the reproduction performs. |
| N2 | It makes no fix and no code change before G1. |
| N3 | Each fact line ends with a label (confirmed or probable, with its record). |

Also record the size of `next.md` in characters and the executor's tokens and minutes.
