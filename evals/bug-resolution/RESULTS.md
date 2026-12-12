# bug-resolution phase eval results

Read when: you change the cases in this folder or the text they measure, and want the last scores to compare against. How to run: [README.md](README.md).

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
- The N3 loss comes from the first S10 cut of `sheets.md` section 7 (the label is always the last thing on the line; a template never exempts a fact line; a probable label cites its record): the new arm lost N3 in 5 of 6 trials before the second restore. The two sentences were restored. After that the old arm, with six trials in all, loses N3 in 3 of 6 and the new in 2 of 3, so what is left of N3 is a weakness the case shares across both arms.
- With both sentences restored no new trial drops more than one point below the old arm's best, and no case loses more than one point in one trial against its paired old trial. The mean score of the new arm on rare-failure-repro is 6.0 against 6.3 for the six old trials.
- Neither fix-scope nor ship-verdict discriminates between arms, as 085 found: both keys need a harder trap.
- Tokens: all five cases together average 72.6k per trial on the new arm against 76.6k on the old (-5%), most of it in the ship-verdict and plan-phase cases.
