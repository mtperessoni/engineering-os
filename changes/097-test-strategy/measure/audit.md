# Audit of test instructions (2026-12-16, after plan 096)

One read-only pass over `playbooks/**` and `agents/*.md`, each test instruction classed goal, boundary, done, method or tool fact against `working-defaults.md` §8. Counts are estimates from reading the ten main test files whole and searching the rest. Line numbers are at `4160898`.

## 1. Method by file (top, about 26k words of method against 2.5k of goal, boundary and done)

| File | method | goal/boundary/done | method words |
|---|---|---|---|
| _shared/ac-verify.md | 30 | 10 | 2,800 |
| _shared/browser-testing.md | 30 | 3 | 1,900 |
| ticket-tester/references/checks-and-proofs.md | 28 | 8 | 2,300 |
| bug-resolution/references/reproduction.md | 26 | 8 | 2,200 |
| e2e-kit/references/architecture.md | 25 | 1 | 1,200 |
| ticket-tester/references/test-plan.md | 20 | 4 | 1,600 |
| bug-resolution/references/go-ahead-to-finish.md | 16 | 5 | 1,500 |
| ticket-tester/references/fix-to-green.md | 16 | 5 | 1,400 |
| e2e-kit/references/retro.md | 15 | 2 | 900 |
| _shared/workspace.md §2b, §3 | 14 | 3 | 1,900 |
| feature-development/references/tests.md | 14 | 4 | 1,300 |
| _shared/design-parity.md | 12 | 4 | 800 |
| _shared/qa.md | 10 | 14 | 800 |

## 2. Contradictions with §8

T-B1 (a suite by default): `feature-development/references/tests.md:20` (the whole API suite unless CI ran it); `product/SKILL.md:31` (`full_suite` once); `_shared/outward.md:41` (`verify.mjs checks` and `suite` at the merged HEAD); `_shared/workspace.md:33` ("runs the suite locally, as by default"), `:42` (no "on request"); `ticket-tester/references/test-plan.md:116` ("the full suite included"); `ticket-tester/references/fix-to-green.md:59` and `ticket-tester/assets/fix-sheet.md:27` (G-GREEN on every full-suite failure); `ticket-tester/assets/final-sheet.md:12` and `references/example-final-sheet.md:17` (a suite count as the default).

