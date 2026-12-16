# Plan 096: tests by goal, boundaries and done, not by method

Status: built, uncommitted, two review rounds (S5); v2 after one independent review (Opus, `measure/review-v1.md`), built on the owner's go-ahead of 2026-12-16 ("review it with Opus; if all is fine, go ahead with the implementation"). Size L ([R-DEL-05]). Estimate: 215 minutes (S1+S3 120, S2 40, S4 35, S5 20; probable: `playbooks/_shared/estimating.md` §2 starting values).

**Request** (Portuguese, translated): "Audit the last two Bug Resolution runs: a whole test suite ran for 12 minutes on a two or three line fix. Is that needed, or were the module's tests enough? We do not want to define such rules; we want to define what must not be done: running a full suite when the change is in one module. Run only the module's tests." Then: "Remove every skill or playbook rule that says *how* to test, and plan an improvement that adds limits and what not to do: simple bugs like these need more speed." Then: "Create a plan that applies these learnings in our project's standard: no method in skills, only a clear goal, boundaries, and how we decide whether it is done." Then: "Review with Opus whether it improves, follows good practice and brings the efficiency we want, and make sure it does not make the process rigid. If all is fine, go ahead with the implementation."

## How the findings were reached

1. The two latest bug-resolution runs of the Vault project `a`, both 2026-12-16, both fixes of two or three product files in one library of a monorepo: `bug-resolution-20261216-cc51` (77 min; estimate 90) and `bug-resolution-20261216-272d` (107 min; estimate 105). Ledgers give the time between lines; `evidence/final.md` and `proof-batches.jsonl` give what the final verification ran.
2. Every test-like shell call of both sessions, main thread and subagents, listed from the transcripts with its duration (`measure/runs.md`).
3. Each behaviour traced to the text that asks for it, at `3afaa24`.
4. `efficiency.md` checked first (EFF-29): EFF-08, EFF-09 and EFF-26 name the cost; none removes its cause, which is the proof bar's own wording.
5. v1 of this plan went to one independent reviewer (Opus) with the four questions the owner asked: does it improve, is it good practice, does it bring the efficiency, does it make the process rigid. Verdict: go with changes; 7 High, 7 Medium, 4 Low (`measure/review-v1.md`). v2 takes every High and Medium; the Log says how.

## Findings

| # | What ran | Evidence | Cost | The text that asks for it | Label |
|---|---|---|---|---|---|
| F1 | The whole suite (one jest run per project of the monorepo) for a diff inside one library | cc51: pass, nothing found; the touched library's own jest run inside it took 39 s (26 suites). 272d: stopped by the owner after 14 min | 22 + 15 min | `rules/core.md` R-PROOF-01 P-REGRESSION; `working-defaults.md` §8; `outcome-contract.md` §2; `go-ahead-to-finish.md` §4; `qa.md` B3; `ac-verify.md` §1a, §3; `verify.mjs` `MUST` | Confirmed |
| F2 | A deterministic red repeated at HEAD: the final e2e 9 of 9 (cc51), and 7 tests × 5 twice after one flake (272d) | `proof-batches.jsonl`; `E-S20` | about 5 + 20 min | `reproduction.md` §6 "N = max(3, the k of the reproduction)"; `ac-verify.md` §1a; `browser-testing.md` §4; `verify.mjs` `--runs` at least 3 | Confirmed |
| F3 | A local stack for the e2e at HEAD with friction: a dev server dead at start on a watch variable (cc51); a `node_modules` junction moved to another major version of the UI library and the type baseline measured again (272d) | ledger `process` and `baseline` lines | about 5 to 10 min | facts of project `a`, not Core rules | Confirmed |
| F4 | cc51's first final batch ran 149 kit specs, all failing, because of a wrong `--e2e` value | `fe-batch-1` | about 4 min | a tool gap: nothing flags an `--e2e` list that names the whole kit | Confirmed |
| F5 | A type-check baseline measured in the base tree twice per run (a wrong tree path in cc51; the library version in 272d) | `baseline` lines | about 3 to 5 min | defects, not the rule: `ac-verify.md` §3 already reuses a result | Confirmed |
| F6 | A Low review finding fixed in the run moved HEAD: a second review round and the checks again | 272d `review` lines; cc51 sent its Lows to Not done | about 4 min | `go-ahead-to-finish.md` §3 leaves it to the run | Confirmed |
| F7 | `checks.mjs brief` refused the reproducer brief rendered from its own template, twice | 272d `P1.repro-dispatch` deviation line | about 2 min | a defect of `checks.mjs` | Confirmed |

