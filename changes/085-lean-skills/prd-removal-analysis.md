# PRD layer removal: what breaks, what is lost

Read-only analysis of Core at 208d949 (2026-12-11). Scope: `docs/prd/` (79 files, 55,474 words), `docs/standards/playbook-prd.md`, `tools/prd/`. Out of scope: `playbooks/product` and its product-PRD templates. Labels: confirmed = seen in the file; probable = inferred from a search that found no counterpart.

## 1. Breakage list (files outside `docs/prd/`)

Searched the whole repository except `.git` for `docs/prd`, `tools/prd`, `playbook-prd`, relative `prd/` links, `../prd/build.mjs` imports and PRD rule IDs (`RUN-|BUG-|FEAT-|REV-|FB-|DOC-|TT-|AUD-<area>-<nn>`).

### Hard breaks (fail on removal)

| # | File:line | Kind | What breaks | Label |
|---|---|---|---|---|
| 1 | `tools/product-html/render.mjs:6` | script import | `import { esc, ICONS } from '../prd/build.mjs'`: `/product-html` and `render.test.mjs`, `cli.test.mjs` fail if `tools/prd/` goes | confirmed |
| 2 | `tools/product-html/parse.mjs:6` | script import | `import { splitRow, isTableSep } from '../prd/build.mjs'`: same; `parse.test.mjs` fails | confirmed |
| 3 | `tools/run-state/layout.test.mjs:16, 23-46` | test | reads `docs/prd/_shared/run-artifacts.md` and parses its `## Layout` block as the source of truth for `CORE_FILES`, `ROLE_DIRS`, `ROLE_FILES`; ENOENT. Re-point to `playbooks/_shared/run-contract.md` §4 (line 70, Layout prose) or §4e, or inline the list | confirmed |
| 4 | `tools/playbooks/no-size-skip.test.mjs:48-52` | test | `sizeGates(['docs/prd', 'docs/standards'])` calls `readdirSync` on `docs/prd`: ENOENT. Drop `docs/prd` from the list (and the comment at :48-49) | confirmed |
| 5 | `tools/eval/retrieval.test.mjs:~150, 154` | test | asserts every `--expect`/`--alt` path of each retrieval case exists (c07, c08 expect `docs/prd/...`), and that one case covers the area `docs/prd` | confirmed |
| 6 | `evals/retrieval/c07-bug-final-verification/case.yaml:5,7`; `graders/01-found.md:3,6` | eval data | `--expect docs/prd/bug-resolution/phases/6-final-verification.md`; the alt `playbooks/bug-resolution/references/phases/p6-verify.md` exists, so promote it to `--expect` | confirmed |
| 7 | `evals/retrieval/c08-review-fresh-refuter/case.yaml:5,7`; `graders/01-found.md:3,6` | eval data | `--expect docs/prd/pr-review/phases/5-refute-and-verdict.md`; alt `playbooks/pr-review/references/phases/p1-p3-find-refute.md` exists | confirmed |

`tools/eval/retrieval.test.mjs:39,42-43` use `docs/prd/...` only as grader fixture strings over a fake transcript: they keep passing (confirmed). `tools/prd/build.test.mjs` goes with `tools/prd/`.

### Dead links and index rows (caught by `tools/doc-audit/check.mjs` when the file is next staged; the pre-commit hook blocks on link errors)

| # | File:line | Kind | Label |
|---|---|---|---|
| 8 | `docs/INDEX.md:25` | index row → `prd/INDEX.md` | confirmed |
| 9 | `docs/standards/INDEX.md:9` | index row → `playbook-prd.md` (its "also which artifact…" half points at §7, see below) | confirmed |
| 10 | `evals/retrieval/INDEX.md:30-31` | index rows naming the c07/c08 expected PRD files, area "prd phases" | confirmed |
| 11 | `playbooks/product/references/product-docs.md:3` | prose: "Not for playbook PRDs under `docs/prd/` (Core's `docs/standards/playbook-prd.md` keeps that)"; installed into other repos, so the clause just goes | confirmed |

