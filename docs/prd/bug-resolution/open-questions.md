# Open questions

> Load this when you plan a change to the bug playbook and want the known gaps, inconsistencies and decisions still open. Each item says where it was found; none is fixed by this PRD.

## Found while writing this PRD (2026-11-07)

| # | Question | Where |
|---|---|---|
| 1 | The gate IDs skip G3 (G1, G2, G4, G5), a leftover of an earlier phase numbering. Renumbering would change evidence IDs the eval graders read. Keep or renumber? | `SKILL.md` phase table |
| 2 | No success target is set: the baseline (6 owner turns, 72 wall minutes) exists, but not what the playbook should reach. | `evals/baselines.md`; the 0.8a run row is still pending |
| 3 | The go-ahead takes an unanswered item 4 (criteria) as A, while G2's pass predicate names only items 1 to 3. Is a silent A on the proof methods intended? | `assets/go-ahead.md`; `SKILL.md` step 15 |
| 4 | The baseline column "Left pings" and "Environment re-asks" are 0 in the 10-session median, while the design trace counts about 15 "what is left?" prompts and 28 environment re-asks in older sessions. Which measure does the playbook optimise? | `evals/baselines.md`; `docs/designs/bug-resolution/trace.md` |
| 5 | The static path confirms the cause only when the step-17 test fails as predicted, but no eval covers it. | `SKILL.md` steps 11, 17; [metrics.md](metrics.md) |

## From the design pages

| Item | Status | Where |
|---|---|---|
| A fix in a related repository needs that repository's own conventions (`overlay:<project-id>/<file>` form) | open | `docs/designs/bug-resolution/gaps.md` B-GAP-7 |
| Where screenshot and video evidence lives, and how an image is redacted | open; the playbook keeps media in the git-ignored repro folder (BUG-P1-15) | B-GAP-9 |
| An extension point naming a project skill escapes `eos-requires` and lint | open | B-GAP-10 |
| Route L design reviewer before the go-ahead (owner decisions OD-4, OD-10) | open; the playbook has no route L (BUG-P3-06) | B-GAP-14 |

## Overlap with `docs/designs/bug-resolution/`

The design README describes v0 and a *candidate* v1 with other step IDs (S1.1, G2.8, G5.4); this PRD describes the shipped version ([INDEX.md](../INDEX.md)). Until the design pages are consolidated, read the design for intent and history, and this PRD for current behaviour.
