# Cuts of slices S4a and S4b: bug-resolution to the target shape

Classes as plan principle 4: restates, history, dead, default (an eval must hold without it), and behaviour moved (it became a gotcha, a stop, a phase line or know-how, so it is kept). No default was cut: S4 has no eval run yet, so every cut is restates, history or dead, and all behaviour moved.

## Text

| Where it was | What | Class | Where it is now |
|---|---|---|---|
| `SKILL.md` Phases table | the "Read on entry" column | behaviour moved | Know-how lines with conditions (`phase.mjs bug-resolution know-how`) |
| `SKILL.md` numbered steps 0 to 23 | one-line step index | dead | phase headings with what each produces; the cockpit reads headings and gates (D11) |
| `SKILL.md` On demand | reproduction, diagnosis, evidence records, example, messages, exceptions | behaviour moved | Know-how |
| `SKILL.md` Done when 3 to 5 | P-AC, P-DESIGN, P-REGRESSION as three items | behaviour moved | Done when 3, the proof bars, each with its tool; items 4 Outward and 5 Closed from the sketch |
| `SKILL.md` Hard limits | [R-GIT-01] and [R-OPS-01] held by `guard.mjs` | restates | the always-loaded rules; the hook still holds them |
| `SKILL.md` Hard limits | (new from the sketch) the reproducer's brief carries the symptom only | behaviour moved | Hard limits: `checks.mjs brief` reports a warning on the dispatch line (D13, not a refusal); the review and the fidelity judge check it. Reversed 2026-12-11 (`measure/static-eval.md`, defect 1): `ledger.mjs` refuses the dispatch line again |
| `SKILL.md` Stops | G-PRE, G-REPRO and G-HANDOFF as standing stops | behaviour moved (D4) | G-PRE asks only on a missing input; no reproduction is the go-ahead's no-reproduction form (gate ID G-REPRO kept, `ledger.mjs` G2 rule reads it); handoff is the go-ahead's handoff form (G-HANDOFF kept); all under Ask at once |
| `SKILL.md` frontmatter | `eos-origin` narrative | history | one line of plan numbers |
| `references/phases/p0-start.md` | bindings table per step | restates | `eos-bindings` and contract §2 |
| same | step 0 "contract parts as phase.mjs prints them" | dead | Know-how |
| same | project, run state, defaults, intake with Items table, attachments, merged subject, footing snapshot, scope line, hyper | behaviour moved | `references/intake.md` §1 to §3 |
| `references/phases/p1-reproduce.md` step 8 | environment, pre-flight, identity order, question, test data, readiness probe, later inputs, G-PRE gate line | behaviour moved | `references/intake.md` §4 |
| same, reproducer section and steps 7, 9, 10, 11 | dispatch, brief check, return handling, ceiling rule (plan 072), context map, test, judge, G1 and G-REPRO gate lines, no-reproduction options | behaviour moved | `references/reproduction.md` §0 |
| `references/phases/p2-diagnose.md` | investigator dispatch, candidates (at least two), design reference, handoff branch, G-HANDOFF gate line | behaviour moved | `references/diagnosis.md` §0 and §5 |
| `references/phases/p3-go-ahead.md` | callers before risks | behaviour moved | `references/diagnosis.md` §0a |
| same | map of fixes, hyper stops, answers, G2 gate line | behaviour moved | `references/go-ahead-to-finish.md` §1 |
| `references/phases/p4-fix.md`, `p5-review.md`, `p6-verify.md`, `p7-ship.md`, `finish.md` | fix subagent, fix branch, regression promotion, related checks; review rounds, warm stack, recheck; verify.mjs, QA layer, suite, AC matrix, design record, G4; ship sheet, outward, G5; finish parts | behaviour moved | `references/go-ahead-to-finish.md` §2 to §6 |
| every reference and asset | "step N", "steps N to M", `references/phases/*` pointers | dead | the outcome or section named instead; evidence IDs (`E-S5`, `E-S17`, `E-S20`, …) keep their ledger names, which tools read |
| `references/reproduction.md` §2, §2 shortcut | "an audited run threw away five attempts" | history | tag (plan 083) |
| `references/reproduction.md` §6 | "decision 7" | history | tag (plan 076) |
| `assets/*-brief.md` headers | "(steps N to M)" | dead | none; the briefs point at the reference sections |

