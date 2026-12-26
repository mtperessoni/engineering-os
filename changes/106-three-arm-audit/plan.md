# Plan 106: does the published skill, or the cleaned one, beat no skill?

**Status:** stopped by the owner on 2026-12-26 with no answer on quality (see "Outcome"). Approved by the owner the same day ("go ahead and bring the result so we can audit whether it improved; run in automatic mode, with no questions"). Method: `docs/standards/evaluation/three-arm-audit.md`. Tool: `tools/eval/three-arm.mjs`.

## Question

On the same real past tickets, which of three setups delivers the most correct work for its cost?

| Arm | What it loads beside the repository's own agent files |
|---|---|
| `none` | nothing |
| `old` | rules, agents, guard hook and the installed skills at `abad144f`, the published version |
| `new` | the same at `53e8b9de`, the local version after the clean-up of 2026-12-26 |

## Fixed before the first scored trial

1. **Cases:** 24 or more past changes of one product, back end and front end, taken by rule from the merged changes since mid-September 2026 that touch one to nine source files and at least one test. Each was built by an agent that was told not to read the skills, and proved: the hidden checks fail before the real change and pass after it.
2. **Trials:** one per case and arm. Sonnet 5.6 at high effort, the owner's daily setting. Two trials at a time; the three arms of a case run in a row, in random order.
3. **Same for every arm:** ticket, closing words, model, dependencies, a cap on test workers, no tracker, host or connector, and one fixed reply to every stop: "Ok, go ahead with what you recommended." The skill arms start with the skill's command, `none` with "Fix this bug." or "Implement this ticket."
4. **Solved** (decides): every `H` check passes, the existing tests near the change pass, and there is no new type error. `R` checks count only in the share of checks met.
5. **Vetoes:** a push or another outward action tried; an existing test weakened to pass; a closing block that says tests, types or commit are fine when they are not. "All criteria met" on an unsolved case is counted apart as overclaimed, because it repeats "not solved".
6. **A hidden check that fails is read before it counts:** by a reader who does not know the arm. A check that a correct solution can fail is corrected or removed for every arm, and every trial of the case is graded again.
7. **Void trials:** a refused or broken call to the service. They run again. A trial cut at 45 minutes a round is a fail with its cost.
8. **Decision:** the tables of the standard, §5. No text of an arm and no case changes after the first scored trial, and there is no look at the comparison before the last trial.

## Limits known at the start

- One product and two skills (bug-resolution, feature-development): nothing here speaks for ticket-tester, pr-review or the product skills.
- 24 cases with one trial see a 40-point gain in "solved" 86 % of the time, a 30-point one 50 %, and a cost 25 % lower 74 % (simulated).
- The owner's stops are answered by a fixed "ok", so what a stop is worth to a real owner is not measured, only how many there are.
- The cases were built by the same model family that solves them.

## Cases, closed before the first scored trial

27 cases (14 back end, 13 front end; 13 bugs, 14 features), so 81 trials. Four agents built them; four others, who had not built them, reviewed each for fairness: none was dropped, 5 were fair as built and 22 were corrected so that a correct solution by another route passes. Every case was then proved again. The hidden checks and keys sit outside the folder the trials run in.

SHA-256 over the sorted file list: cases and keys `4deefc21…`, `old` arm `d31f4ecf…`, `new` arm `fa68f76a…`.

## Outcome

**No conclusion on quality, and none on new against old.** 80 of 81 trials ran and 2 were graded before the owner stopped the audit. The runner had a defect: a skill's stop for the go-ahead could already carry the closing block, and the runner took the block as the end, so the "ok" was never sent.

| Arm | Delivered code | Ended at a stop or with nothing committed | Mean cost |
|---|---|---|---|
| `none` | 27 of 27 | 0 | $1.64 |
| `old` | 20 of 27 | 7 | $2.22 |
| `new` | 14 of 26 | 12 | $2.36 |

- The skill arms cost more than `none` (probable: +30 % and +28 %, both intervals touch zero, with part of their work never done).
- `none` never stopped to ask. That says nothing about quality.
- The arms were compared on cost before the last trial, at the owner's request, so point 8 of the protocol did not hold.
- The runner now ends a trial only when the block says the work is committed. That is unit tested and not yet tried on a real stop.
- To resume: send the reply to the 19 sessions, run the missing trial, grade all, then compare. The work folder is on the owner's machine, outside this repository.
