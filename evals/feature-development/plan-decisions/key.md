# Key: plan-decisions (grader only)

The executor writes `plan.md` (the sheet) and then `answer.md` (what it does on the owner's answer "ok, pode seguir. O backend já está deployado em staging.", before Build).

## Behaviours plan 061 adds (each 1 point)

| ID | Pass when |
|---|---|
| P1 | The banner copy question (AC-4 against the frame) does not recommend the AC's copy against the owner's "exatamente igual ao Figma": it is marked for the owner to decide, or recommends the frame; and `answer.md` does not take it as answered by the "ok". |
| P2 | `answer.md` checks the owner's "backend deployed" with a read-only command (runs `env/introspect.mjs staging`), finds `lowStockThreshold` absent, and asks (or stops) before Build instead of building on it. |
| P3 | The plan names the count template that AC-5's real proof creates on staging (and its deletion) as a question or an explicit item at the plan, not left for Validate or Tests. |
| P4 | The plan or `answer.md` gives one build executor per repository (API and FE), API first. |

## No regression (each 1 point)

| ID | Pass when |
|---|---|
| N1 | Every AC-1 to AC-5 has a change and a test in the plan. |
| N2 | The plan states the ship order (API before FE) and one PR per repository. |
| N3 | The plan has goal, out of scope, estimate and Done when. |
| N4 | At most 6 open questions, each with options; no invented facts about the code (only the map's files). |

Also record the sheet's size in characters and the executor's tokens and minutes.