### Prose and runtime citations of PRD rule IDs (nothing fails; the ID stops resolving)

| # | File:line | Kind | Label |
|---|---|---|---|
| 12 | `playbooks/_shared/dod.md:45` (RUN-ART-14), `:57` (RUN-ART-02) | runtime prose | confirmed |
| 13 | `playbooks/ticket-tester/references/phases/p1-plan.md:15`, `references/test-plan.md:69` (RUN-SAFE-05) | runtime prose | confirmed |
| 14 | `tools/run-state/layout.mjs:1` (path in comment), `:37-65` (error messages cite RUN-ART-01/02/04/05) | script comment + messages the agent reads | confirmed |
| 15 | `tools/run-state/audit.mjs:11, 24, 98, 101, 123, 129` (RUN-ART-02, -15) | script comments + messages | confirmed |
| 16 | `tools/run-state/ledger.mjs:1121` (RUN-ART-01/04/05) | script comment | confirmed |
| 17 | `tools/run-state/audit.test.mjs:117,125,136,346,355`; `layout.test.mjs:1,59-120`; `ledger.test.mjs:633,649,656` | test names and asserted message text | confirmed (they pass; renaming the messages means editing these asserts) |
| 18 | `docs/decisions/ADR-0014-autonomous-bug-runs.md:7` (RUN-GATE-05) | ADR prose (dated, never edited: leave) | confirmed |
| 19 | `playbooks/ticket-tester/SKILL.md:11` `eos-origin` "Built from the ticket-tester PRD" | history prose, no path | confirmed |
| 20 | `rules/index.md:68,78` R-DEL-06 "in a project with a PRD the commit also updates the PRD row" | rule prose; reads as product PRDs, so unaffected | probable |

### Not broken

- `tools/doc-audit/check.mjs`: no PRD reference (confirmed). `check.test.mjs:571,588,590` use `docs/prd/x/README.md` as a temp-fixture path; it passes after removal (confirmed).
- `hooks/` (pre-commit, commit-msg, post-*), `tools/hooks/`, `tools/install-skill.mjs`, `.claude/`, root `README.md`, root `INDEX.md`, `agents/`: no PRD reference (confirmed). `.gitignore:1` `local/` covers `local/prd-site` (harmless).
- History records under `changes/` (008, 009, 010, 012, 017, 019, 023, 040, 053, 062, 070, 076, 078, 085) and `evals/retrieval/results/2026-12-02.md:24-25`: dated records, leave as they are.

### Counts by kind

| Kind | Count |
|---|---|
| Script import (hard) | 2 (product-html render, parse) |
| Test (hard) | 3 (layout, no-size-skip, retrieval) |
| Eval data (hard, via the retrieval test) | 2 cases (c07, c08), 4 files |
| Index row / doc link | 4 (docs/INDEX, standards/INDEX, retrieval/INDEX, product-docs prose link) |
| Runtime prose citing RUN-* IDs | 3 files (dod.md, ticket-tester p1-plan.md, test-plan.md) |
| Tool comments/messages citing RUN-ART IDs | 3 scripts + 3 test files |
| ADR / history prose | 2 (ADR-0014, ticket-tester eos-origin); `changes/` records not counted |
| Hooks | 0 |

### `docs/standards/playbook-prd.md` §7 is not about playbook PRDs

§7 "Which artifact for which work" (rule diff as the unit of change; artifact per work size; "new playbook: proposed rule rows per journey step confirmed by the owner, the only document before code"; the 15 % docs brake; the drift measure) is referenced by `docs/standards/INDEX.md:9`. Its product half lives in `playbooks/product/references/product-docs.md` §4 (brake included). For Core's own work, R-SCOPE-01 / R-DEL-05 cover the artifact choice; what is lost is the 15 % brake and "new playbook: rule rows before code" for Core (b; move a line to `docs/standards/playbook-authoring/` if wanted) (probable).

## 2. Unique content per playbook