Added: gotchas for the reporter's steps (plan 083), the intermittent rerun (plan 076), the fidelity judge (plan 056), a review fix moving HEAD (EFF-09); `ticket-tester` named in the description's "Not for"; the Example's shortcut case.

Not taken from the sketch: its gotcha "a rare or timing condition is forced after the first attempt that is not red". Plan 083's final text says S3 "no longer forces a race past G1, and offers the forced variant on the sheet", so the gotcha says what plan 083 shipped (stop at the no-reproduction sheet, more runs or a forcing test, the owner picks).

## Test assertions removed or rewritten

| Test | Removed assertion | Class | Replaced by |
|---|---|---|---|
| `bug-resolution-skill.test.mjs` | `p6-verify.md` "integration stays `probable`", "never intercepted" | structure moved | the same two guards on `go-ahead-to-finish.md` §4 (review F4) |
| same | `p6-verify.md` "The full suite runs every time", `verify.mjs suite`, the §3 item 6 cite, "stands only while HEAD does not move", no "small fix" | wording | `verify.mjs suite` and `suite record` named in `go-ahead-to-finish.md`; the shared suite rules kept |
| same | `p6-verify.md` `suite --cmd` / `suite record` sentences, "related tests of step 18" | wording | the tool names check |
| same | `p6-verify.md` "returns to step 19 for that diff only", "test-only commit that went unreviewed"; `p7-ship.md` "tests only and leaves the regression test as it was" | wording | `ship.md` "test-only commits … unreviewed" kept; text kept in §4 and §5 |
| same | `p1-reproduce.md` "missing or rejected credential … new G-PRE item", "never another tenant, role or record", G1 gate line with `checks.mjs g1`, static diagnosis option B, `checks.mjs brief` cite, the judge's `eos-reviewer` and "never passes on its own" | wording | gate-line check for every gate; the must-survive guard (credential, ceiling, forced condition, judge, fresh investigator, Items and Coverage tables) |
| same | `p0-start.md` Items table and "unknown PRE … never a default" | structure moved | Items table checked in `references/intake.md` |
| same | `p1-reproduce.md` has no "A failure on a selector, a login, a timeout" | dead | file gone |
| same | `p7-ship.md`, `p2-diagnose.md` ticket comment "offered as `shared/outward.md` §2 says" | wording | the `ship.md` and `ticket-comment.md` asserts kept |
| same | `eos-version: "0.13.0"` | wording | `0.14.0` in the frontmatter check |
| same | headings `Done when, Hard limits, Gotchas, Stops, Phases`; Hard limits per rule ID; `**Go-ahead (G2):**` "the depth proposed with its reason"; `**P-REGRESSION**` "the ledger refuses a G4 pass" | structure moved | the target shape's order, each limit's mechanism, the two stops, D4's variants, the gate check through `checks.mjs g4` and `proof` |
| same | (added) | | frontmatter keys a tool reads; cockpit lanes and gates via `phasesOf`; every Know-how read exists; links resolve; the briefs' tier lines and `investigate-brief.md` read by name |
| `phase.test.mjs` | `WANT` per phase P0 to Finish (the "Read on entry" column) | structure moved | `know-how` lists the 14 declared reads in order, prints no contents |
| same | P3 section, P4 first section, P0 contract parts, P4/P6 branch-only, P2 whole file on bug-resolution | structure moved | one table-form fixture skill covers sections, first sections, branch-only and subagent reads; a listed bug-resolution path prints as on disk |
| same | the unknown phase names P0 to Finish; the installed layout compares each phase | structure moved | names `know-how` and the 14 paths; compares `know-how` and two paths |
| `hyper-mode.test.mjs`, `owner-o11-075.test.mjs`, `owner-o6-075.test.mjs`, `qa-layer.test.mjs`, `run-lessons.test.mjs`, `design-vs-criteria-077.test.mjs` | read `p3-go-ahead.md`, `p1-reproduce.md`, `p6-verify.md`, `p5-review.md` | structure moved | the same assertions read `go-ahead-to-finish.md` or `intake.md` |
| `evals/retrieval/c07-bug-final-verification` | expects `references/phases/p6-verify.md` | structure moved | expects `references/go-ahead-to-finish.md` |