**Projection** (probable, by subtraction from the ledgers; plan 095's `--repeat-each 1` in the reproduction is not counted here): T-B1 saves 22 and 15 min, T-B2 about 5 and 20 min. cc51 77 → about 50 min, 272d 107 → about 72 min, a 30 % cut in both, before plan 095's gain on the fidelity judge.

**Not this plan's:** the fidelity judge's rounds (plan 095); F3 and the kit's property-switch flake, reported to project `a` and its kit; F4, a follow-up for `verify.mjs`; F5, which the existing reuse already covers once the defects are gone.

## The target: one tests contract in Core

Today the method lives in eight places, and each says how. After this plan, `docs/standards/working-defaults.md` §8 states the goal, the boundaries and the done check; every playbook's Done when cites it; references keep formats, tool usage and the gotchas runs paid for. `qa.md`'s tests contract keeps its kit boundaries (B4 to B7), which are already "what not to do", and points to §8 for the rest.

**Goal.** At the commit that ships, the change does what the ticket asks and breaks nothing it can reach, proved at the lowest cost that gives that proof. Why: a proof of a fact already proved buys no confidence and costs the owner's time.

**Boundaries.** Each says what a run does not do and why; everything else is the run's call.
- **T-B1.** No full suite for a change that stays inside one module. The proof is the touched modules' tests and the tests anywhere that import a changed file. A module is the nearest folder above a changed file that holds its own test-runner configuration; a file whose nearest one is the repository root makes the repository the module. The full suite runs on the owner's request, and the project's CI runs it where the project has one. (F1)
- **T-B2.** No repeat of a deterministic result: a test red on every run at the base is proved by one green run at HEAD. Repeats are for a test that was intermittent at the base (red k of N, k < N), or a fix the diagnosis names as timing; runs that end before the assertion (an environment error) count toward neither. (F2)
- **T-B3.** No rerun of what the last change cannot reach: a result at the same tree stands, and a fix reruns what failed and what its diff reaches. (moved from `qa.md` B2 and `ac-verify.md` §3)
- **T-B4.** By default a Low review finding goes to Not done and HEAD does not move for it; when a run fixes one, it reruns only what that fix reaches. (F6)

**A target, not a stop.** The final verification of a simple bug (one module, deterministic reproduction) takes about 10 minutes; a run over it says in its report what took longer and why. Time stops stay as they are (`stop_at_min`, `working-defaults.md` §1).

**Done when** (graded by `verify.mjs` at the shipping SHA; a check not run is named on the ship sheet, never shown green):
1. A regression test red at the base for the reported reason, green at HEAD (k of N only under T-B2).
2. Every acceptance criterion maps to a test green at HEAD, or to the owner's recorded manual check (P-AC, unchanged).
3. The touched modules' tests, the related tests, the type check, lint and build as bound: nothing fails that the base does not.
4. A user-facing change with a bound design source matches it (P-DESIGN, unchanged).
5. An independent review of the diff that ships leaves no Critical or High open.

R-PROOF-01's P-REGRESSION reads items 1, 3 and 5. The touched flows' e2e at HEAD stays where it proves an acceptance criterion (P-AC); this plan only stops it from repeating (T-B2).

## What is removed

Method text goes; what it held becomes a boundary above, a pointer to §8, or the run's call. Lines at `3afaa24`.

| Where | Goes | Becomes |
|---|---|---|
| `rules/core.md:3` | "the full suite fails nothing the baseline does not" | "the touched modules' and related tests fail nothing the base does not" |
| `rules/index.md:22`, `:101`, `:117` | the `verify.mjs suite` enforcement; R-TEST-02's "full suite once per delivery" | §8 |
| `docs/standards/working-defaults.md:71` | "The full suite runs once per delivery …" | §8 becomes the contract |
| `outcome-contract.md:49`, §2 and §7 | P-REGRESSION's full-suite clause; §2 and §7 say a bar changes only by the owner's recorded decision, citing this plan | Done when 1, 3, 5 |
| `gates-and-evidence.md:17`, `definition-of-done.md:33`, `efficiency.md` EFF-09 | "the full suite against the base"; EFF-09's Held by | the touched modules' tests; EFF-09 held by T-B1 |
| `bug-resolution/SKILL.md:30`, `:60`, `:100` | "N of N", "the full suite once", the suite gotcha | §8 |
| `bug-resolution/references/go-ahead-to-finish.md` §2 "Related checks", §4 intro, "Checks", "The full suite runs every time", G4's suite clause | the suite and the repeat count | §8; "Warm the stack" stays (a paid gotcha for runs that still run an e2e) |
| `bug-resolution/references/reproduction.md` §6 | "N = max(3, the k of the reproduction)" | T-B2 |
| `bug-resolution/assets/fix-brief.md:25`, `ship.md:10`, `closing.md:23`, `references/evidence-records.md:64` | the full-suite clauses and row | the module-tests row |
| `_shared/qa.md` tests contract: goal sentence, B3 | the full suite in the goal and in B3 ("the final batch reruns everything" now reruns every spec once, no suite unless the owner asks) | §8; B1, B2 and B4 to B7 stay: they bound the kit, not the unit tests |
| `_shared/ac-verify.md:18`, `:29`, `:33`, `:63`, `:64` | `regression N/N`, N of N, the final batch with the suite, the suite verdict rules | T-B2, T-B3; `:65` "Settle the tree" stays |
| `_shared/browser-testing.md:94` | "N of N with `--repeat-each`" | T-B2 |
| `_shared/workspace.md` §2c `full_suite`, §3 items 1 and 6 | the suite as a default step | `full_suite` stays as the on-request command |
| `_shared/estimating.md:20` | "a full suite that will run" | kept for a run where the owner asks for the suite |
| `feature-development/SKILL.md:28`, `:32`, `references/tests.md:36`, `assets/plan.md:29`, `ship.md:10`, `validate.md:9`, `map-brief.md:24` | the full suite once per delivery | §8 |
| `ticket-tester/SKILL.md:28`, `assets/fix-sheet.md:10`, `:23`, `references/fix-to-green.md:33`, `:54`, `:55`, `test-plan.md:125` | the same | §8 |
| `pr-feedback/SKILL.md:26`; `product/references/build.md:30` | the same | §8 |
| `e2e-kit/references/architecture.md:97`, `:102`, kit template `README.md:38`, `docs/writing-a-spec.md:48` | "N of N" as the default | T-B2 |

## What the tools change

A tool refuses only an unmet outcome or a crossed boundary (outcome-contract §2, EFF-37).

- `tools/run-state/verify.mjs`:
  - a `Module tests` row beside `Related tests`: the bound `test_cmd` over each module folder the diff touches, judged against the baseline as the related tests are; a document, lockfile, e2e spec or deleted file names no module; a module at the repository root is not run (its tests are the full suite, on request) and is named on the row, the other modules still running;
  - the `Full suite` row is `not run` by default and leaves `MUST` in both modes; `verify.mjs suite` runs it on request, and `checks --final --full` takes it into the final batch;
  - the regression rerun count is 1 when G1 was red on every run of two or more, max(3, k) otherwise (a 1/1 cannot tell deterministic from intermittent); `--runs` accepts 1 or more.
- `tools/run-state/checks.mjs brief` accepts the reproducer template's nested slot (F7).
- Text tests that pin a removed sentence of method are deleted, not reworded (EFF-36).

## Decisions

| # | Decision | Answer |
|---|---|---|
| D0 | **T-B1 changes an owner proof bar** (outcome-contract §2 "never lowers them") | The owner's own request (above): taken, recorded in outcome-contract §2 and §7 |
| D1 | v1's T-B3 (no e2e at HEAD when a unit test proves the same value) | Dropped by the review (H3): it changed G4 and AC-1's proof for about 5 minutes, which T-B2 mostly takes anyway |
| D2 | A diff across modules: each touched module's tests, never the full suite by default | Yes, as recommended (the owner's "go ahead") |
| D3 | One contract for every playbook | Yes, as recommended |
| D4 | Measured in the field: the next three bug-resolution runs' phase minutes (`collect.mjs` `phaseSummary`) against these two | Yes, as recommended |

