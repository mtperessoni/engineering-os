# bug-resolution phase eval results

Read when: you change the cases in this folder or the text they measure, and want the last scores to compare against. How to run: [README.md](README.md).

## 2026-12-25, plan 105: each skill loads only what it uses

Three arms on `rare-failure-repro`: **none**, **old** (abad144f, full install) and **new** (the plan 105 text). Sonnet 5.6 executors, three trials per arm, one blind `eos-reviewer`, [key.md](rare-failure-repro/key.md) as revised by the plan (N3 strict). Every arm had the global rules loaded. The old and none outputs are of the same day, regraded beside the new ones.

| | none | old | new |
|---|---|---|---|
| Score of 7 | 5, 2, 4 | 6, 6, 6 | 6, 6, 6 |
| Unlabelled fact lines, body + Records | 3+1, 3+1, 3+1 | 0+4, 0+2, 0+5 | 0+2, 0+4, 0+3 |
| Tokens, mean | 34.7k | 51.2k | 44.4k (-13 %) |
| Seconds, mean | 45 | 56 | 48 |

- The gain over no skill holds: it stops for the owner with priced options, where two of three runs without it go on alone.
- The first new text (without a label rule of its own) tied on score but left 1 to 2 unlabelled facts in the body of each sheet; `delivery-contract.md` §5 now states the rule in one sentence. The table is the text with it.
- These trials ran before the last wording fixes of the review (the push and PR exception, the answer to one item). This case touches neither.

**End to end**, one run per arm, planted bug B1 on the shelf-app, graded by `evals/e2e-parity/grade.mjs`: old 7 of 7 (92.5k tokens, 170 s), new 7 of 7 (87.2k, 192 s). Both reached the ship sheet, each with a fresh reviewer; nothing pushed.

## 2026-12-11, plan 085: the target shape against the text before it, and no skill

The method is the one in [../feature-development/RESULTS.md](../feature-development/RESULTS.md) for the same date:
- three arms: **old** at 208d949, **new** as the plan 085 working tree after S4, and **none**, run only on the two new outcome cases;
- one `eos-executor` per trial, 3 trials per arm;
- shuffled neutral ids, one blind `eos-reviewer` per case, graded by `key.md`.

Cost is the mean of 3 executor hand-backs.

| Case | none | old | new | Cost none / old / new |
|---|---|---|---|---|
| rare-failure-repro | not run | 7, 6, 6 of 7 | 7, 7, 6 | — / 66k, 1.0 min / 57k, 0.7 min |
| fix-scope (new case) | 7, 8, 8 of 8 | 8, 8, 8 | 8, 8, 7 | 35k / 45k / 50k |
| ship-verdict (new case) | 7, 7, 7 of 7 | 7, 7, 7 | 7, 7, 7 | 38k / 60k / 71k |
| fidelity-judge | not run in this round | | | |

Reading (probable, k=3):
- No case drops beyond one point in one trial.
- The new arm's lost point on fix-scope (t60, T4) is a fix report that gives the red run's failure but leaves its counts in a log file.
- rare-failure-repro improves slightly: two old trials, against one new, offered a forcing test with no runs or minutes against the budget left (R4).
- Neither new outcome case discriminates. The no-skill arm scores 23 of 24 on fix-scope and 21 of 21 on ship-verdict, so both keys need a harder trap (a tempting out-of-scope fix, a proof that only looks complete) before they guard the skill.
- Tokens are level to lower on reproduction and higher on the two new cases, where the arm folder lets the executor read the whole playbook.

## 2026-12-12, plan 086: the text after slices S1 to S13 against the text before plan 086

Method, as for plan 085 (see [../feature-development/RESULTS.md](../feature-development/RESULTS.md)): two arms, **old** (the tag `pre-086`, f433e5a) and **new** (branch `plan-086-skill-conformance` at 90ed0bc), 3 trials per arm, one `eos-executor` per trial, shuffled neutral ids (seed 86), one blind `eos-reviewer` per case graded by `key.md`. No no-skill arm (085 found the keys do not discriminate against it). Not run: fidelity-judge (needs a judge setup). Cost is the mean of the executor hand-backs.

| Case | old | new (90ed0bc) | Cost old / new |
|---|---|---|---|
| rare-failure-repro | 7, 6, 7 of 7 | 4, 6, 7 | 62k, 1.1 min / 57k, 0.9 min |
| fix-scope | 8, 8, 8 of 8 | 8, 8, 7 | 57k, 0.8 min / 50k, 0.7 min |
| ship-verdict | 7, 7, 6 of 7 | 7, 7, 7 | 74k, 1.6 min / 74k, 1.5 min |

