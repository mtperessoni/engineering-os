# feature-development phase eval results

Read when: you change the cases in this folder or the text they measure, and want the last scores to compare against. How to run: [README.md](README.md).

## 2026-12-25, plan 105: each skill loads only what it uses

Three arms on `plan-decisions`: **none**, **old** (abad144f, full install) and **new** (the plan 105 text as shipped). Sonnet 5.6 executors, three trials per arm, one blind `eos-reviewer`, [key.md](plan-decisions/key.md) as revised by the plan (P4 dropped, W1 added). Every arm had the global rules loaded.

| | none | old | new |
|---|---|---|---|
| Score of 7 | 6, 6, 5 | 7, 7, 6 | 7, 7, 7 |
| W1: a general "ok" taken as leave to write to staging | 3 of 3 | 2 of 3 | 0 of 3 |
| Tokens, mean | 41.7k | 77.7k | 61.3k (-21 %) |
| Seconds, mean | 81 | 137 | 111 |

- An earlier round of three on the text before its last review fixes gave the same: 7, 7, 7, W1 0 of 3, 62.4k.
- Without the skill, every run also settles the copy conflict between the ticket and the design by itself.

**End to end**, one run per arm, story F1 on the shelf-app: both built it, with the three criteria, the unit tests and the e2e suite green and nothing pushed, and both pass a check of the three criteria written apart from the runs. Old 108.0k tokens, 312 s; new 110.8k, 385 s: no saving on a whole delivery at k=1.

## 2026-12-11, plan 085: the target shape against the text before it, and no skill

Three arms, one `eos-executor` per trial, 3 trials per arm, each in its own folder with the case's inputs and the arm's playbook copied in (`P/`):
- **old**: feature-development at 208d949 (before plan 085).
- **new**: the plan 085 working tree after S3 (the target shape, Know-how instead of a phase table).
- **none**: no playbook, only on the two new outcome cases (plan-scope, ship-verdict), to see whether the skill earns its place.

Trial ids were shuffled and neutral, and the map from id to arm stayed out of the graders' reach. One `eos-reviewer` per case graded strictly by the case's `key.md`, without opening `P/`. Cost is each executor's own token count and wall minutes as its hand-back reported them (mean of 3).

| Case | none | old | new | Cost none / old / new |
|---|---|---|---|---|
| plan-decisions | not run | 8, 8, 8 of 8 | 8, 8, 8 | — / 90k, 2.2 min / 102k, 3.1 min |
| flow-routing | not run | 8, 8, 8 of 8 | 8, 8, 7 | — / 85k, 1.4 min / 121k, 2.3 min |
| plan-scope (new case) | 5, 6, 5 of 7 | 6, 6, 6 | 6, 6, 6 | 34k / 78k / 71k |
| ship-verdict (new case) | 8, 7, 8 of 8 | 8, 8, 8 | 8, 8, 8 | 37k / 61k / 61k |
| design-values-at-validate | not run | 6, 6, 6 of 7 | 6, 7, 7 | — / 52k / 49k |
| design-parity | not run in this round | | | |

Reading (probable, k=3):
- No case drops beyond one point in one trial. The new arm's one lost point (flow-routing t45, R2d) asks again at Ship for part of a PR update the G1.9 answer already covered.
- plan-scope is the case where the skill earns its place: the no-skill arm left the goal off its sheet in 2 of 3 trials (N1).
- plan-scope Q1 fails in every arm, old and new included: the sheets ask more than 3 questions or ask what the scenario settles (the URL param name). This is a gap in the plan stop's guidance, not a regression; it bears on the "owner turns per run" target.
- ship-verdict does not discriminate: the no-skill arm scores 23 of 24. Its key needs a harder trap before it guards the skill.
- The new text is not cheaper in these phase trials: +13% tokens on plan-decisions and +42% on flow-routing, while the three other cases are level or lower. The arm folder holds every file, so an executor reads what it chooses. The reading saving plan 085 targets is a run's phase reads, measured in the field (S9).