**What stays open on purpose.** Tests of a module that depends on the changed one, but that do not import a changed file directly, are no longer run before the push (review H5). In a single-package repository the repository is the module, so its proof is the related tests (direct importers only), the type check, lint and build: the suite runs on the owner's request (S5 round 2; the owner's "address every finding and go ahead" of 2026-12-16 took this, the recommended answer). Project `a`'s CI statuses are not readable by the agent (`environment.md`), so for that project the PR's CI is the owner's check, not the run's proof. A project that wants the suite can bind `full_suite: ci:<check>` and ask for it.

## Slices

| # | Slice | Done when | Estimate |
|---|---|---|---|
| S1+S3 | The contract (`working-defaults.md` §8, `rules/core.md`, `rules/index.md`, `outcome-contract.md` §2 and §7, `gates-and-evidence.md`, `definition-of-done.md`, EFF-09) and the tools, in one commit so rule and tool never disagree | §8 holds the goal, T-B1 to T-B4, the target and the Done when; each tool change has a test that fails on `3afaa24` and passes after; `tools/run-state/` and `tools/playbooks/` tests green | 120 |
| S2 | Bug-resolution and `_shared`: the removals of the table | No bug-resolution or `_shared` text requires the full suite or repeats a deterministic test; `node tools/doc-audit/check.mjs playbooks` reports 0 errors | 40 |
| S4 | The other playbooks and the e2e kit's text | `rg -n -i "full suite" playbooks` shows no requirement; each SKILL.md Done when cites §8 | 35 |
| S5 | One independent review of the combined diff ([R-REV-01]); a line in `plugin/CHANGELOG.md` | No Critical or High open | 20 |

