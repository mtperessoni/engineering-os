# Plan 089: conformance

Course = the owner's lesson on agents and harnesses, v5 of 2026-12-12 (a text export outside the repository); module titles as in the export. Every row cites the file it rests on. This is v3 of the plan: the rows for the removed S3 and for the closed decisions are at the end.

## Slices and decisions

| Item | (a) Course module or principle | (b) Core standard | (c) Owner decision or memory | (d) Tension and resolution |
|---|---|---|---|---|
| S0 derive now | "Artefatos e memória" (durable state outside the agent; transcripts disappear); "Evals" (record transcripts, cost and time) | EDD §8 Records (digests outlive transcripts); plan 083 Step 0 | "transcript cleanup" (never copy a conversation); "maintenance is manual only" | The course says keep the record; the memory forbids copies. A derive distils numbers and copies no conversation, and it runs by hand once |
| S1 rubric v3, knowledge note | "O harness": suggest vs impose, keep the enforced set small. "Artefatos e memória": check notes against the record, a wrong note causes repeated failures. "O ciclo de melhoria": read transcripts, distrust your measurement | EDD §4 and §5 (one criterion per verdict, `unknown` allowed), §7 (a label records its rubric version); outcome-contract §1 (a prose-only limit says so) | H2 (the run audit reads what happened instead); plan 087 S1 and "Next audit" (its test-integrity row waits for this bump, after plan 086); plan 060 D3 (inbox archived); "prefer lean tooling" (rule plus read-only audit) | The course says "a line reinforced and still ignored belongs to enforcement"; H2 and the memory say these limits have legitimate exceptions. Resolution: count breaches first (J9 from plan 086, J10 test integrity from plan 087, one bump), enforce nothing; knowledge fixes stay in the project (R-PROJ-01, "project-scoped rigor") |
| S2 no-ledger rows | "O harness" layer 6, observability: logs and transcripts to read later | EDD §8 step 1 (collect every run of the period); field-metrics §1 (parsed from artifacts runs already produce); EFF-19 | "run records balance" (no record unless it answers what happened, the proof or what to improve); "prefer lean tooling" | The wish for "auditable artifacts" against EFF-19. Resolution: read the existing digests, only invoked entries, session totals labelled as such; no ledger |
| S4 harder traps | "Evals": a near-100% eval has saturated; test what it should and should not do. "O ciclo de melhoria": change one thing, measure again, remove what no longer helps | EDD §6 Saturation (harder cases from the latest audit's categories); outcome-contract §6 (a playbook that does not beat no skill is cut back), §7 (proof bars and hard limits are not deletion candidates) | "review cost accepted" (pr-review's eval not rerun or trimmed for cost); "deliver everything" (a retirement stays an owner sheet item) | A tie could mean "delete the text" or "the key is easy". Resolution: harden from field categories first, two arms (current text, none), a margin of 1 point of the mean over 3 trials; retire a still-tied case to a regression-only guard on the owner's sheet; never offer proof-bar text |
| D1 order with plan 086 | "Ciclo de melhoria": one change at a time, measure on the same tasks | working-defaults §1 (slices; stops); EDD §2 step 5 (gate on the same arms) | "concurrent sessions in a shared tree" | Two plans edit the same files; the owner decides the order |
| D2 digest rows | "O harness" observability | EDD §8; `evals/run-audit/README.md` Open (plan 040 Q3) | "run records balance"; "prefer lean tooling" | None beyond S2 |
| D3 ticket-tester eval | "Evals": several trials, a no-skill comparison, cost beside the score | outcome-contract §6 (against no skill, three trials); EDD §6 (a suite runs when a change touches its text) | "review cost accepted" (cost is accepted where it buys quality, not by default) | A never-run case is a gap, but a standalone run with no text change measures nothing new (plan 086 chose not to run it for cost). Resolution: run it at the next change |
| D4 derive edge case | "Evals": distrust the measurement; "Artefatos e memória": a wrong record causes repeated failures | R-SCOPE-03 (each defect is the smallest fix with its test); R-TEST-03 | "prefer lean tooling" (code only to fix a tool that lies or a real bug); "run records balance" | A probable defect with a realistic trigger (open runs answered after their first transcript expires); the fix needs a design, so the sheet recommends A with the constraint and settles the design at the slice's start |

## Closed by earlier decisions (not asked again)

| Item | Why closed |
|---|---|
| S3 success-measure READMEs for eight playbooks | Built by plan 086 S5 on its branch (15 of 15, with a structure test) |
| Housekeeping's hand deletes | Plan 086 D5: C4 and C6 through `prune.mjs`, owner yes; C1 to C3 stay prose by the owner's standing rule "transcript cleanup" |
| New enforcement for prose-only limits | Plan 086 principle 4; H2 (declined, trigger "a run breaks one of them", not shown met for the headed-browser part: 0 headed launches in 56 transcripts, probable, plan 087 measure/s0.md); memory "prefer lean tooling"; J9 and J10 count breaches |

## Findings that did not hold or changed (assessment F1 to F10)

