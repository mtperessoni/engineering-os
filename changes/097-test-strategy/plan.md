# Plan 097: test where the cost is, by goal and boundaries

Status: v2 after one independent review (Opus, `measure/review-v1.md`), built on the owner's go-ahead of 2026-12-16 ("review the plan against our practices and go ahead with the development"). Size L ([R-DEL-05]). Estimate: 300 minutes (S1 45, S2 150, S3 45, S4 45, S5 15; probable: `playbooks/_shared/estimating.md` §2 starting values).

**Request** (Portuguese, translated): "Audit the testing part against best practices, research them, and make sure every skill and agent with a test step states the goal, the limits and how success is measured. Tests are very expensive, so they must run strategically: do not say how to do everything, only set the limits of what must not be done, so they run at the right moments. What would a senior AI engineer change, what is not aligned with the practices we saved, what must improve?" Then: "Review the plan against our practices and go ahead with the development."

## How the findings were reached

Three read-only passes on 2026-12-16, after plan 096 (`4160898`):
- **Field cost**: 71 runs of 2026-11-16 to 12-16 (35 bug-resolution, 18 feature-development, 18 ticket-tester), `collect.mjs` plus its `sessionCalls` over every session, subagents included (`measure/cost.md`).
- **Text audit**: every test instruction in `playbooks/**` and `agents/*.md`, classified goal, boundary, done, method or tool fact, against `working-defaults.md` §8 (`measure/audit.md`).
- **Practice research**: primary sources on instructing agents about tests and on cost-aware testing (`measure/research.md`).

## Findings

| # | Finding | Evidence |
|---|---|---|
| F1 | E2e specs are where test time goes, not the suite | 2,053 of 3,023 test-execution minutes (68%, probable); median 14 e2e calls per run; the full suite 194 min (6%). Most of it is reproduction and spec iteration, which this plan leaves to the run |
| F2 | Repeats with no intermittent result, on a fixed ladder | `--repeat-each` 2 to 10: 573 min in 39 runs (probable; not split into deterministic and intermittent); ticket-tester used one ladder (2/3/3/3/3/6/6/3) in 13 of 18 runs; `ticket-tester/references/checks-and-proofs.md:28`, `:31` require N of N (N ≥ 3) |
| F3 | E2e asked for every criterion | `_shared/qa.md:18` "every acceptance criterion has an end-to-end test", against §8 Done when 2 and `_shared/ac-verify.md` §1 |
| F4 | A baseline measured again at a recorded commit | 24 of 66 `baseline` lines re-measure a recorded sha (confirmed); they are the suite's base rerun (`verify.mjs` `baseRerun`), one per suite call, so plan 096's suite-on-request removes the cause: no change here |
| F5 | The text is method, restated, and contradicts §8 | about 26k words of test method against 2.5k of goal, boundary and done (probable); 13 places contradict §8; T-B1 restated about 20 times, T-B2 about 10 |
| F6 | No test-step brief or agent points to §8 | `agents/eos-executor.md:19` and `agents/eos-investigator.md:19` hold the same 170-word browser method; the briefs reach §8 only through `qa.md`, which drops T-B4 |
| F7 | A root lockfile or configuration change is dropped silently | plan 096's `NO_MODULE` drops lockfiles; such a change reaches every module (Nx "affected" widens to all) |
| F8 | Quality after cheaper tests is not measured | no escape signal; 5 of 35 bug runs had a later run on the same subject, each classed by a person (`measure/cost.md` Escapes) |
| F9 | Three repeats prove little for an intermittent failure, and the row does not say so | M clean runs rule out a failure rate of about 3/M at about 95% (rule of three); `verify.mjs` writes "3/3 green" with no statement of what it rules out |

## What the research says (`measure/research.md`)