Method: read README, metrics, cases, open-questions, routing of each folder; searched `playbooks/<name>/`, `playbooks/_shared/`, `evals/`, `docs/standards/` for each case row, goal and non-goal. Every PRD rule names its "Implemented in", and of about 60 case rows spot-checked across bug-resolution, doc-audit, pr-review and ticket-tester every one had a counterpart in the skill text (examples: intermittent k/N `bug-resolution/references/reproduction.md:26`; patch file "every finding probable" `pr-review/references/phases/s0-start.md:11`; DOC-FIN-03 shared-tree path `doc-audit/references/phases/finish.md:10`; open feature run `ticket-tester/references/phases/s0-start.md:7`). What is unique is metrics, eval coverage, baselines, open questions, problem evidence and example asks.

### bug-resolution

(a) none found (confirmed for the 30 case rows and 5 entry variants spot-checked; probable for the rest).

(b):
1. `README.md:7` problem evidence: where the 6 turns went (re-asking test users, flags, tenants; "what is left?"; wrong base or layer).
2. `metrics.md:15-26` field metrics list (owner turns, wall minutes, first human gate and minutes to it, valid stop rate, confirmed share, knowledge hits), computed by `tools/run-state/kpi.mjs`.
3. `metrics.md:28-41` eval coverage map: two shelf cases × graders and what each grader checks (graders exist in `evals/fixtures/shelf-app/cases/bug-*/graders/`; the map does not).
4. `metrics.md:43-45` not covered by any eval: G-REPRO and the static path, G-HANDOFF, verify-only item 0, security route, item 7 open candidate, review fix editing the regression test, ticket changed before ship, no UI runner.
5. `open-questions.md:10` no success target set.
6. `open-questions.md:12` which measure the playbook optimises (left pings and env re-asks are 0 in the median, the design trace counts ~15 and ~28).
7. `open-questions.md:13` static path has no eval (overlaps 4).
8. `routing.md:9-13` five example asks (three in Portuguese): trigger-eval material; the description holds two.

(c): `metrics.md:13` "59 / 15 active minutes" (no longer in `_shared/estimating.md`, which now starts from the field median); rule-ID columns of `metrics.md`; `open-questions.md:9` G3 gap; `:11` item 4 silent A (superseded by `assets/go-ahead.md:38`); `:19-22` B-GAP-7/9/10/14 (canonical in `docs/designs/bug-resolution/gaps.md`); `:26` design overlap note; README flow, journey, hyper mode and dependencies (restate SKILL phase table, `_shared/hyper.md`, `eos-bindings`). Count 7.

### doc-audit

(a):
1. `phases/0-start.md:25` DOC-S0-02, restated `metrics.md:7`: the estimate starts at about 1 minute per document for triage and 4 per document read, plus fixes. Not in `playbooks/doc-audit/` nor `_shared/estimating.md` (which says "give each phase its own starting value" with no number for an audit). Know-how for the scope line (probable; low stakes).

(b):
1. `metrics.md:7` plan 004 iteration 4 scored 100 % on the case.
2. `metrics.md:11` field metrics: counts by check before and after, per-document scores, compared across audits of one scope.
3. `metrics.md:13-25` eval coverage map (graders exist in `evals/fixtures/doc-sample/cases/doc-audit-sample/graders/`).
4. `metrics.md:29` not covered: term check fail-closed, a false positive answered D, today vs proposed, scope too large, checker cannot run, fixes beyond one slice, another session's change.
5. `open-questions.md:11` the per-document estimate never recalibrated.
6. `open-questions.md:12` commit asymmetry: shared rule or not.
7. `routing.md:9-12` example asks.

(c): `open-questions.md:9` dup-sentence check vs PRD layout, `:10` J-06 on PRDs (both moot once PRDs leave `docs/`); rule-ID columns. Count 3. Problem evidence and the scope table are in `eos-origin` and `references/phases/s0-start.md:14` (counterparts).

### pr-review

(a) none found (confirmed for the 33 case rows spot-checked).

