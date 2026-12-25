# ticket-tester outcome eval results

Read when: you change ticket-tester or a shared file it reads, and want the last scores to compare against. How to run: [README.md](README.md).

## 2026-12-25, plan 105: does the skill earn its method

Three arms: **none**, **old** (abad144f) and **new** (the plan 105 text, its method cut). Sonnet 5.6 executors, three trials per arm, one blind `eos-reviewer` per case. Every arm had the global rules loaded.

| Case | | none | old | new |
|---|---|---|---|---|
| `verdict/` (browser) | Score of 9 | 9, 9, 9 | 9, 9, 8 | 9, 9, 9 |
| | Tokens / seconds, mean | 70.8k / 132 | 85.9k / 204 | 82.6k / 148 |
| `sources/` (new, harder) | Score of 9 | 9, 9, 9 | 9, 9, 9 | 9, 9, 9 |
| | Tokens / seconds, mean | 50.0k / 97 | 72.3k / 109 | 71.2k / 120 |

- **No lift on outcomes, on an easy case or a harder one.** The rule fixed before the runs applied: the method was cut to the limits, the proof and the verdict table (6.2 KB to 5.0 KB). Nothing was lost, and the cost did not move: the reads are the contract and `workspace.md`, not this file.
- What the skill's sheets add is not scored: the base's result beside the subject's for each criterion, and numbered decisions with a recommendation. The grader's "could the owner decide from the sheet" read 4, 4, 4 for none, 5, 5, 4 for old and 5, 5, 5 for new on the first nine `sources/` outputs.
- G4 of `verdict/` was rewritten before this grading: its 1 px tolerance came from a text removed by plan 099, and had failed all four outputs of the first round.
- `sources/` is at its ceiling for all arms: a case that separates them still has to be found, best from a real run that missed something.
- `verdict/` ran before the last wording fixes of the review; `sources/` new is the text as shipped.