- Goals and boundaries for work with many valid ways; exact scripts only for fragile, consistency-critical operations (Anthropic, Agent Skills authoring). What must hold every time is a deterministic check (Claude Code best practices); Core grades done with `verify.mjs` and `checks.mjs`.
- Opus 5 verifies its own work, and explicit verify steps cause over-verification; Sonnet at low effort needs "run a real check that exercises the change". Core's main thread is Sonnet (plan 065): the done check stays tool-graded, the method steps go.
- Change-based selection keeps over 99.9% of faulty changes caught at half the cost; what it misses is mostly flaky (Meta, Google, Shi et al.).
- A rerun of a deterministic failure adds no information; an intermittent one needs runs sized to its rate or a test that forces the condition.
- Models edit tests to get green; "stop and report when a test looks wrong" cut that sharply (ImpossibleBench).
- Quality is judged by escapes and rework (DORA), not pass counts.

## The target: §8 changes

`docs/standards/working-defaults.md` §8 stays the one tests contract; how success is measured stays outside the text a run loads (outcome-contract §1).
- **T-B1** gains: a lockfile, the package manifest or a root test or build configuration in the diff reaches every module, so the ship sheet names the suite as recommended and the owner decides. Why: F7.
- **T-B2** gains: no fixed repeat count, and repeats only for an observed intermittent result. Its proof is a test that forces the condition when one can be written; otherwise the default reruns stand (max(3, k)), the record says what they rule out (M green runs rule out, at about 95%, a failure rate above 1 − 0.05^(1/M): 63% for 3, 26% for 10), and more runs only on the owner's word. Why: F2, F9. This supersedes owner decision O6 (plan 075, "the regression keeps N of N") where O6 asked for a fixed N; plan 096 already took the deterministic case.
- **T-B5 (new). No browser e2e for an acceptance criterion that has no effect in the UI.** A criterion on an API, a job or data is proved through that interface, below the UI. The bars' own e2e stay: G1's reproduction, the touched flows' regression (P-REGRESSION) and design parity (P-DESIGN). Why: F3; it fixes `qa.md`'s drift to what P-AC already allows, so no proof bar changes.
- **T-B6 (new). A test that looks wrong is stopped on and reported, never edited to green** ([R-TEST-03]). Why: ImpossibleBench (`measure/research.md`); the tool names the existing tests a diff edits, for the review.

## What is removed (S2)

Deleted, not reworded (EFF-36, EFF-38): a restatement of a §8 boundary becomes one pointer; method with no measured cost goes (EFF-29); a paid lesson (a run date or EFF id with its cost) stays once, where it bites.
- The 13 contradictions (`measure/audit.md` §2), by deletion or the pointer, `reproduction.md` §6 included (095 edits only §0 and §2).
- `_shared/qa.md`: the goal sentence follows T-B5; its restated T-B1 to T-B3 become the pointer. B1 to B7 stay: B2 holds EFF-10's flaky-flag return to review and X-REPEAT, B3 is the final batch `verify.mjs cite` reads for P-AC.
- `_shared/review-brief.md:12` and the two defaults that repeat it: a Low goes to Not done by default (T-B4).
- The ticket-tester repeat ladder and its N ≥ 3 reuse rule (`checks-and-proofs.md:28`, `:31`); the whole-ticket re-prove (`fix-to-green.md:53`, `:55`, `test-plan.md:116`, `:127`) to T-B3.
- The browser method paragraph in both agents: one pointer to `shared/browser-testing.md`. Each brief with a test step (not `brief-common.md`, which reviewers read too) gains one line naming §8.
- Examples that model repeats (`ticket-tester/references/example-final-sheet.md`, `_shared/ac-verify.md:73`, `:87`).
- The text tests that pin those sentences (`measure/audit.md` §5), per EFF-36.

Out of S2: the e2e kit's own manual (`e2e-kit/**`) except where it contradicts §8.

## What the tools change

A tool does the right thing by default and refuses only an unmet outcome or a hard limit (EFF-37); nothing new blocks a run.
- `verify.mjs` (S3):
  - T-B2: the Regression test row of an intermittent G1 states what its green runs rule out ("rules out a failure rate above about 63%" for 3 green runs; only when every run is green); the default count stays.
  - T-B1: a lockfile, manifest or root configuration in the diff writes `suite recommended: <files> reach every module` in the Full suite row, still `not run: on request`.
  - T-B6: the changed test files that exist at the base are named in the notes and on the Related tests row, for the review.