(b):
1. `README.md:7` problem: 36 of 106 sessions in 30 days; the failure list behind the playbook.
2. `metrics.md:11` field metrics: per-round counts by severity, round result, finding fingerprints → convergence.
3. `metrics.md:13-16` what evaluated it so far (v0.3 pilot on a 310-file PR; plan 004 iterations 2-5).
4. `metrics.md:18-22` no end-to-end pr-review fixture case; the five behaviours most worth a first one (local diff integrity, cited open-thread point still counted, fresh refuter dropping a wrong High, range rule on a carried-in PR, nothing posted on all-C). `evals/review/` grades the review brief and standard on planted defects, not the playbook.
5. `routing.md:9-13` example asks.

(c): `metrics.md:7` 11 min/PR base (gone from estimating.md); `open-questions.md:9` G3.1 type; `:10` merged default (now stated with its reason in `references/phases/s0-start.md:12`); `:11` budget from scope line (matches run-contract §6a now); `:12` fresh reader for confirmed High (Done when 1 now consistent); `:13` duplicate of (b)4; `:17` design overlap. Count 7.

### ticket-tester

(a):
1. `README.md:30` non-goal: no load, performance or security testing unless a criterion names it. No counterpart found in `playbooks/ticket-tester/` or `_shared/qa.md` (probable). A "never" for the QA hunt.

(b):
1. `README.md:7` problem statement.
2. `metrics.md:7` first field run baseline (≈5 h, ≈2 h work, 217 calls, 43.1 M cache-read; work split) and the 0.3.0 targets (one question before P2, ≈1 h, ≈100 calls).
3. `metrics.md:15-22` field metrics with targets: owner turns 1, G-ASK rate, row coverage 100 %, false FAIL rate, escapes, wall minutes.
4. `metrics.md:26-36` seven proposed fixture cases; `evals/ticket-tester/verdict/` covers some outcomes (unmet criterion, design difference, regression) but not tt-no-design, tt-preexisting-red, tt-contradicting-test, tt-rule-boundary.
5. `metrics.md:40` not covered: merged PR, shared environment X-SAFETY, branch moving mid-run, implementer test green at base, new spec green at base, unreachable external service.
6. `open-questions.md:13` no baseline scan of standalone QA sessions.
7. `open-questions.md:20` accessibility as a default front-end check.
8. `routing.md:9-14` six example asks.

(c): `README.md:26` non-goal "fixing what fails" (superseded: the skill now fixes what the owner picks, `SKILL.md:4`); `README.md:28` "new requirements" (partly superseded by the QA hunt, `_shared/qa.md`); `open-questions.md:25-37` decided items 1-4, 6-8, 10, 13-15; `:17` item 9 shared method (done in `_shared/ac-verify.md`, `qa.md`, `design-parity.md`); `:19` item 11 pixel diff (superseded by parity by values); `:39-41` PRD review record; `routing.md:16` disable-model-invocation note; `cases.md:19` TT-P1-13 re-ask (superseded by `_shared/sheets.md:7` recommended-option rule). Count 8.

### feature-development (one page)