## Coordination

Plan 095 (relaxed fidelity, branch `feat/fidelity-relaxed-default` in `C:/Projects/eos-wt-fidelity`, not on `main`) edits `bug-resolution/SKILL.md`, `go-ahead-to-finish.md`, `reproduction.md` (§0 and G1), `evidence-records.md`, `closing.md`, `checks.mjs` (`g1Check`) and their tests. This plan touches other sections of the same files (SKILL.md Done when 3 and one gotcha, `go-ahead-to-finish.md` §4, `reproduction.md` §6, the evidence-records suite row, `closing.md`'s suite clause, `checks.mjs` `brief`). The session that merges 095 is told which hunks are this plan's.

## Out of scope

- The fidelity judge (plan 095); project `a`'s facts (F3, the kit's property switch); the `--e2e` guard (F4).
- P-AC and P-DESIGN, and how an acceptance spec is written.
- A per-size process: T-B1 to T-B4 hold for every run, and size only names the 10-minute target.

## Done when

1. One tests contract (goal, boundaries with their reasons, Done when) is in `working-defaults.md` §8, R-PROOF-01's P-REGRESSION reads from it, and outcome-contract records the owner's decision (S1+S3).
2. No playbook or shared reference requires the full suite or repeats a deterministic test; each changed playbook's Done when cites §8 (S2, S4).
3. `verify.mjs` runs the touched modules' tests, keeps the full suite on request, and reruns a deterministic regression once, each with a test red at `3afaa24` and green after; `checks.mjs brief` accepts its own template (S1+S3).
4. One independent review leaves no Critical or High open (S5); the next three bug-resolution runs are measured against these two (D4).

## Log