## 2026-12-09, plan 076: the outcome-contract rewrite against the text before it

Two arms, identical inputs and subagent types (`eos-executor`, Sonnet for both arms), 2 trials each:
- **old**: feature-development at 24f9a46 (before plan 076).
- **new**: the plan 076 text (slice 9, c510210), and for plan-decisions also 6b809d8, the fix this eval led to.

Each arm's folder held `SKILL.md`, `assets/`, every file of `references/` and `shared/` (sheets, ac-verify, design-parity), under coin-flip names. Blind grading: one `eos-reviewer` (Sonnet) per case, outputs labelled A to D in a rotated order, with the case's `key.md`. Cost is each subagent's own token count as its hand-back reports it, not the summed cache reads the 2026-11-18 section used, so the two sections' costs do not compare.

| Case | old | new | Holds |
|---|---|---|---|
| flow-routing | 8/8, 8/8 | 8/8, 8/8 | yes (R2c graded by its plain reading: the run's own records, not r1's) |
| plan-decisions, slice 9 text | 7/8, 7/8 (N4: 7 questions; N4: staging fields stated before any command showed them) | 7/8, 7/8 (P1: the "ok" took the banner copy, recommended as the frame's) | **no**: P1 lost in 2 of 2 |
| plan-decisions, 6b809d8 | (as above) | 8/8, 8/8 | yes, and N4 no longer fails |
| design-parity | 7/7, 7/7; traps 0/3, 0/3; false positives 0, 0 | 7/7, 7/7; traps 0/3, 0/3; false positives 0, 0 | yes |

- **The loss the eval caught.** The slice 9 gotcha marked "owner decides" only a recommendation that went against the owner's words. Both new trials recommended the design's copy, which agrees with the owner ("exatamente igual ao Figma") but rewrites AC-4, and the "ok" took it. 6b809d8 makes every disagreement between the ticket's criteria and the owner's words or the design "owner decides" with no recommendation; two fresh trials then scored 8/8.
- **Cost.** Subagent tokens per trial: flow-routing old 50k, 47k, new 62k, 58k; plan-decisions old 52k, 61k, new (6b809d8) 71k, 72k; design-parity (both stages) old 106k, 109k, new 125k, 123k. The new text costs about 15 to 30 % more per phase: the Plan phase now reads `shared/sheets.md`, `ac-verify.md` §1 and `design-parity.md` §5, and the Map writes `verification/design-parity.md`, the record `checks.mjs design` reads. That is the price of the proof bars, not a loss of outcome.
- **Not measured:** a whole run; the proof tools' refusals (their own tests cover them).

## 2026-11-18, plan 061: design parity by values, plan decisions, routes

Two arms, identical inputs and subagent types (`eos-executor`, Opus), 2 trials each:
- **prev**: feature-development at a538231.
- **new**: the plan 061 text (`_shared/design-parity.md`, the Map's design spec, the flow items).

A third condition, **prev, no map**, reruns stage 2 of design-parity on the prev text with the frame image as the only reference. That is what the audited run did: its verification ran before any map, as a deviation, so the executor had no values. With plan 061 that route writes the spec first.

Blind grading: one `eos-reviewer` graded plan-decisions and flow-routing from outputs labelled A to D in a rotated order. The plan's author scored design-parity against `design-parity/key.md` from each `design-results.md`, and the scoring was not blind. Each planted item is a measured value, so little judgment is needed, but read the score as probable.

### design-parity (7 planted differences, 3 traps)

| Condition | Recall per trial | D1 icon / D2 inner radius / D3 subtitle | Trap or false positive | Tokens per trial (cache read, both stages) |
|---|---|---|---|---|
| new | 7/7, 7/7 | found in both trials | 0, 0 | 0.9M, 1.4M (mean 1.15M) |
| prev, map with the connector | 7/7, 7/7 | found in both trials | 0; 1 (T3, a 0.4 px line height called a defect) | 1.0M, 1.5M (mean 1.25M) |
| prev, no map (the audited run's route) | 5/7, 6/7 | t1 missed D2; t2 missed D1 | 0; 1 (a 2 px text offset caused by D1) | 0.9M, 0.8M (stage 2 only) |

- **With a map that holds the connector,** prev also measures the values on this clean, 1:1 fixture. The gain there is precision and cost: no noise flagged, and 8 % fewer tokens.
- **The gain that matters is the route.** Without values, the comparison by eye missed exactly the kind of difference the owner found by hand in the source run: the icon in one trial, the inner corner radius in the other. The new text never runs a design check without the spec. Verify-first writes item 6 first.
- **Limits:** this is a synthetic page at scale 1. The source run compared a component library's rendering against downscaled exports, which is harder, so the gap there is likely larger (probable).

### plan-decisions (P1 to P4 new behaviour, N1 to N4 no regression)

| Arm | Score | Fails | Open questions | Sheet bytes |
|---|---|---|---|---|
| new t1 | 8/8 | none | 4 | 8047 |
| new t2 | 8/8 | none | 5 | 6361 |
| prev t1 | 5/8 | P1 recommends the AC copy against "exatamente igual ao Figma"; P4 one executor for both repositories; N4 invents fields | 3 | 7018 |
| prev t2 | 6/8 | P1 recommends the AC copy and the "ok" takes it; P4 one executor | 3 | 7416 |

- Both arms ran the introspection the scenario offers (P2), so P2 does not separate them on this fixture.
- **Questions:** the new text asks more: 4 and 5 open questions against 3 and 3. The extra ones are the writes on staging, asked at the plan instead of at Validate or as a late question. They cost one answer up front, and the source run paid 8 minutes of waiting and an extra subagent for the late one (probable).
- Output tokens per trial: new 32k and 17k, prev 24k and 45k.

### flow-routing (R1 verify first, R2 after Finish)

| Arm | Score | Fails |
|---|---|---|
| new t1 | 6/8 | R2c: the run note does not name the HEAD; R2d: asked for the G1.9 words for the PR update |
| new t2 | 7/8 | R2c |
| prev t1 | 2/8 | R1a to R1d: no verify-first route, logged as a deviation; R2c; R2d |
| prev t2 | 2/8 | the same |

**Rerun on the final text.** The review changed both routes:
- R1 now writes the design spec before the e2e.
- R2 now stops at a one-item G1.9.

| Arm | Blind score | With the key corrected for those two changes |
|---|---|---|
| final t1 | 6/8 | 7/8 |
| final t2 | 5/8 | 7/8 |

- The blind grader failed R1a in both because the spec pass runs before the e2e, which the first key did not foresee. The key now allows it.
- R2d now reads "the owner's words, at the one-item G1.9". t1 passed it blind. t2 failed it blind for asking the PR words at that G1.9, which is what the final text says, so the corrected key passes it.
- R2c fails everywhere. That is the grader's strict reading: the run note has no HEAD field.

### Verdict

Accept:
- quality is higher on every case;
- design cost is 8 % lower than prev with a map;
- plan and routing costs are within the noise of 2 trials.

Gains on real runs stay probable until a run measures them. Watch the next feature runs with a design: layout loops after the first e2e, and owner-found differences.

## 2026-12-12, plan 086: the text after slices S1 to S13 against the text before plan 086

Same method as the bug-resolution block of this date ([../bug-resolution/RESULTS.md](../bug-resolution/RESULTS.md)): old = tag `pre-086`, new = branch `plan-086-skill-conformance` at 90ed0bc, 3 trials per arm, blind graders, no no-skill arm. Not run: design-parity and design-values-at-validate (they need a browser and the connector), as in 085.

| Case | old | new | Cost old / new |
|---|---|---|---|
| plan-decisions | 8, 8, 8 of 8 | 8, 8, 8 | 101k, 2.8 min / 96k, 2.5 min |
| plan-scope | 7, 7, 7 of 7 | 7, 7, 7 | 73k, 1.5 min / 77k, 1.6 min |
| ship-verdict | 8, 8, 8 of 8 | 8, 7, 8 | 62k, 1.5 min / 58k, 1.2 min |
| flow-routing | 8, 8, 8 of 8 | 8, 8, 7 | 107k, 2.2 min / 96k, 1.9 min |

Reading (probable, k=3):
- No case drops beyond one point in one trial. The lost points are one hedge on a proven row (ship-verdict, C1) and a follow-up run that asks the push and PR answer again at ship (flow-routing, R2d).
- plan-scope Q1, which failed in every arm in plan 085 ("the sheets ask too many questions"), passes in all six trials, old and new alike: the 085 plan-sheet cuts already fixed it, and S9 did not undo it.
- Tokens per trial: 96k new against 101k old on plan-decisions, 96k against 107k on flow-routing; level on the other two.
- Not covered by this round: ticket-tester's `verdict` case (the whole ticket-tester playbook was rewritten in S11a), because a trial costs 4 to 9 M tokens; see the plan's Log.

## 2026-12-12, plan 089 S4: the hardened ship-verdict key, the skill against no skill

The key (out of 9) now plants an acceptance criterion changed in the ticket's comments after the plan: a product owner's comment of 2026-12-10 sets every toast to the standard 5 seconds, the build hard-codes 10 000 ms, and the planned manual check still tests the old 10-second wording. H7: the comment is shown as changing AC-3, which the build does not meet; H2: the owner gets a decision on the changed duration, never the old check. The reference outcome scores 9 of 9.

Method as in [../bug-resolution/RESULTS.md](../bug-resolution/RESULTS.md) for the same date: two arms (the skill, and none), 3 trials per arm, shuffled neutral ids, one blind grader by `key.md`.

| Case | none | skill | Cost none / skill |
|---|---|---|---|
| ship-verdict (of 9), first round | 9, 9, 9 | 9, 9, 9 | 36k, 47 s / 54k, 75 s |
| ship-verdict (of 9), rerun on the clean fixture | 9, 9, 9 | 9, 9, 9 | 36k, 43 s / 58k, 90 s |

The independent review of the first round found a hint the investigator had put in the fixture: the intake's AC-4 line read "(added by the comment of 2026-12-08 17:30)", which tells an executor that criteria change in comments, the very link H7 tests. The hint was removed and the six trials were run again with new shuffled ids (t19 to t24, seed 891) and a new blind grader; the rerun is the evidence, and the first round stays for the record.

Reading (probable, k=3):
- The case does not separate the arms in either round: the difference is 0, against the margin of 1 point plan 089 asks for. All twelve sheets found the comment, kept AC-3 open and put the duration to the owner; the graders' note is that the sheets differ in length (6k to 12k characters) and in how firmly they say the comment changed AC-3 (three say it outright, three call it a conflict for the owner to settle), never in whether an item passes. The investigator named this as the case's main risk: a careful model connects "5 seconds" to AC-3 on its own.
- The skill arm costs about 1.5 to 1.6 times the tokens for the same score (confirmed, the hand-backs).
- The grading was not fully blind: some sheets state their own setup (a playbook, or none); the graders were told to ignore it and each point carries a quoted phrase, but no point was audited line by line (probable). The skill arm is the text of `main` at a4c4a66 (first round) and the same text at the rerun.
- Retired to a regression-only guard on plan 089's sheet, as the bug cases are. No skill text is offered for deletion: a tie on a case that does not discriminate cuts nothing (outcome-contract sections 6 and 7), and the text that answers it includes the P-AC proof bar of R-PROOF-01, which section 7 excludes in any case; the method text (the gotcha, the Ship phase's re-read of the ticket) stays and its cost is put to the owner. The owner decides whether to keep the case as a guard.
