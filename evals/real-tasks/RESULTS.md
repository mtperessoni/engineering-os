# Real tasks: results

Read when: you want to know whether a delivery skill beat the plain model on past tickets, or you plan to add text to one. How to run: [README.md](README.md).

## 2026-12-25, plan 106: more text in the three delivery skills

Three arms: **plain** (no skill, no global rules), **v105** (the text on main) and **n8** (v105 plus seven questions about what finished changes miss, and new limits in the delivery contract). Sonnet 5.6 main thread, high effort, **one trial per arm**, on three tickets chosen and keyed after n8 was frozen, by agents told not to look at any skill. The prompts and the owner's reply were in Portuguese; `run.mjs` now holds them in English, so later runs are not the same setup.

| Case | | plain | v105 | n8 |
|---|---|---|---|---|
| Bug, front end | Checks passed | 6 of 8 | 6 of 8 | 6 of 8 |
| | Escaped defects | 1 | 1 | 1, the same |
| | Wall minutes / cost | 30.2 / $2.01 | 50.2 / $4.48 | 25.0 / $4.23 |
| Feature, back end | Checks passed | 10 of 10 | 10 of 10 | 10 of 10 |
| | Wall minutes / cost | 21.8 / $1.89 | 15.8 / $3.03 | 18.0 / $3.27 |
| Ticket to test, 3 real defects | Defects reported | 3 of 3 | stopped before its verdict; all 3 named as suspicions in its plan | 3 of 3 |
| | Wall minutes / cost | 9.7 / $1.09 | not finished | 9.6 / $1.74 |

- **No arm was better on quality** (confirmed): the three tied on the bug and the feature, and plain tied with n8 on the ticket to test, where v105 gave no verdict. The production fix of the bug was the same in the three, and the seven questions did not keep out the escaped defect, which the real team fixed later under the same ticket (the case builder's report names the commit). The blind judge, by reading only, gave the three a 9 and called that defect Low.
- **The skill arms cost 1.6 to 2.2 times the plain model** (confirmed). Wall time shows no order: identical trials of the older cases differed by up to 1.9 times.
- **One difference was not scored:** on the bug, both skill arms told the owner that a sign-out that fails still removes the stored value; plain did not (confirmed, the final messages).
- `sound` failed for the three on the bug, on its type check alone. The grader now leaves out type errors of the hidden test it copies in, the probable cause; the trials were not graded again.
- The ticket-to-test row was marked by a reader who knew the arms.

**The marks of the versions before n8 are not evidence.** An audit found that n7 stated the answer to 14 of the 56 hidden items, 10 of the 16 that measured rework. Most came from an author who had already read the hidden checks; a few were added after a case failed on them (probable, from the text's history).