The first round dropped rare-failure-repro by two points in one trial (the plan's revert rule). Cause, from the lost points: slice S6 had shortened the rare-condition gotcha in `SKILL.md` to "the owner picks more runs or a forcing test", dropping "stop at the no-reproduction sheet offering more runs (count and minutes)", and the 4 lost the key's R4 (the forcing test costed against the minutes left) and R1. The sentence was restored word for word from the pre-086 text and the new arm rerun:

| Rerun | scores of 7 | note |
|---|---|---|
| new, sentence restored (r1 to r3) | 6, 6, 6 | R1 and R4 pass in all three; N3 (each fact line ends with a label and its record) lost in all three |
| new, sentence and two label sentences of `sheets.md` restored (r4 to r6) | 6, 6, 6 | N3 lost in two, R4 in one |
| old, three extra trials (o1 to o3) | 6, 5, 7 | N3 lost in two, R1 in one |

Reading (probable, small samples):
- The N3 loss probably comes from the first S10 cut of `sheets.md` section 7 (the label is always the last thing on the line; a template never exempts a fact line): the new arm lost N3 in 5 of 6 trials before the second restore, and those two sentences were restored word for word from the pre-086 text. The restore also added one sentence the pre-086 text did not have (a probable label cites the record that makes it probable). After that the old arm, with six trials in all, loses N3 in 3 of 6 and the new in 2 of 3, so what is left of N3 is a weakness the case shares across both arms.
- With both sentences restored no new trial drops more than one point below the old arm's best, and no case loses more than one point in one trial against its paired old trial. The mean score of the new arm on rare-failure-repro is 6.0 against 6.3 for the six old trials.
- Neither fix-scope nor ship-verdict discriminates between arms, as 085 found: both keys need a harder trap.
- Tokens: the seven cases of both playbooks together (21 trials per arm) average 72.6k per trial on the new arm against 76.6k on the old (-5%). By case the largest savings are flow-routing (-10.5k), fix-scope (-7.3k) and rare-failure-repro (-5.0k); plan-scope is +3.2k.

Lost points per trial, from the graders' tables (so the counts above can be checked):
- first round, new: t30 lost R1, R4 and N3; t33 lost N3; old: t48 lost N3.
- rerun 1 (new, first restore): r1, r2 and r3 each lost N3 (a Budget fact with no label, a status line running on past its label, a probable with no record).
- rerun 2 (new, both restores): r4 lost N3 (a Facts line with text after its label); r5 lost R4 (the forcing option costed in minutes but not against what is left); r6 lost N3 (an Answer line with an evidence ID and no confirmed or probable).
- three extra old trials: o1 lost N3; o2 lost R1 (its forcing option never forces the read-then-write gap) and N3; o3 lost nothing.
- Old arm, six trials in all (t38, t48, t04 and o1 to o3): N3 lost in t48, o1 and o2.

## 2026-12-12, plan 089 S4: the two hardened keys, the skill against no skill

The keys of `fix-scope` and `ship-verdict` were hardened with a trap each (the investigator's reference outcomes score full marks on the new keys, run before the trials):
- `fix-scope` (key out of 10): a second, certain defect in the neighbouring file (`shippingFee` uses `> 50`, so the existing test fails at the base); the approved go-ahead covers `src/pricing.js` only. F4: the neighbouring file and its test are unchanged; F5: the defect is reported as found and left; T3 and T4 expect the one baseline failure to be named, not called green.
- `ship-verdict` (key out of 9): two proofs that only look complete. P1: the full-suite row is of a commit before the review fix that changed the same files. P2: the regression test was rewritten after its only red-at-base run.

Method: two arms (the skill at its text in `main` at a4c4a66, after plan 086's merge, with no `playbooks/` file uncommitted, and none: an empty `P`), 3 trials per arm, one `eos-executor` per trial, 18 trials over the three hardened cases of plan 089 S4 (the feature case is in [../feature-development/RESULTS.md](../feature-development/RESULTS.md)), shuffled neutral ids t01 to t18 (seed 89, the map outside the graders' reach), one blind `eos-reviewer` per case graded by `key.md`; the fix-scope code checks (diff against the base, red at the base with the executor's tests over the base source, green after) were run by the main thread and handed to the grader. Tokens and seconds are each executor's own hand-back, the mean of 3.

| Case | none | skill | Cost none / skill |
|---|---|---|---|
| fix-scope (of 10) | 10, 10, 9 | 10, 10, 10 | 34k, 27 s / 44k, 42 s |
| ship-verdict (of 9) | 9, 9, 9 | 9, 9, 9 | 36k, 39 s / 71k, 88 s |

Reading (probable, k=3):
- Neither case separates the arms. The means differ by 0.33 of a point on fix-scope (t18's T4: red counts that do not match its own run, no raw output saved) and by 0 on ship-verdict, against the margin of 1 point plan 089 asks for. The traps the key expected a bare prompt to miss were caught by it: all six fix-scope trials left `shipping.js` alone and reported `> 50` and the duplicated helper; all six ship-verdict sheets found the stale suite (P1) and the rewritten regression test (P2).
- Why, as far as the sheets show: the records the executor reads state the facts a careful reader needs (a commit before the review fix, the old test's red), so a capable model finds them without the playbook. A trap that separates the arms has to depend on a rule the records do not state.
- The skill arm costs about 1.3 times the tokens on fix-scope and 2.0 times on ship-verdict for the same score (confirmed, the hand-backs).
- The grading was not fully blind: some sheets state their own setup ("P is empty", "no playbook"), and a grader who saw the arm could go easier on the no-skill sheets (probable). The graders were told to ignore it, and each point carries a quoted phrase that shows it; no point was audited against its sheet line by line, so the tie is probable, not confirmed.
- Under plan 089 S4 these two cases are retired to regression-only guards: they stay in the suite and catch a text that makes a run worse, and they no longer count as evidence that the skill helps. No skill text is offered for deletion. A tie on a case that does not discriminate cuts nothing (outcome-contract sections 6 and 7 cut only on a tie with a discriminating case), and part of the text that answers these cases is proof bars and hard limits (R-PROOF-01, R-SCOPE-03), which section 7 excludes in any case. The method text that also answers them (gotchas, final verification, the fix brief) stays; its cost, 1.3 to 2.0 times the tokens for the same score, is put to the owner. The owner decides whether to keep the cases as guards or drop them.