- **F1, reshaped to a derive plus a possible edge case.** Plan 083 S1 built findings 1 and 6 on 2026-12-11 (`changes/083-run-quality-and-cost/plan.md` lines 164-170) and the case `metric-misreads-the-run` holds them. Coverage now: `core` 55 of 55, `refusals` 55 of 55, `phase_cost` 53 of 55 (the two without are a pr-review and a run-audit run). The earlier "27 of 46" and "45 of 46" no longer hold.
- **F2, closed on the branch except three items.** The branch has the READMEs and minimal cases; open are ticket-tester's never-run case, pr-review's k=2 eval and the three cases whose no-skill arm ties (23/24 and 21/21 on bug, 23/24 on feature ship-verdict).
- **F3, reshaped.** 10 owner pass/fail labels exist, all M1 at rubric 2 (8 fail, 2 pass); the 11 r4 lines are category labels with no rubric field. "21 labels in two versions" was wrong.
- **F4, dropped.** All five 2026-12-11 drafts are in a suite.
- **F5, held, count updated, now owned by plan 086.** 57 of 84 at `main` (56 before an e2e-kit edit was committed in 831ce4c): 18 name a partial mechanism, 39 are pure prose.
- **F6, reshaped.** No new ledgers. The first draft's invocation volumes counted `via: read` entries (file reads, mostly by subagents) and are removed; owner turns and tokens are session totals.
- **F7, reshaped.** The inbox is archived (plan 060 D3) and loaded by no run; lessons stopped with plan 056 D2. The live risk is loaded project knowledge; `knowledge-lifecycle.md` lines 45 and 49 are stale (the weekly triage of cards and auto-memory, lines 6, 32, 52, 73 and `governance.md:76`, is the owner's governance question, out of scope).
- **F8, dropped** (one owner; the measure is the README success sentence). **F9, dropped** (outcome-contract §7, H5, EDD §5 and §2 step 5). **F10, confirmed and kept.**
- **Found while checking.** The `writeRunLine` edge case (D4); the plan number 088 was taken twice (resolved: the headless plan is 090); the 2026-12-11 practice-watch Decisions table is still "open" for rows plan 087 settled (reported, not edited); an unmerged branch of 236 files that overlaps v1 (review 1, High).

## Checks run

All read-only except the plan files. By the first draft's author (Opus 5.5, high) and the main session; review 1 by an independent reviewer.

| Check | Result |
|---|---|
| `wc -l playbooks/*/SKILL.md`; description loop; grep for capitalised emphasis | 63 to 135 lines; 15 of 15 "Use when" and "Do not use when"; 0 emphasis words |
| `ls evals` per playbook, on `main` and on `plan-086-skill-conformance` | `main`: no README for 8 playbooks; branch: READMEs 15 of 15, J9 at `judge-rubric.md:35`, housekeeping C4 and C6 through `prune.mjs` |
| Read `evals/regression/INDEX.md` and `metric-misreads-the-run/case.yaml` | 11 cases; draft 1 is the named source, draft 6 appears in the expected outcome |
| RESULTS of bug-resolution and feature-development (2026-12-11, and 2026-12-12 on the branch) | No-skill arm 23/24, 21/21, 23/24; the branch's round has no no-skill arm |
| Node over the Vault's `metrics/runs/2026-1[12].jsonl` | 55 runs since 2026-11-19, derived 2026-12-11; `core` 55, `refusals` 55, `phase_cost` 53 |
| Read `collect.mjs` 964-983 | `writeRunLine`: the `partial` guard compares a transcript count |
| Node over both `labels.jsonl` | 10 M1 labels at rubric 2 (8 fail, 2 pass); 11 r4 lines with no rubric |
| awk over `## Hard limits` (working tree, then `HEAD` via `git show`) | First count 56 of 84 at `HEAD` and 57 in the working tree; after 831ce4c both are 57 (re-counted by review 3); 18 partial, 39 pure |
| grep of every digest's `via:` | `tool` 402, `command` 271, `read` 193; a plan-053 digest shows `read` entries by an agent and session-level `owner_turns` and `tokens` |
| Count of `test(`/`it(` in `scan.test.mjs`, `runner.test.mjs`, `prune.test.mjs` | 48, 51, 12 |
| Read plans 083, 087, 060 (D3), 085 head, 086 (branch), practice-watch 2026-12-09 and 2026-12-11 | As cited |
| `git status --short`, `git log`, `ls changes` (re-run for v3) | The other session's edits are committed (831ce4c); the e2e folder is `088-e2e-speed-from-research`, the headless plan is 090; only the 089 folder is untracked |
| Plan 087 (`S1`, `Next audit`, Log), `git log` of `judge-rubric.md`, the branch's `judge-rubric.md:35` | J4's clause added (536a82f) and reverted (831ce4c); the test-integrity row waits for the next version bump; J9 is on the branch at version 2 |
| Branch plan 086, Outcome row 3 | ticket-tester's `verdict` case "was not run" (4 to 9 M tokens a trial) |
| grep `-i weekly` in `knowledge-lifecycle.md` | Lines 32, 45, 49, 52 (and the scan's own at 58 and 73) |
| Vault run lines of project `a`, open runs by start date | 14 of 20 open runs active or waiting; 9 started 2026-11-19 to 2026-11-26 (review 2, probable) |
| Course: modules 7 to 11 and the pocket card of v5; grep of v4 | The 12-box checklist is in neither text export |
| `node tools/doc-audit/check.mjs` on the two plan files | 0 errors, 0 warnings in these files |