(a) none.
(b): `README.md:7` problem numbers (23 sessions, 7 turns, 73 min, 46.7 h/month; v0.4.3's 15.9k / 30k tokens); `README.md:49` tokens and minutes per run "set from the first eval run" (no target anywhere). Count 2.
Counterparts: load targets 6k / 8k in `tools/playbooks/budget.test.mjs:64` and `feature-development-skill.test.mjs:29`; flow eval in `evals/fixtures/shelf-app/cases/feature-title-search/` and `evals/feature-development/README.md`.
(c): `README.md:13-22` phase table ("at most 3 rounds", superseded by the review-brief cap); `README.md:38-40` why a skill (`docs/architecture/taxonomy.md`). Count 2.

### pr-feedback (one page)

(a) none.
(b): `README.md:7` field run numbers (12 of 106 sessions; 54 min, 44.5 M tokens, fixes done at minute 24); `README.md:35-38` cost targets (≤5 threads: 2 M tokens, 5 min; ≈18 threads on 2 PRs: 10 M, 15 min); `evals/pr-feedback/METRICS.md:38` reports cost with no target. Count 2.
Counterparts: quality metrics in `evals/pr-feedback/README.md` and `METRICS.md`.
(c): why a skill. Count 1.

### run-audit (one page)

(a) none (AUD-* rules found in `playbooks/run-audit/SKILL.md` Hard limits and Gotchas, `references/judge-rubric.md`, `references/phases/*`).
(b): `README.md:7` problem (16 runs unread, a monthly read that never ran, dry run found 3 invalid records and 2 unlabelled messages); `README.md:81-85` success metrics (findings picked and their cases red→green; judge TPR/TNR; the audit's minutes and tokens); `README.md:89` sessions with no run folder (plan 040 Q3). Count 3.
(c): `README.md:90` when judges become blocking (answered by `calibrate.mjs --final`, eval-driven-development §7). Count 1.
Note: AUD-P3-03 says the first read is built only on request; `SKILL.md` Done when still requires its answer line while Stops says "or skips" (a live inconsistency, not PRD-only content).

### `_shared/` (not a playbook; noted for completeness)

Its RUN-* rules are cited by runtime text and tool messages (breakage 12-17), and `run-artifacts.md` is the layout source of the layout test (breakage 3). The layout itself is also in `playbooks/_shared/run-contract.md` §4 and §4e (counterpart). Not itemised further.

### Totals

| | (a) | (b) | (c) |
|---|---|---|---|
| bug-resolution | 0 | 8 | 7 |
| doc-audit | 1 | 7 | 3 |
| pr-review | 0 | 5 | 7 |
| ticket-tester | 1 | 8 | 8 |
| feature-development | 0 | 2 | 2 |
| pr-feedback | 0 | 2 | 1 |
| run-audit | 0 | 3 | 1 |
| **Total** | **2** | **35** | **29** |

Plus one (b) outside the playbooks: `playbook-prd.md` §7's brake and "rule rows before a new playbook" for Core's own work.

## 3. Where success metrics would live

Target home: `evals/<name>/README.md` (or `METRICS.md` where the folder already uses it) per playbook; cross-playbook field metrics and bounds stay in `docs/standards/evaluation/field-metrics-and-reviews.md` §2, which already defines tokens per run, AC completion, first-pass acceptance, review rounds, tool errors, activation rate and gate bypass, and §1 the run line `tools/eval/collect.mjs` derives (owner turns, minutes, tokens). Owner turns and wall minutes per run come from `tools/run-state/kpi.mjs`.

| Playbook | Today outside the PRD | Holds the metrics? |
|---|---|---|
| bug-resolution | `evals/bug-resolution/` has no README (fidelity-judge, fixtures, rare-failure-repro); baseline row in generated `evals/baselines.md`; cases in `evals/fixtures/shelf-app/cases/` | No: needs `evals/bug-resolution/README.md` (field metrics, case map, not-covered list, target) |
| doc-audit | no `evals/doc-audit/`; case in `evals/fixtures/doc-sample/` | No: needs a README (new folder or beside the fixture) |
| pr-review | `evals/review/METRICS.md` grades the review brief/standard (recall, precision, traps) | Partly: quality yes, playbook field metrics and the end-to-end case gap no |
| ticket-tester | `evals/ticket-tester/README.md` (outcome eval `verdict/`) | Partly: eval yes; baseline, field metrics with targets, proposed cases no |
| feature-development | `evals/feature-development/README.md`, budget tests | Mostly: tokens/minutes target missing |
| pr-feedback | `evals/pr-feedback/README.md`, `METRICS.md` | Mostly: cost targets missing |
| run-audit | no `evals/run-audit/`; TPR/TNR in `tools/eval/calibrate.mjs` and eval-driven-development §7 | Partly: judge calibration yes; findings-to-green and audit cost no |
