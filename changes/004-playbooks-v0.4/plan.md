# 004 Playbooks v0.4: reproduction-first bugs, e2e-proven features, full-flow evals

Status: closed 2026-11-07 at `350e815` (v0.4.3; the cap of three eval iterations was reached at 81-85 %; an optional iteration 6 is offered to the owner, eval-only). playbooks/**, evals/** and tools/run-state/ledger* now belong to plan 005. Approved 2026-11-06. The owner's answers were "Aprovo", "Escreve e para", "Repo de fixture" and "Até 100% ou 3 iterações". Size L ([R-DEL-05]). Baseline: commit `ecab330` (v0.3). Its snapshot is at `<Vault>/metrics/evals/skill-creator/snapshot-v0.3/`.

## 1. Goal and out of scope

**Goal:**
- **bug-resolution** runs in this order. A reproduction test comes first, then diagnosis, a map of fixes (the go-ahead), the fix with a test that goes red then green, review, and a final verification where every test is green. The reproduction is e2e when the symptom shows in the UI; otherwise it is a script or test that forces the API to fail.
- **feature-development** proves every UI-testable acceptance criterion with an e2e spec. The spec is red before the change and green at the end.
- **All five skills** are revised to skill best practice. They instruct on process only, never on what the model already knows. Context lives in references that load on demand.
- **Evals** reach 100 %: at most 3 iterations, stopping early at 100 %. A fictional fixture app lets the runs go past the gates.

**Out of scope:**
- any push, PR or tracker write;
- C's egress;
- the permission proposal of 002 ([R-SAFE-01]);
- Phase 1.

## 2. Decisions (owner, 2026-11-06)

| ID | Decision |
|---|---|
| O1 | No reproduction can run (environment down, no credential, a cause in another team's backend). The test is still written, in this order: e2e, then forced API failure (intercepted or mocked response, or a scripted call). If none runs, the run stops on a sheet: unblock the environment, accept a static diagnosis labelled probable, or stop. It never diagnoses silently without a reproduction. |
| O2 | Full-flow evals run on a fictional fixture app (UI + API + Playwright) in Core. The live cases in A and B still stop at the first gate. |
| O3 | Iterations: until 100 % or 3. Iteration 3 compares v0.4 against v0.3. Later iterations rerun only the failing cases, with the skill alone. |

## 3. Bug flow (target)

| Phase | Steps | Gate |
|---|---|---|
| P0 Start | project, run state, bindings, intake, read-only footing, scope line | none |
| P1 Reproduce first | context map (the symptom path only, no causes yet); environment; **reproduction test** written in the bound `repro` folder: e2e when the symptom is visible in the UI, else a forced-API-failure test (network interception in the e2e runner, a mocked client response, or a scripted call against the API); it must **fail at base for the reported reason** | G1 reproduction: red for the reported reason; or O1 sheet when it cannot run |
| P2 Diagnose | hypotheses from the red test's evidence; discriminating checks; attribution | none |
| P3 Map the fixes | go-ahead sheet: cause, fix options, files, tests (the repro test becomes the regression test), estimate | G2 human |
| P4 Fix | fix branch; the repro test (or the unit test derived from it) red at base, green after the smallest change; related checks | none |
| P5 Review | [R-REV-01] over the fix diff with the repro evidence | review N/5 |
| P6 Final verification | after the last review fix: repro test N of N green, the related tests, the e2e specs of the touched flows, the full suite against the baseline, the AC matrix | G4 evidence: all green at HEAD |
| P7 Ship | ship sheet, outward items per answer | G5 human |

Handoff to another team: the reproduction test is still written and red, and it goes into the handoff as the proof.

## 4. Feature flow (delta)

- **Proof method:** every AC observable in the UI gets proof method `e2e`, in the folder the `repro` binding (or a new `e2e` binding) names. ACs that are not UI-observable keep unit or integration proofs.
- **Order:** the e2e spec for each AC is written before the change and fails at base for the missing behaviour, which the sheet records. After the change it passes N of N headless at HEAD.
- **No UI runner bound:** the sheet says so as a default ("proof: unit + manual check"), never silently.

## 5. Slices and file ownership

| Slice | Owns | Acceptance | Est. |
|---|---|---|---|
| T1 Shared | `playbooks/_shared/*` | iteration-2 gaps 1, 4, 5, 7, 8 of `changes/002…/plan.md` §10 (labels on every sheet fact, external-producer slot, bot detection from text, `gh` paging without `--slurp`+`--jq`, bound check absent at an old head); `ac-verify.md` gets the e2e-first proof rule (§4); route L's plan location becomes a binding (`plan_dir`, default the run folder) | 60 |
| T2 Fixture | `evals/fixtures/shelf-app/` (fictional UI + API + Playwright, planted bugs B1 (UI) and B2 (API error not handled), story F1 with 3 ACs), `evals/fixtures/doc-sample/` (docs with planted defects), Vault `projects/fixture/` (project.yaml, maps), a prepared template at `<Vault>/local/fixtures/shelf-app/` with node_modules | `npm test` and `npx playwright test` run offline: a known red set before any fix | 120 |
| T3 bug-resolution | `playbooks/bug-resolution/*` | §3 flow; O1 sheet; process-only text; references hold the how (reproduction methods incl. forced API failure, diagnosis, handoff) | 75 |
| T4 feature-development | `playbooks/feature-development/*` | §4; process-only; references | 60 |
| T5 PR and doc playbooks | `playbooks/{pr-review,pr-feedback,doc-audit}/*` | gaps 2 and 6 of 002 §10 (pr-feedback ledgers each resolution read and labels facts; pr-review stacked-dependency AC state, verdict rule for a High already in an open thread); process-only pass; doc-audit checks its own bundle | 60 |
| T6 Eval cases | Vault `projects/*/evals/**`, Core `evals/fixtures/*/cases/` | fixture cases: bug-ui-e2e, bug-api-failure, feature-ui-story, doc-audit-sample, each with scripted owner answers so the run goes past every gate; graders on order (repro red before diagnosis; review before final verification; final green) and outcomes; the iteration-2 case fixes (A feature assertion 3, B pr-review count and phrase, new assertions for AC-25 and the loosened test) | 60 |
| T7 Review | none | [R-REV-01] over `ecab330..HEAD` | 45 |
| T8 Evals | workspace `<Vault>/metrics/evals/skill-creator/v04-workspace/` | iteration 3: all cases, v0.4 vs v0.3; iterations 4 and 5: failing cases, v0.4 only; stop at 100 % | 180 |
| T9 Close | commits, install, report | full suite green; installed skills in sync | 20 |

**Waves:**
1. T1 and T2 in parallel.
2. T3, T4 and T5 in parallel.
3. T6, then T7.
4. T8, with fixes between iterations.
5. T9.

## 6. Log

| When | Slice | Result |
|---|---|---|
| 2026-11-06 | plan | approved |
| 2026-11-06 | T1-T6 | done (workflow, 12 agents); T2 fixture verified: unit and smoke green, B1 and B2 red |
| 2026-11-06 | T7 review | round 1: 4 High, 6 Medium; round 2: 1 High, 4 Medium; round 3: 0 High, 2 Medium; all fixed. review: 3/5, 0 Critical or High open |
| 2026-11-06 | commits | `791d77b` knowledge-entry example (it matched a registered entry id, so the term hook blocked every commit), `c789ada` playbooks v0.4, `3090280` fixtures; 247 tests pass; 5 skills installed and in sync |
| 2026-11-06 | T8 iteration 3 | 10 cases × 2 versions. v0.4 61/75 (81 %), v0.3 44/75 (59 %); tokens +13 %. Per case (v0.4/v0.3): A bug 6/8 vs 5/8, A feature 6/7 vs 4/7, A pr-feedback 6/7 vs 5/7, A pr-review 6/8 vs 7/8, B feature 6/7 vs 5/7, B pr-review 6/7 vs 6/7, fx bug-api 6/8 vs 2/8, fx bug-ui 7/8 vs 3/8, fx doc-audit 6/7 vs 5/7, fx feature 6/8 vs 2/8. Every v0.4 miss traced to skill text (labels outside Facts, C failing ship gates, handoff order, grouped AC reference) or to the assertion; fixes in §7 |
| 2026-11-07 | fixes v0.4.1 | 2 agents (bug/feature/doc-audit; shared/PR/ledger/graders), commit `4e7b22c`, 250 tests pass |
| 2026-11-07 | T8 iteration 4 | v0.4.1 only, 10 cases: 64/75 (85 %), 2.2 M tokens; 100 % on doc-audit and A pr-feedback; remaining misses are label slots in templates and two diagnosis rules (bug A). Runs hit the 5 h account limit once and were resumed |
| 2026-11-07 | fixes v0.4.2 | commit `83f3d50` (labels, diagnosis rules, ledger ids, descriptions without tags), auto-installed by the post-commit hook |
| 2026-11-07 | T8 iteration 5 (last, owner cap of 3) | v0.4.2, 10 cases: 61/75 (81 %), 2.1 M tokens; B feature 7/7; doc-audit fell to 4/7 (a new commit choice marked recommended led to commits; assertion issues). Graders grew stricter (label must match the cited record). Remaining misses: labels the run forgets on free-text lines (the count was a manual read) and three assertion wordings |
| 2026-11-07 | final fixes v0.4.3 (no further eval) | mechanical label check `checks.mjs labels` run at every sheet gate and on the final message (it flags exactly the lines graders named in iteration 5); deviation lines carry ids; absence facts cite E-<gate>-outward; shared final-message template; done vs partial; like-with-like time; doc-audit commit recommends leaving fixes uncommitted; graders fixed; 279 tests pass |

## 7. Iteration 3 findings → iteration 4 fixes (collected while runs finish)

The cause of each item was traced to the skill text by its grader or a run report.
1. **Labels outside the Facts block:**
   - the "Defaults taken and deviations" line, the "Outside the project" line (label at the end of the line), the scope line and the closing or final message all carry labels;
   - templates hardcode no evidence ID that no step writes (pr-feedback E-S0.3);
   - the feedback-sheet header contradicts contract §7;
   - doc-audit step 10 and its Finish step never ask for labels in the closing message.
2. **Ship gate:** an outward item answered C is an answer. G5 (bug), G4.4 (feature) and the PR playbooks' ship gates pass when every item has an answer and every A or B ran. A C goes to Next, not to a gate fail.
3. **ledger validate gate honesty:** a pass whose evidence names an absent file in a negative statement ("no design-inventory.md: none") is not a missing-evidence error. Gates cite only files that exist; prose explains absence.
4. **Sheet location:** `outward.md` §2 ("the sheet is ship/sheet.md") contradicts pr-review `review-sheet.md`. One rule: each playbook names its sheet file, and outward.md points to it. Add Base, Time and Not done lines to the review sheet as outward.md §3 requires.
5. **Baseline tree:** remove untracked reproduction specs from the detached base tree, after copying them to evidence, before the full-suite baseline runs there.
6. **doc-audit coverage:** every failed judgment check maps to a sheet item (or to an explicit "no fix" row) before G3.1 passes.
7. **Estimates:** estimating.md gets a small single-repository / local-environment row. `stop_at_min` is counted from the go-ahead answer, against the go-ahead estimate.
8. **Handoff sheet:** an item 0 slot for a merged-subject route.
9. **Forced-condition tests:** a forced-condition reproduction that is not e2e (a jest or node test) lives untracked beside the code under test, or in the folder a `repro_unit` binding names. reproduction.md says which, and the regression it becomes is tracked after the go-ahead.
10. **Learnings in evals:** under an eval override, G-LEARN writes candidates to `<run>/learning-inbox.md`. Contract §10 says so.
11. **Proxied output:** a gate that needs a failure message (the red-run reason) reads it through the proxy passthrough with a reporter that prints test names.
12. **AC verification:** an AC row cites a test that actually reaches the state it names; a test that only renders the final state does not prove "loading".

## 8. Iteration 5 fix list (open)

1. Placeholders in SKILL.md descriptions: the Agent Skills spec forbids XML-like tags, and the 005 pre-commit hook will block them. Write them in words: bug-resolution, pr-feedback, pr-review.
2. `run-contract.md` (150 lines) gets a short table of contents.
3. Plus the skill-text causes the iteration-4 graders name.