- `collect.mjs` (S4): per run, test calls and minutes by kind (e2e, targeted, module, suite, typecheck, lint) and the repeat multiplier; escape candidates (a later run on the same subject whose records name a defect) listed for a person to label. Derived from the records that exist; no new record.

## Decisions (the owner's go-ahead, 2026-12-16, took each recommended answer)

| # | Decision | Answer |
|---|---|---|
| D1 | E2e only where the criterion has an effect in the UI (T-B5) | Yes, narrowed by the review: the bars' own e2e (G1, touched-flow regression, parity) stay, so plan 096's D1 (no change to G4 or AC-1's proof) holds and no bar changes |
| D2 | No fixed repeat ladder; intermittent proof by a forcing test, or the default reruns with what they rule out stated, more on the owner's word | Yes; supersedes O6's fixed N |
| D3 | A root lockfile or configuration change: the suite recommended on the ship sheet, not run by default | Yes |
| D4 | Escapes measured | Candidates from the Vault's runs, labelled by a person; the tracker read stays the real measure and waits: Jira needs an authorization this session lacks, and ClickUp is disconnected |

## Coordination

Plan 095 (branch `feat/fidelity-relaxed-default`, not on `main`) edits `tools/eval/collect.mjs` (`coverageCounts`), `bug-resolution/assets/investigate-brief.md` (its Done when), `bug-resolution/references/go-ahead-to-finish.md` (line 9), `reproduction.md` §0 and §2, `SKILL.md` (version, Done when 1, one Ask bullet, one gotcha, the Example), `evidence-records.md` (Coverage paragraph), `closing.md` (Fidelity line), `intake.md` (§2 items, §4 G-PRE). S2 and S4 stay off those hunks; S4 adds functions and leaves `coverageCounts` as it is.

## Slices

| # | Slice | Done when | Estimate |
|---|---|---|---|
| S1 | §8 (T-B1, T-B2, T-B5, T-B6), one EFF row with the measured lesson | `tools/playbooks` green | 45 |
| S2 | The text (above) | the pattern search of Done when 1 is clean; `tools/playbooks` green; test-method words in the touched files reported before and after (a target of 40% fewer, never a test) | 150 |
| S3 | `verify.mjs` (above), each with a test red at `4160898` and green after | `tools/run-state` green | 45 |
| S4 | `collect.mjs` measures, with tests | `tools/eval` green; a run over the 71-run base prints them | 45 |
| S5 | One independent review of the combined diff, fixes, the CHANGELOG | no Critical or High open | 15 |

## Out of scope

- The full suite in CI and reading project `a`'s CI (project facts).
- The judge and plan 095's hunks (Coordination).
- Hooks, schedules or blocking checks; a tool change for baselines (F4's cause is gone with plan 096).
- A field for reruns after a commit that cannot reach the test (about 27 min, under EFF-29's bar).

## Done when

1. §8 holds T-B1 to T-B6 with their reasons; every playbook, test-step brief and agent with a test step points to it, and `rg -n "N of N|max\(3|full suite|repeat-each|[0-9]/[0-9] green"` over `playbooks` and `agents` finds only pointers, gotchas with their measured cost, the e2e kit's manual and on-request text (S1, S2).
2. `verify.mjs` states what an intermittent regression's green runs rule out, names a root change's recommended suite and names the edited existing tests, each with a test red at `4160898` and green after (S3).
3. `collect.mjs` reports test calls and minutes by kind, the repeat multiplier and escape candidates over the 71-run base (S4).
4. `tools/run-state`, `tools/playbooks`, `tools/eval` and `tools/doc-audit` are green, and one independent review leaves no Critical or High open (S5).

Measured after this plan, in the field: median test minutes per run against `measure/cost.md` over the next three runs of each main playbook, a reported target of 30% fewer, plan 096 a co-cause.

## Log

- 2026-12-16: v1 drafted from the three passes; the owner's go-ahead took D1 to D4.
- 2026-12-16: v1 reviewed by one independent Opus reader against Core's standards: go with changes (`measure/review-v1.md`). v2 takes: C1 (T-B5 narrowed to criteria with no UI effect; the bars' e2e stay, so no bar changes), H2 (T-B2 keeps the default count, states what it rules out, more on the owner's word, instead of `ceil(3N/k)`), H3 (O6 named as superseded; `reproduction.md` §6 and the pinning tests in S2), H4 (`qa.md` B1 to B7 stay), H5 (F4's re-measures are the suite's base rerun: no tool change), M6 (no "Measured by" in §8), M7 (escape candidates for a person to label, the blind spot named), M8 (the field measure a reported target, 096 a co-cause), M9 (Coordination), M10 (the unreachable-rerun field dropped), L11 (T-B6 points to R-TEST-03 and adds only the stop-and-report clause), L12 (no Goal change), L13 (the §8 line in test-step briefs, not `brief-common.md`), L14 (four Done when items, the pattern list named, the field measure moved out).
- 2026-12-16: built. S1: §8 T-B1 (root change names the suite recommended), T-B2 (no fixed count; forcing test or default reruns stating what they rule out; more on the owner's word), T-B5, T-B6; EFF-39. S2 (one Opus subagent): 30 text files and 7 text tests; the edited test-method passages went from 915 to 353 words (61% fewer), the 30 files as a whole from 52,198 to 51,636 (1% fewer: the 40% target holds for the passages, not for whole files, whose untouched method text was not classified). S3: `verify.mjs` as planned (tests red at `4160898`). S4 (one Sonnet subagent): `collect.mjs` `tests_by_kind`, `tests_repeat`, `escape_candidates`; over the base, e2e 1,546 of 2,453 test minutes, 961 e2e calls making 1,220 executions, 13 escape candidates in 4 of 75 runs for a person to label (totals lower than `measure/cost.md` because the collector splits a session shared by runs).
- 2026-12-16: tried and reverted: reusing, in the final batch, a spec green earlier at the exact same state (T-B3). Plan 079 B3, "the final batch reruns everything", is the owner's point of 2026-12-10, and v2 kept it; it goes to the owner as a decision (`same_proof_same_head` 160 minutes over the base).
- 2026-12-16: S5 round 1 (Opus, combined diff): 0 Critical, 0 High, 5 Medium, 6 Low, all fixed: the rules-out clause only for an all-green row and with the 95% bound 1 − 0.05^(1/M); ticket-tester's single rerun of a failure restored (it is how T-B2 observes an intermittent result); the dev run's stability conditions restored without N ≥ 3; T-B5 says browser e2e; both agents keep the tool-first rule (2026-12-04 lesson); the carried-rows assertion; T-B6 from git; lockfiles at any depth; the classifier takes a call's costliest kind and nx e2e. Round 2: better (no round-1 Medium left), 1 Medium (a review fix had widened D2: reverted to the owner's word) and 7 Low, all fixed. Review: 2/5 rounds, no Critical or High open. Tests: run-state 499/499, playbooks 364/364, eval 170/170, doc-audit 42/42; the doc checker's warnings stay at 41.
- Open for the owner: plan 079 B3 at the same state (above); ticket-tester's carried rows run once at the fix HEAD because `checks.mjs ac` counts a stamp at another SHA as not run (P-AC: a proof-bar change); the tracker read for escapes (D4).
- 2026-12-16: final review of test scope and timing (Opus, read-only, 17 findings). Fixed here, each with a test red at `fb02d37`: the rules-out clause had stopped a green regression row of N > 1 from standing at the same clean HEAD (a plan 097 defect: every later `checks` call reran it N times plus the base); the HEAD-moved message told the run to rerun `verify.mjs suite`, now only when the owner asked for it (T-B1). The other 15 change when or how much runs, and go to the owner as plan 098.
