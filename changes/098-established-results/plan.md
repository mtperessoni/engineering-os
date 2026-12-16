# Plan 098: every test result once, for the purpose it serves

Status: v4, approved by the owner on 2026-12-16 with D1–D5 as recommended, in build. Size L. Base `4e72f0e` (now `05d891c8` after the history rewrite; `tools/run-state` is unchanged).

## Request

The owner, 2026-12-16, asked for three things:
- "A deterministic reproduction recorded as 1/1 becomes 3 runs at every HEAD. If the test went green or went red (really found the bug), there is no reason to run it again."
- "We must have a cap for the reproduction, but once it reproduced exactly what the ticket asks, we don't need to reproduce it more. It is normal for the browser tool to take a while to find the bug, but once found, it moves on. Same for tests that ran green: if it worked, why run again?"
- "Compile everything into one plan, E and W. Make sure it follows our practices: less about defining how to run, more about defining the goal (run an end-to-end test, find the problem, or make sure the problem was fixed), the limits and what must not be done, exactly these broken behaviours."

## 1. Goal

A test run serves one of three purposes, and each is done once for the state it proves:

1. **Find the problem.** Reproduce what the ticket reports, as reported, within a cap on attempts. Done at the first red that shows it.
2. **Prove it fixed.** The same test is red at the base for the reported reason and green at the commit that ships.
3. **Prove nothing else broke.** What the diff reaches fails nothing the base does not.

Test minutes go to new evidence for one of these purposes. They never go to evidence already on record, to setup redone for each test, or to work whose input cannot give a result. No proof bar (R-PROOF-01) loses a run it needs.

## 2. Boundaries: the target text of `working-defaults.md` §8

This text says what a run does not do and why, and leaves the method to the run (EFF-36, EFF-38). Each boundary cites the evidence in §4.

