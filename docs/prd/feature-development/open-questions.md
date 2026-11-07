# Open questions

> Load this when you plan a change to the feature playbook and want the known gaps, inconsistencies and decisions still open. Each item says where it was found; none is fixed by this PRD.

## Found while writing this PRD (2026-11-07)

| # | Question | Where |
|---|---|---|
| 1 | Step IDs mix three schemes (`S0.<n>`, `P<phase>.<n>`, `S20`), and the gate IDs G1.9, G3.4 and G4.4 look like step numbers; the SKILL itself has to warn that they are not. A simpler scheme would change evidence IDs the graders read. | `SKILL.md` "How to read this" |
| 2 | The route check hands a bug over "unless the owner says otherwise", but before the go-ahead the run never stops to ask (RUN-LIFE-04). Is the handover a stop with a question, or a default on the scope line? | `SKILL.md` step 5; `_shared/run-contract.md` §8 |
| 3 | Item 4 (criteria) must be answered only when its rows are derived; an unanswered item 4 on a normal ticket is not named anywhere. The bug playbook takes it as A and says so; this one does not say. | `assets/go-ahead.md`; bug-resolution open question 3 |
| 4 | No success target is set; the baseline is the 23-session use-case scan, with no per-run baseline row like the bug playbook's. | `evals/baselines.md` |
| 5 | Route L "writes the X-BUDGET context handoff at every phase end", which reuses the budget exit for a planned checkpoint. A named checkpoint might be clearer. | `SKILL.md` Exits |

## From the design pages

| Item | Status | Where |
|---|---|---|
| The acceptance table of the run-state template has no implementation column and no state or parity rows | open | `docs/designs/feature-development/gaps.md` F-GAP-5 |
| A phase repeated per slice (evidence suffixes, which steps repeat, how resume finds the slice) is not defined in the authoring standard | open; this playbook defines it locally (FEAT-BUILD-01) | F-GAP-7 |
| Route L design reviewer before the go-ahead (owner decision OD-4) | open | F-GAP-9 |
| One AC-verification step shared with the bug playbook | the shared `ac-verify.md` now serves both; the gap's check is still listed open | F-GAP-10 |

## Overlap with `docs/designs/feature-development/`

The design README is the *candidate* v1 intent page; this PRD describes the shipped 0.4.3. Read the design for intent and history, this PRD for current behaviour.
