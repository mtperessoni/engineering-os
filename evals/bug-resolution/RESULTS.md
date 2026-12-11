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