- **Goal** gains the three purposes above.
- **T-B1** (existing) gains: the type check and lint cover the projects the diff reaches; the whole repository only for a root change. Why: W4, 256 min (P).
- **T-B2** (changed). **One red for the reported reason is the defect found.** Only some reds count:
  - It counts when the spec fails on the assertion of the ticket's expected behaviour, with the ticket's actual. That is `reproduction.md` §4, recorded as G1's `Failing assertion: … matches the ticket's actual: yes`.
  - It does not count when the red comes from the spec itself (a locator not found, a timeout, a setup or environment error) or does not match the ticket's actual. Such a red is not the defect: it establishes nothing, and the reproduction goes on within its cap. A spec written from a browser-tool exploration can be wrong on its first run.

  A reproduction red once for the reported reason at the base is deterministic. It is intermittent only when its record shows a green at the same state, when the ticket reports it as intermittent (D4), or when the diagnosis names timing. A deterministic red is proved fixed by one green run at HEAD. Why: E2.
- **T-B3** (strengthened). **No second run of an established result.** A red or green stands for its state until a file it reaches changes. The state is the tracked files the result reaches; the run's own untracked specs and output do not count. Specifically:
  - the reproduction stops once it shows the defect as reported, and the cap on attempts stays;
  - that red is the base red for the whole run, so no later step reproduces it again;
  - a green stands at its state, the final batch included (D1);
  - a result recorded at the same SHA by an authoritative source stands: a CI status, or an executor's raw output stamped with its SHA (D3).

  Why: E1–E12 and W6; about 490 min in the 71-run base (P).
- **T-B7** (new). **No setup per test.** A runner start, a browser, a login, a stack and a build each serve every test that needs them at that state (D5). A stack is up only while a check needs it, is handed to the next agent instead of being rebuilt, and no check starts beside a stack that is starting. Why: W1, W2, W8, W10–W12 and M2; stack and login work redone by other agents took 89, 44 and 54 min (C).
- **T-B8** (new). **No heavy work on an input that cannot give a result.** A malformed call is refused before anything runs. A known environment failure stops the batch at its first occurrence and is reported as environment, never as a result. No command runs past the ceiling of its kind. Why: W5, W7, W9; 8 of 18 reproduction runs in one run ended on an environment trap (C).
- **T-B9** (new). **The proof a gate cites is the last run at its state.** Nothing that can change the code runs after it: the QA hunt and any review fix come before the final batch. Why: M1.
- **Done when** gains one line: every result reused or skipped is named with the record that established it, or with what was not run. That covers specs a list dropped (G2), indirect dependents a root module did not run (G3), and existing tests the diff edits, which the review reads (G1). A saving never shows as green.

## 3. How success is measured

`collect.mjs` already reports `same_proof_same_head`, `stack_starts_and_idle`, `tests_by_kind`, `tests_repeat` and `escape_candidates`. This plan adds `established_reruns` and `runner_starts_per_batch`. Field targets are reported, never gates, over the next three runs of each main playbook:

- `established_reruns` near zero;
- `same_proof_same_head` near zero if D1 is a yes;
- one runner start per batch per runner;
- median test minutes per run at least 25% under `changes/097-test-strategy/measure/cost.md`, where about 16% is the measured part;
- `escape_candidates` not rising, which is the check that no proof was lost.

## 4. Evidence

Two read-only reviews (Opus) of `fb02d37` and `4e72f0e` mapped every test run in the playbooks and tools, and a second scan covered how tests run. Each item was re-read against the quoted line. **C** means confirmed by code or text; minutes marked **P** are probable, from `changes/097-test-strategy/measure/cost.md` (71 runs, 2026-11-16 to 12-16) and `changes/096-test-boundaries/measure/runs.md`.

**Established results run again (the owner's principle):**

| # | What runs again | Where | What already established it | Cost |
|---|---|---|---|---|
| E1 | A red at the base, up to three times per run: G1, E-S17's red in the fix tree, `verify.mjs` at the base on every new HEAD | `verify.mjs:677-679,704`; `go-ahead-to-finish.md:18`; `investigate-brief.md:24` | the same test bytes red at the same base SHA | base runs outside batches about 297 min, and 24 of 66 baselines were at a SHA already recorded (P) |
| E2 | A 1/1 red reproduction gets 3 green runs at HEAD | `verify.mjs:656`; `working-defaults.md:74` ("two runs or more") | one red is the defect found | part of the 573 min of repeats (P) |
| E3 | The reproduction keeps running after its first red (the intermittent row: "up to 5 runs … record k/N") | `reproduction.md:41` | the first red | not measured |
| E4 | Every row runs again at a new HEAD, even when the commit only touched tests or docs (type check, lint, build, module tests over the whole base..HEAD diff) | `verify.mjs:547,563,760`; versus `go-ahead-to-finish.md:47` "rerun what it reaches" | the rows green at the earlier HEAD that the new files cannot reach | about 27 min (P) |
| E5 | The final batch runs again specs already green at the same HEAD and clean tree (plan 079 B3); a green first batch at the shipping HEAD is followed by `--final` | `ac-verify.md:31,33`; `tests.md:30-34`; `go-ahead-to-finish.md:34`; `checks-and-proofs.md:35` | the green batch at that state | 168 min: bug 80, feature 84, ticket-tester 4 (C, `same_proof_same_head`) |
| E6 | One test file runs 2 to 3 times in one call (as a Spec row, in Related and in Module) | `verify.mjs:736,774`; `tests.md:11` | the first run in the call | within targeted about 130 + module about 155 min (P) |
| E7 | feature-development fix cycle: the fixed specs run 3 times at one HEAD (QA recheck, `--only-failed`, `--final`) | `tests.md:42` | the QA recheck at that HEAD | not measured |
| E8 | ticket-tester: a failing test runs again once alone at the subject commit | `checks-and-proofs.md:13` | the red at that commit; the base batch classifies it | not measured |
| E9 | ticket-tester: each Critical or High QA finding runs at the base twice (the QA subagent, then the base batch) | `qa.md:53`; `checks-and-proofs.md:29` | the QA subagent's base record | not measured |
| E10 | ticket-tester: existing area specs run in P2, then in `--e2e`, then in `--final`, at the same subject SHA | `checks-and-proofs.md:8,35` | the P2 run | about 4 min (C) |
| E11 | ticket-tester: module tests run locally when CI is green at the same SHA | `checks-and-proofs.md:9` vs `verify.mjs:759-781` | the CI status at that SHA | not measured |
| E12 | product: the main thread runs again the acceptance command the executor passed, and every earlier wave's acceptance after each merge | `product/references/build.md:22,23` | the executor's output at that SHA; earlier waves' green where the merge does not reach | not measured |

**Runs at the wrong moment:**
- **M1.** bug-resolution's QA hunt runs after the final batch (`go-ahead-to-finish.md:34,36,41`). A Critical or High it finds forces a second final batch. **C**
- **M2.** Checks may run beside a review round while the warm stack starts. Only `verify.mjs suite` refuses to start beside a process (`go-ahead-to-finish.md:25-26`). **C**

**Testing too little (the same plan, because the savings must not open gaps):**
- **G1.** The T-B6 note (edited existing tests) reaches no reviewer (`verify.mjs:743`; `tests.md:44`). **C**
- **G2.** `--final` with a list drops earlier green specs without naming them, so a touched-flow spec can go unproved while its row reads green (`verify.mjs:1210-1216`). **C**
- **G3.** When the module is the repository root, only direct importers run, and the ship sheet does not name that gap (`verify.mjs:494-511,765`). **C** for the code; the impact is **P**.

**Waste in how tests run (second scan, 2026-12-16).** Lines were re-read for W1, W6 and W9 (**C**); the rest come from the reviewer's reading (**P** until built). Measures are from `changes/096-test-boundaries/measure/runs.md` and `changes/097-test-strategy/measure/cost.md`.

| # | Waste | Where | Cost | Outcome wanted | Risk |
|---|---|---|---|---|---|
| W1 | One runner start per spec, and one more per repeat; each start launches a browser and runs the kit's login setup and teardown | `verify.mjs:602-608`; `kit-template/playwright.config.ts:44-46` | e2e 2,053 of 3,023 test min (P); the per-start share not measured | a batch costs one runner start per runner, and each spec keeps its own stamped row | a spec that crashes the runner takes the batch's results; login state shared between specs |
| W2 | The stack and the login are rebuilt or found again by each agent; base and subject stacks are swapped on one port | `checks-and-proofs.md:28`; `feature-development/references/tests.md:15` | `stack_login_agents` 89 / 44 / 54 min (C) | each stack (base, HEAD) starts once per commit per run and is handed to the next agent | a long-lived stack drifts (data, login expiry); the served-tree proof still holds |
| W4 | The type check runs project-wide and often (12 calls a run, the 180-error baseline measured again) | `verify.mjs:785`; `go-ahead-to-finish.md:20` | type check and lint 256 min (P) | type check and lint cover the projects the diff reaches; the whole repository only for a root change (T-B1) | a dependent project reached by a path the scope misses |
| W5 | A known environment failure (the kit's property switch) counts as a test run and the batch goes on | `verify.mjs:609-613,630` | 8 of 18 reproduction runs and 3 of 45 final runs in one run (C) | a failure matching a known kit trap stops the batch at its first occurrence and is reported as environment, not as a result | a product failure that looks like a trap |
| W6 | "Clean" counts untracked files, so the run's own specs or runner output stop every reuse and refuse the final batch | `verify.mjs:538,549,1063`; `checks-and-proofs.md:27` | not measured | clean means no change to tracked files the proof reaches; the run's own untracked specs and outputs do not count | an untracked file the app loads |
| W7 | A malformed call (missing spec, unfilled command) is found mid-run, after other heavy rows ran; the fixed call reruns everything | `verify.mjs:598-601,604` | one final batch lost in one run (C) | a malformed call is refused before any check runs | none |
| W8 | Rows run one after another while the stack waits idle through the rows that do not need it | `verify.mjs:624-812` | 142 of 282 suite and project-wide minutes ran with a stack up (P) | the stack is down once the last row that needs it ends | heavy overlap on a small machine (EFF-09) |
| W9 | One 60-minute ceiling for every command, one spec included; a hung runner burns up to an hour | `verify.mjs:77` | not measured | each command's ceiling follows its kind (one spec, a module, the suite) | a slow healthy check is cut off |
| W10 | The Build row builds again what the stack already built at that HEAD | `verify.mjs:809-812`; `go-ahead-to-finish.md:26` | not measured | one build per HEAD serves both, where they are the same build | a dev build is not the build the row guards |
| W11 | Flag-off runs are a separate pass | `checks-and-proofs.md:36` | not measured | flag-off runs share a runner start with the batch in that flag state | flag state leaking between specs |
| W12 | The warm stack starts with the first review round and idles while the reviewer works | `go-ahead-to-finish.md:26` | not measured | the stack starts when the first check that needs it is next | a cold start, about 4 min, at the final verification |

W3 is out of scope here and goes to plan 095. Each fidelity-judge round reruns the whole reproduction: 28 min in one run, and 19 + 17 min in another, with the spec at 9 of 9 three times (C). That belongs to the judge's design on `feat/fidelity-relaxed-default`. Its outcome: the spec covers every PRE, STEP and OBS item before its first counted run, so a missing step is caught on the spec text and not by rerunning.

**Refuted or dropped:**
- The e2e-kit smoke runs twice to prove saved logins are reused. The second run is a different result, so it stays.
- `outward.md:41` defers to the playbook's proof.
- pr-feedback's "each proved" means at the pushed SHA.
- The diagnosis reruns the reproduction at a different state (`diagnosis.md:67`).
- The 10-minute target appearing only in §8 is reporting, not running, so it is left for later.

**Expected gain.** E1 + E2 + E4 + E5 come to about 490 of 3,023 test minutes in the 71-run base: about 16%, about 7 minutes a run (P). E5's 168 min counts only if decision D1 is a yes. E3 and E6–E12 are not measured.

## 5. What changes

**The tool** (`verify.mjs`, and `collect.mjs` for the counters) keeps the bookkeeping, so the run does not have to. It reuses and names what stands, and it refuses only a malformed call or a hard limit (EFF-37). Each outcome below gets a test that fails at `4e72f0e`:
- a k/k reproduction gives one green run at HEAD, and G1's red stands only when its record matches the ticket's actual (E2, T-B2);
- G1's red at the base SHA stands for the run. Only an edit that changes what the regression test asserts calls for a new base run, and the tool names that edit (E1);
- a row stands while no file it reaches has changed since its record, and the tool names the record it reused (E4, E6, W6);
- the final batch reuses a spec green at the same state, under D1 (E5);
- a CI status at the subject SHA is accepted as a module-test row (E11);
- one runner start per batch per runner, under D5 (W1, W11);
- a build at a HEAD serves both the stack and the Build row (W10);
- an environment trap stops the batch (W5);
- a malformed call is refused up front (W7);
- a ceiling per command kind (W9);
- the stack-free rows do not wait on a stack (W8);
- the dropped specs, a root module's indirect dependents and the edited tests are named (G1–G3);
- `established_reruns` and `runner_starts_per_batch` are counted (§3).

**The text** of the playbooks, briefs and agents loses every line in §4 that prescribes a rerun, a setup or an order. Each becomes a pointer to §8, or a gotcha with its measured cost (EFF-38). The text adds no new method.
- The reproduction's intermittent row is the one edit in `reproduction.md` §2, because plan 095 also edits §0 and §2.
- E-S17 records G1's red instead of running it again.
- The ticket-tester lone rerun goes, under D2.
- product's acceptance is read from the executor's output, under D3.
- The review brief reads the edited tests.

**Records:** plan 097's `plan.md` and `measure/audit.md` still cite the old commit ids `4225770`, `28e59d7` and `8b52cb1`. They are corrected to `4160898`, `fb02d37` and `4e72f0e` (the history rewrite of 2026-12-16).

Then one independent review of the combined diff (Opus), with fixes within the round cap.

## 6. Decisions for the owner

- **D1. Plan 079 B3** (2026-12-10: "the final batch reruns everything"). Under T-B3, a spec green at the same HEAD and clean tree stands in the final batch, and what changed runs. That is 168 min in the base. **Recommended: yes**; the tool names every spec it reused.
- **D2. ticket-tester's lone rerun of a failure** (E8). It exists so that a flaky red is not called "introduced". Without it, the base batch classifies a red seen once and labels it "seen once", and the fix's own result settles it. **Recommended: drop it.**
- **D3. product's acceptance by the main thread** (E12). `SKILL.md:37` keeps it because an executor may claim "done" falsely. The executor's raw output file stamped with its SHA is evidence, not a claim. **Recommended:** the main thread reads that file and checks its SHA, and reruns only when the file is missing or at another SHA.
- **D4. A ticket that reports the defect as intermittent** counts as intermittent even when the first run is red. **Recommended: yes.** The reporter has seen it pass; the case is rare and cheap.
- **D5. One runner start for a whole batch** (W1). Specs share a browser start and a login, and each keeps its own row. A spec that crashes the runner reruns alone. **Recommended: yes.** It is the largest share of e2e minutes, and the kit already proves logins are reused.

## 7. Out of scope

- The full suite on request (plan 096).
- The 10-minute target's report line.
- The e2e-kit's two smoke runs: the second proves the saved logins are reused, which is a different result.
- The tracker read for escapes (plan 097 D4).
- W3: each fidelity-judge round reruns the whole reproduction (28 min in one run, 36 in another; C). That belongs to plan 095 (`feat/fidelity-relaxed-default`). The outcome it should reach: the spec covers every PRE, STEP and OBS item before its first counted run.
- Plan 095's hunks in `reproduction.md` §0 and §2 (all but the intermittent row), `evidence-records.md`, `go-ahead-to-finish.md:9`, `checks.mjs`, and `collect.mjs` `coverageCounts`.

## 8. Estimate

About 330 minutes:
- §8 text and the EFF lesson: 25.
- Tool outcomes and their tests: 170.
- Playbook text and its text tests: 60.
- Counters: 15.
- Review and fixes: 60.

## Done when

1. §8 holds the Goal's three purposes, T-B1 and T-B2 as changed, T-B3 as strengthened, and T-B7, T-B8 and T-B9, each with its reason. Every playbook, brief and agent line cited in §4 is deleted or points to §8, and none prescribes a rerun, a setup or an order, except under D1–D5 as decided.
2. `verify.mjs` delivers each outcome of §5. Each has a test that fails at `4e72f0e` and passes after.
3. `collect.mjs` reports `established_reruns` and `runner_starts_per_batch` over the 71-run base.
4. `tools/run-state`, `tools/playbooks`, `tools/eval` and `tools/doc-audit` are green, and one independent review leaves no Critical or High open.

## Log

- 2026-12-16: v1 drafted from the plan 097 final review (17 findings) and its follow-up (22 findings). Each was re-read against the quoted line, and three were dropped.
- 2026-12-16: v2. The owner confirmed the principle: the reproduction keeps its cap, and once it reproduces what the ticket reports it is never reproduced again. A green that worked is not run again. That decided E1 and S2(b).
- 2026-12-16: a second scan of how tests run added W1–W12. W3 goes to plan 095. D5 and D6 were added.
- 2026-12-16: v3, one plan. The owner asked for everything in one plan, written as goal, boundaries and measure rather than method. The findings became evidence for §8's goal (three purposes), T-B1/T-B2/T-B3 changed, and the new T-B7 (no setup per test), T-B8 (no heavy work on an input that cannot give a result) and T-B9 (the cited proof is the last run). D6 (two parts) was dropped.
- 2026-12-16: v4. The owner: "red does not necessarily mean the finding: the spec written after the browser-tool exploration can be broken on its first run; in bug-resolution the red must be the red of what the ticket reports." T-B2 now counts only a red for the reported reason (G1 failing assertion matching the ticket's actual); a red from the spec itself establishes nothing. "Otherwise I agree": go-ahead, D1–D5 as recommended.
- 2026-12-16: counters built in `collect.mjs` (`established_reruns`, `runner_starts_per_batch`). Over the 75 runs of 2026-11-16 to 12-16 (71 with a transcript): `established_reruns` 27 executions in 19 calls, 35.1 min, in 9 runs (26 repeats at one HEAD of a test red at the base, 1 base rerun; a lower bound, the base runs inside `verify.mjs` leave no transcript line); `runner_starts_per_batch` 52 batch calls in 11 runs, all joined to a batch record, 279 e2e and 353 unit specs, 329 e2e and 490 unit runner starts if one per spec run, recorded runner starts null in all 52 (no record holds `runner_starts`: the tool must write `{ e2e, test }` into the batch record for the field to measure a shared start).
- 2026-12-16: built by three subagents with disjoint files: the tool (`verify.mjs`, Opus), the contract and text (Opus), the counters and plan 097's ids (Sonnet). §8: the Goal's three purposes, T-B1 to T-B3 changed, T-B7 to T-B9, Done when 6 (a saving never shows green); EFF-40. The playbooks were net −3 words against `05d891c8` (rerun, setup and order text replaced by §8 pointers, and the restated rule cut to one pointer per site). The tool: a k/k red runs once at HEAD and counts only when it matches the ticket's actual; G1's red stands while the test's bytes (or its code without whitespace and comments; same bytes for Python) are G1's; a row stands while no file it reaches changed (only a runner-pattern test file is narrow); the final batch reuses a spec green at the same HEAD, tracked state, content and command (D1) and names `reused` and `dropped`; `modules ci` takes a green CI status at the SHA; one runner start per batch for a `<files>` binding, a spec green only when its own test is shown passing, else it runs alone (D5); environment traps (built-in signs and `bindings.env_traps`) stop the batch; malformed calls are refused first; ceilings of 15, 30 and 60 minutes by kind (this also fixed checks falling back to 60); the edited-tests line in `final.md`; `runner_starts` in every batch record; outside ticket-tester, the regression test and every own spec must be in HEAD's tree (fail closed). `collect.mjs`: `established_reruns` (a lower bound: 27 executions, 35.1 min in 9 runs of the base) and `runner_starts_per_batch` (52 batch calls; 329 e2e and 490 unit starts at one per spec; no recorded starts yet).
- 2026-12-16: reviews (independent, combined diff): round 1 Opus 4 High, 5 Medium, 4 Low; round 2 better, 1 High (a spec with its own failure credited green from a shared start), 2 Medium, 1 Low; round 3 better, 2 Medium (which untracked specs are exempt, now decided by the run's playbook); round 4 (Sonnet, focused) 1 Medium, 3 Low (spec shapes the test pattern missed, ignored files, git failing open, a pass line crediting a title). All fixed, each with a test. 4 of 5 rounds; no Critical or High open. Tests: run-state 516/516 (37 of 128 `verify.test.mjs` tests fail at `4e72f0e`; the new `collect-established.test.mjs` fails there), playbooks 365/365, eval 181/181, doc-audit 42/42; doc checker 41 warnings, 0 errors, as before.
- Gaps, named: a `<path>` runner binding keeps one start per spec (the tool cannot tell it takes several); W11 flag state is not known to the tool; W10 needs `--build-output` from the stack; `established_reruns` is a lower bound (base runs inside `verify.mjs` leave no transcript line) and counts any non-zero exit as red; the diagnosis's timing case takes `--runs` at the go-ahead, and the Regression row says so when it runs once. W3 goes to plan 095.
- Done when: 1 met (§8 and every §4 line handled; the text agent's list is in its hand-back, left lines named there with reasons); 2 met, with the gaps above; 3 met; 4 met. Field measure pending: the next three runs of each main playbook.