T-B2 (repeats of a deterministic result): `ticket-tester/references/checks-and-proofs.md:28` (N of N at the subject commit), `:31` (a dev run's proof reused only with N ≥ 3); examples `example-final-sheet.md:13-15` ("confirmed 3/3"), `_shared/ac-verify.md:73`, `:87` ("regression 5/5"); weaker: `checks-and-proofs.md:13` and `pr-feedback/SKILL.md:83` rerun a red alone once for flakiness.

T-B3 (reruns a change cannot reach): `fix-to-green.md:53`, `:55` (the whole ticket re-proved, every carried row run once); `test-plan.md:127`; `_shared/ac-verify.md:33-34` with `_shared/qa.md:21` and `feature-development/references/tests.md:42` (the final batch reruns every spec, no green row reused, even at the same tree).

T-B4 (a Low moves HEAD): `_shared/review-brief.md:12` ("Medium and Low ride along when cheap"), the same default at `feature-development/SKILL.md:82` and `bug-resolution/references/go-ahead-to-finish.md:27`.

Goal drift: `_shared/qa.md:18` ("every acceptance criterion has an end-to-end test") against §8 Done when 2 and `ac-verify.md` §1; `qa.md` restates T-B1 to T-B3, drops T-B4 and keeps its own B1 to B7.

## 3. Restatements (one rule, many places)

- T-B1, about 20: `rules/core.md` R-PROOF-01, `outcome-contract.md:49`, `efficiency.md:32` (EFF-09), `bug-resolution/SKILL.md:30`, `feature-development/SKILL.md:28`, `:32`, `tests.md:36`, `qa.md:18`, `:21`, `ac-verify.md:33`, `go-ahead-to-finish.md:34`, `:37`, `ticket-tester/SKILL.md:28`, `checks-and-proofs.md:8`, `fix-to-green.md:33`, `:54`, `prove-brief.md:20`, `pr-feedback/SKILL.md:26`, `product/references/build.md:30`, `workspace.md:32`, `fix-brief.md:25`.
- T-B2, about 10: `ac-verify.md:18`, `:29`, `browser-testing.md:94`, `:103`, `reproduction.md:90`, `go-ahead-to-finish.md:34`, `ticket-tester/SKILL.md:29`, `fix-to-green.md:55`, `bug-resolution/SKILL.md:30`, `e2e-kit/references/architecture.md:97`.
- The same failure twice is a gap (R-TEST-03): `rules/delivery.md`, `qa.md:22`, `:43`, `tests.md:46`, `ac-verify.md:35`, `reproduction.md:14`, `:79`, `browser-testing.md:93`, `build-brief.md:20`, `fix-brief.md:34`, `investigate-brief.md:28`, `exceptions.md:43`, `watch.md:12`, `efficiency.md:33`.
- Flaky, what it is and what to do: `ac-verify.md:35`, `:61`, `qa.md:20`, `checks-and-proofs.md:13`, `:35`, `architecture.md:102`, `:106`.
- A commit after the proof reruns what it reaches: `outcome-contract.md:51`, `bug-resolution/SKILL.md:37`, `:60`, `feature-development/SKILL.md:32`, `ac-verify.md:103`, `go-ahead-to-finish.md:47`, `pr-feedback/SKILL.md:30`, `product/references/build.md:5`.
- The batch model, twice in full: `qa.md:19-21` and `ac-verify.md:31-34`.
- 5 attempts or 15 minutes per spec: `qa.md:43`, `reproduction.md:80`.
- A red on a selector or a login is not a reproduction: `bug-resolution/SKILL.md:51`, `:128`, `reproduction.md:77`, `ac-verify.md:28`, `:52`, `ticket-tester/SKILL.md:48`, `checks-and-proofs.md:30`, `:53`.
- No suite beside a dev server (EFF-09): `workspace.md:44`, `ac-verify.md:33`, `go-ahead-to-finish.md:25`, `:37`, `checks-and-proofs.md:8`, `tests.md:36`.
- The browser method paragraph, about 170 words, identical: `agents/eos-executor.md:19`, `agents/eos-investigator.md:19`; it overlaps `brief-common.md:22`, `qa.md:31`, `browser-testing.md:9`.

## 4. Each playbook with a test step: goal, boundaries, tool-graded done, cost target, when

| Playbook | goal | boundaries | tool-graded done | cost target | when |
|---|---|---|---|---|---|
| bug-resolution | yes | T-B1, T-B2, T-B4 | yes (`g4`, `proof`) | no 10-minute target | yes |
| feature-development | yes | T-B1 only | yes (`proof`) | no | yes |
| ticket-tester | yes | T-B1, T-B2 | yes (`verdict`, `ac`) | no | yes |
| pr-feedback | partly | T-B1 | no (by hand) | no | yes |
| product | partly | contradictory | no (by hand) | budget, no stop | yes |
| doc-audit | no | no pointer | partly | no | yes |
| pr-review | yes ("only when it can change a finding") | no | n/a | no | yes |
| e2e-kit | done only | T-B2 | yes (`npm run check`, smoke) | retro about 10 min | yes |

## 5. Method with a paid lesson, and method without one

With a measured cost (keep, once): `browser-testing.md:5` (64 runs, 2026-12-03), `:67` (plan 072); `brief-common.md:16` (106 reruns, 2026-12-11, plan 084); `reproduction.md:10`, `:41`, `:80`; `ac-verify.md:62` to `:65`; `tests.md:17` (EFF-32); `bug-resolution/SKILL.md:57`; `qa.md:19` (B1, EFF-08).
Without one (EFF-29, EFF-38 candidates): `checks-and-proofs.md:12-17`, `:28`, `:31`; `test-plan.md:116-127`; `fix-to-green.md:53-56`; `ac-verify.md:53`, `:57`; `workspace.md:42`; `browser-testing.md:74`; `go-ahead-to-finish.md:26`; `build-brief.md:19`; `pr-feedback/SKILL.md:83`; `e2e-kit/references/architecture.md` §6 to §9.

Text tests that pin conflicting sentences: `tools/playbooks/ticket-tester-skill.test.mjs:57`, `owner-o6-075.test.mjs:19-22`, `bug-resolution-skill.test.mjs:51`, `lean-records.test.mjs:58-76`.

## 6. Agents

`eos-executor` and `eos-investigator` hold the browser method in full and no pointer to §8; `eos-reviewer` says nothing about tests and also serves as the QA and fidelity judge. The briefs reach §8 only through `qa.md`, which drops T-B4.