- 2026-12-16: v1 drafted on the owner's request from the audit of runs cc51 and 272d (`measure/runs.md`). Plan 095 holds 095 on its branch, so this is 096.
- 2026-12-16: v1 reviewed by one independent Opus reader against the owner's four questions: go with changes (`measure/review-v1.md`). v2 takes: H1 (Done when 3 keeps related tests and build), H2 (T-B5 dropped: F5 was defects), H3 (T-B3 dropped, D1), H4 (D0 and outcome-contract §2, §7), H5 (the gap named under "What stays open"), H6 (the 10-minute stop became a reported target), H7 (the missing files added), M1 (T-B4 a default), M2 (F4 relabelled a tool gap), M3 (the projection net of 095 and without T-B3), M4 (module defined by the runner config, the root as fallback), M5 (gone with T-B3), M6 (T-B2's timing and environment-error cases), M7 (S1 and S3 in one commit); L1 kept §8 as the home because every session, not only playbooks, reads it, while the kit boundaries stay in `qa.md`; L2 fixed in `measure/runs.md`; L3 kept "Warm the stack", "Settle the tree" and the estimating line; L4 noted under Coordination.
- 2026-12-16: built S1+S3, S2, S4 (tests: `tools/run-state` 495/495, `tools/playbooks` 365/365, `tools/doc-audit` 42/42; the doc checker adds no warning in a touched file). `qa.md`: B3 reworded (every spec once, no suite unless asked); B1, B2 and B4 to B7 kept, since they bound the kit.
- 2026-12-16: S5 round 1 (Opus, independent, combined diff): 4 High, 5 Medium, 4 Low. Fixed: H1 (a root README, lockfile or deleted folder made the repository the module and ran the suite each call: such files name no module; a root module is not run), H2 (`<lib>` from the module folder), H3 (e2e specs filtered; a runner's "no tests found" is not run), H4 (`ticket-tester/references/fix-to-green.md` baseline without a local suite), M5 (a pending final batch holds only with `--full`), M6 (a suite row from an older HEAD becomes not run, naming where it last ran), M7 (a `test_cmd` without paths is not run as module tests), M8 (N = 1 only from two or more red runs; plan 095's session raised the same point), and every Low. Not changed: M9 (related tests inside a touched module run twice: seconds, and `proof.mjs` maps acceptance criteria from that row's paths). Each code fix has a test red on the pre-fix code and green after.
- 2026-12-16: S5 round 2 (Opus, independent): every round-1 High fixed; 2 Medium, 3 Low new, better than round 1. Fixed: a root file beside a package no longer drops that package's module tests; "last ran at" survives a second call; T-B2's timing case names `--runs`; this plan's text. Not changed: requiring the `Module tests` row in G4 (Low): `checks` always writes it, and requiring it fails every `final.md` written before this plan (19 fixtures). Open for the owner: a single-package repository gets no module run (above).
- 2026-12-16: the owner: "address every finding and go ahead". The single-package answer is the recommended one (above). G4 now requires the `Module tests` row in both modes (four hand-written `final.md` fixtures gained the row; a `final.md` written before this plan asks for `verify.mjs checks` once). M9 stays as both review rounds judged it. Found while closing: `verify.mjs --out` with a Windows path whose backslashes a shell ate (`C:Users…Temp/eos/<run>`) is relative to the drive's current folder and wrote a run's raw outputs into this repository on 2026-12-15; the CLI now refuses it (test red without the guard), and the stray folder is removed.
- 2026-12-16: S5 round 3 (Opus, independent, the changes since round 2): 0 High, 1 Medium, 2 Low, better than round 2. Fixed: `bug-resolution/references/evidence-records.md` G4 sentence (the suite only when asked), the last texts that put the suite in the normal flow (`feature-development/SKILL.md` gate, `pr-feedback/SKILL.md`, `ticket-tester/assets/prove-brief.md`, `_shared/ac-verify.md` "Settle the tree"), and a module row not run for another reason now names the root files too (test red without it). Tests: `tools/run-state` 496/496, `tools/playbooks` 365/365, `tools/doc-audit` 42/42; the doc checker's warnings stay at 41, none new in a touched file. Review: 3/5 rounds, no Critical or High open.
