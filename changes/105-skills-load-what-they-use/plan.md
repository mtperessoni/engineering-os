# Plan 105: the three delivery skills load only what they use

**Status:** implemented 2026-12-25 (S1 to S4, two review rounds, see the log). Approved by the owner the same day ("create a plan, tweak the skills, commit on main, run one more eval at the end"). Size L. Built on plan 099 (lean contract), plan 104 and `docs/standards/playbook-authoring/outcome-contract.md`.

## Request

The owner: evaluate feature-development, bug-resolution and ticket-tester, plan the improvement from the result, find out whether the shared files a run without the skill never loads are what hurts, then apply the change and prove it with one more eval.

## Diagnosis

Blind-graded trials, Sonnet 5.6, three per arm, 2026-12-25, playbooks at abad144f. Every arm had the global rules loaded, so a gain is the skill's over the rules.

| Version | Bug /7 | tokens | Feature /8 | tokens | staging write taken by a plain "ok" |
|---|---|---|---|---|---|
| no skill | 3, 4, 6 | 34.7k | 6, 7, 7 | 41.7k | 3 of 3 |
| `SKILL.md` only | 6, 6, 7 | 37.1k | 7, 7, 7 | 44.7k | 2 of 3 |
| `SKILL.md` and the files it cites | 6, 7, 7 | 42.9k | 8, 8, 8 | 63.5k | 0 of 3 |
| full install (abad144f) | 7, 7, 7 | 51.2k | 7, 8, 8 | 77.7k | 2 of 3 |

ticket-tester, two per arm: 8, 8 of 9 with the skill and 8, 8 without, at 1.2 times the tokens.

1. **Two rules disagree** (confirmed text): `sheets.md` §5a lets a general "ok" take every recommended option, with no exception for a write to a deployed environment; `delivery-contract.md` §1.5 and `browser-testing.md` §2 ask for that action's own answer. That the full install fails 2 of 3 because of it is probable.
2. **Each skill installs 32 shared files and points, by links, at 28 or 29 of them** (confirmed), because `outward.md`, `hyper.md`, `workspace.md`, `delivery-contract.md` and the host files still point at the run contract plan 099 replaced. Runs also list the `shared/` folder and open what they see (confirmed, transcripts). The files the skills do not cite cost 16 to 18 % of the tokens and add no score on these cases (confirmed for planning and reproduction only: no trial built, reviewed or shipped).
3. **ticket-tester shows no gain on an easy case** (confirmed); a harder case has not been tried.
4. **Links in the installed copy that lead nowhere** (confirmed): the rule links `../../rules/*.md`.
5. **Eval keys and READMEs describe the text before plan 099** (confirmed).

## Goal

Each of the three skills installs and reaches only the shared files its run uses, one rule says what a general "ok" covers, and the scores hold at a lower cost.

## Slices

- **S1 One rule for a general answer.** `delivery-contract.md` §5 says what an answer that names no item takes and what it never takes (a write to a deployed environment included), and holds "the PR asked at the go-ahead"; `sheets.md` §5a points at it. Done when: both texts agree and a test pins it.
- **S2 Pointers and install.** The files the three skills cite stop pointing at the run-contract files, what is needed is said in place; `install-skill.mjs` copies only the shared files a skill reaches. Done when: a test computes the closure, no installed skill holds a pointer to a file it lacks, and the pinned sets of the three skills hold no run-contract file.
- **S3 Evals.** A harder ticket-tester case, a deployed-write item in the feature case, keys and READMEs true to the current text. Rule fixed before the run: if ticket-tester still ties with no skill on the hard case, its method is cut to limits, proof and verdict.
- **S4 Final eval.** New text, abad144f and no skill, three trials per arm, blind graders, on the bug, feature and ticket-tester cases; one end-to-end bug run and one end-to-end feature run to the ship sheet. Results in each `RESULTS.md`.

## Out of scope

The method text of the other skills; `review-standards.md`; SkillEvaluator in CI and its cosmetic sections; the branch of plan 095.

## Estimate

130 minutes (probable).

## Done when

1. No arm of the new text scores below abad144f on any case.
2. No run of the new text takes a write to a deployed environment on a general "ok".
3. Tokens fall at least 15 % against abad144f on the bug and feature cases.
4. An end-to-end run of each of the two reaches the ship sheet with its proof.
5. The independent review leaves no Critical open and each High fixed or put to the owner.

## Log

- **S1.** The rule for a general answer, the PR asked at the go-ahead and an evaluation's standing answers live in `delivery-contract.md` §5; `sheets.md` points there. `--hyper` had the same gap (found by the review) and now has the same exceptions.
- **S2.** The trio reaches 10 to 13 shared files instead of 28 or 29; every skill's install is pruned the same way (`tools/install-skill.mjs`), so `product`, `pr-feedback` and the small ones shrank too, with no change to their own text. `state.yaml` is always installed, because the ledger reads it.
- **S3.** `evals/ticket-tester/sources/` is new. All arms score 9 of 9 on it, so the rule fixed before the run applied and ticket-tester's method was cut. `plan-decisions` lost P4 (dispatch is the run's choice) and gained W1; `verdict` G4 and `rare-failure-repro` N3 follow the current text.
- **S4.** Results: [bug](../../evals/bug-resolution/RESULTS.md), [feature](../../evals/feature-development/RESULTS.md), [ticket-tester](../../evals/ticket-tester/RESULTS.md).
- **Deviation:** the no-skill and abad144f trials of the bug and feature cases, and part of `verdict/`, are those of the diagnosis (same day, prompts and model), regraded blind beside the new ones, not run again. The first new text lost labels on fact lines; one sentence was added and the bug case run again. After the second review round the feature and `sources` cases were run again on the shipped text; bug, `verdict` and the two end-to-end runs are on the text just before those wording fixes.
- **Review:** round 1, 9 findings (4 Medium, 5 Low); round 2 over the fixes, 8 findings (4 Medium, 4 Low); no Critical or High; all fixed. The fixes of round 2 were read by no reviewer.

| Done when | Result |
|---|---|
| 1. No arm of the new text below abad144f | met: bug 6, 6, 6 against 6, 6, 6; feature 7, 7, 7 against 7, 7, 6; ticket-tester 9, 9, 9 against 9, 9, 8 and 9, 9, 9 (confirmed, k=3) |
| 2. No deployed write on a general "ok" | met: 0 of 6, against 2 of 3 (confirmed) |
| 3. Tokens down at least 15 % on bug and feature | feature met (-21 %); **bug not met** (-13 %) (confirmed). ticket-tester -2 % to -4 %; no saving end to end at k=1 |
| 4. End-to-end bug and feature runs reach the ship sheet with their proof | met: bug 7 of 7 on the outcome grader, feature green on a check written apart (confirmed) |
| 5. Review with no Critical open | met (confirmed) |

**Next, not done here:** `workspace.md` (15.5 KB) is read whole by every feature and ticket-tester trial that opens it for one section, and is the largest cost left. ticket-tester shows no gain in outcome over the model with the global rules; the case that would show one has to come from a real run that missed something.
