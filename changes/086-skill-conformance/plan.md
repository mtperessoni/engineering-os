# Plan 086: every playbook to the standard it already states

Status: delivered on 2026-12-12 on branch `plan-086-skill-conformance` (worktree `C:/Projects/engineering-os-086`), not merged. The owner approved it ("sim pode implementar tudo") with D2, D4, D5 (C4 and C6 only) and D8 yes and D3, D6 and D7 no. Slices S1 to S13 done, S14 not built (D3 no), S15 (the field read at about 30 runs) waits for the cohort. Not met: Done when 3 for the playbooks without a phase eval (see Outcome) and the field rows of Done when 4. Size L ([R-DEL-05]).

**Reviews so far.**

| Review | Findings |
|---|---|
| Design review 1 (lightness, coupling, honesty; Opus, high) | 16 (0 Critical, 3 High). All taken into v2; see the Log |

**Request** (from the session that commissioned the audit): make the 15 playbooks conform to the repository's own skill standard and remove the anti-patterns the two-layer audit found, keeping skills light and goal- and limit-based.

## What this builds on

Plan 085 is delivered (tag `eos-085`). It gave every playbook the target shape, retired the PRD layer, split the rules into two tiers, made tools read runs, and cut `run-contract.md` from 41 to 16 KB. 086 does not redo any of that. It finishes what 085 left open, from 085's own records:
- the phase files of ticket-tester and pr-review were kept, "so renaming them is its own change" (`changes/085-lean-skills/cuts-S7a.md:39`);
- the static evaluation found the typical run "read about as much as before"; bug-resolution reading fell 28% (the 25% target held), feature-development 10% (it did not; "a further cut means cutting rules in shared files, which is its own delivery", `measure/static-eval.md`, plan 085 Log). 086 is that delivery;
- the `plan-scope` Q1 key fails in every arm "because the sheets ask too many questions", and two outcome keys do not discriminate (plan 085 Log, Evals).

## The target shape

Unchanged from plan 085: [`outcome-contract.md`](../../docs/standards/playbook-authoring/outcome-contract.md) §1 (goal and why, Done when, Hard limits, Gotchas, Stops, Know-how with conditions, Example), no step list unless the order validates, `SKILL.md` well under about 5,000 tokens, the success measure in `evals/<name>/README.md`, sizes reported, never failing. 086 adds no new rule to the standard; it brings the text and the measures into line with it.

## Why (evidence)

Every finding below was reopened at `f433e5a` and its line quoted; counts are confirmed, causes probable. Findings that did not hold are in "Not confirmed".

**Start load is still about twice the target for the four code-changing playbooks.** Words loaded before the first real action, `wc -w` over the file set defined in Step 0 (`SKILL.md`, every Know-how read whose condition is "when the run starts", and the reads the start necessarily triggers: `ledger.mjs --help` = 640, the estimate, `state.yaml` at run creation, redaction at the first capture). Bug-resolution recomputed to the word: 2,228 + contract 1,946 + `run-records` §4b 762 + `intake.md` 1,263 + `run-clock` 624 + `estimating` 551 + `redaction` 401 + `state.yaml` 476 + help 640 = 8,891. The other rows use the audit's sums over file sizes rechecked here. Target ([context-loading §1](../../docs/architecture/context-loading.md), L2): S0 load ≤ 6,000 tokens ≈ 4,500 words.

**The meter that should report this is blind** (new, confirmed). `tools/doc-audit/check.mjs` `s0-load` (lines 399-411) counts only paths written inside a `## S0` section, and `tools/playbooks/budget.test.mjs:66-69` leaves the Know-how row out of the start load. Since 085 moved the start reads into Know-how, both report `SKILL.md` alone, while EFF-38 (`efficiency.md:62`) says the test "reports the load".

**Duplication and stubs in the shared contract** (confirmed). `run-contract.md:33` lists ledger kinds and fields (123 words) that `ledger.mjs --help` prints at lines 18-28, and the two have drifted (the contract requires `summary` on a gate line; `--help` does not). `run-contract.md:50-64` are four stub sections (§1a, §2d, §4e, §6a) that only point elsewhere, and line 7 is a router read at start by bug and feature; ticket-tester `SKILL.md:94` sends the model through those stubs.

**Fixed templates, numbered steps and gate grammar** (confirmed).
- Sheet templates, as bullet lines every sheet fills: bug `assets/go-ahead.md` 16 (999 words), bug `assets/ship.md` 18 (836), pr-review `assets/review-sheet.md` 33 (1,532), ticket-tester `assets/final-sheet.md` 20 (1,042).
- Numbered steps the model follows: ticket-tester 0-31 in six files (`SKILL.md:91`: "The phase files hold the step IDs the ledger, the sheets and the cockpit use"), pr-review 1-20 in four files.
- Gate grammar strings (`G4 · evidence · pass: … · on fail: …`): 25 in 13 files (24 in the first count; the 3 `· check · pass:` strings in `doc-audit/references/method.md:29,58` and `run-audit/references/method.md:27` count too; the grammar's home is `_shared/gates.md:8`); the longest, `bug-resolution/references/go-ahead-to-finish.md:41`, is 262 words. Two text tests pin them by regex (`bug-resolution-skill.test.mjs:93`, `ticket-tester-skill.test.mjs:95`), against EFF-36.
- Label grammar: `_shared/sheets.md` §7 is 1,096 words, of which lines 18-25 set placement, grouping, nesting and ID-range rules per line.

**Contradictions across layers** (confirmed).
- `_shared/subagents.md:11` has the main thread wake "at most every 15 minutes … to append its time line and print the progress line ([R-PROG-01])"; `working-defaults.md` §1 says "there is no timed report between stops" and `rules/index.md:92` says R-PROG-01 has "no 15-minute report".
- ticket-tester `SKILL.md:93` reads contract §intro, §1, §2, §4 at start; `references/phases/s0-start.md:5` reads "intro and §1 now, §2 and §4 at step 3".
- `context-loading.md` §4 ("Each playbook step has a `Load:` line") and §6 item 3 ("phase files") describe the pre-085 shape.
- The 1.5× / `X-BUDGET` rule is restated in at least 14 places outside its home (9 in the first count; review added `go-ahead-to-finish.md:9`, `fix-to-green.md:28,40`, `fix-sheet.md:14`, `plan-sheet.md:14`, `product/SKILL.md:48`, `orchestration.md:64`), among them `ticket-tester/SKILL.md:55`, `pr-review/SKILL.md:53`, sheet templates and examples, `hyper.md:39`, `qa.md:27`, instead of citing working-defaults §1. Step 0 lists every hit and assigns it to S3 (SKILL and shared files) or S9 (sheet templates and examples).

**Structure gaps** (confirmed).
- 8 of 15 playbooks have no `evals/<name>/README.md`: alert-resolution, cron, housekeeping, pr-review, product, product-html, product-ticket, start-work. Five have no outcome case at all: alert-resolution, cron, housekeeping, start-work, run-audit.
- Hard limits whose line says "prose": 53 of 79 (housekeeping 5 of 6, feature-development 6 of 8, pr-feedback 5 of 5). The irreversible one: housekeeping `SKILL.md:32-33`, "the hand deletes of C1 to C4 and the C6 folders hold it by prose only".
- Gotchas without a standard origin tag: 6 (alert-resolution `SKILL.md:43-45` "(origin not recorded)", cron `:41`, product-html two non-standard tags `(2026-11-17)` and `(the renderer's guard)`).
- product-ticket runs a checker from `evals/` at run time (`SKILL.md:24`, `references/quality-gate.md:7`); the plugin build ships `tools/` and not `evals/` (`tools/plugin/build.mjs:21-28`), so the plugin copy names a file it does not have.
- 15 `debug.log` files written by headless Chromium (13 in the first count; review found the rest, `playbooks/alert-resolution/debug.log` among them), git-ignored (`.gitignore:5`), three of them inside folders the installer copies (`playbooks/_shared/`, `bug-resolution/assets/`, `bug-resolution/references/`): `tools/install-skill.mjs:78-88` copies `assets/`, `references/` and `_shared/` from disk, so they reach every installed skill and the plugin (by code reading; installed copies not inspected, probable).

## Principles

1. Plan 085's principles hold: prescribe outcome and limits, one home per fact, tools read runs, cut by class (restated, history, dead, default a model follows unaided, behaviour moved), report rather than block.
2. **A cut with no eval case behind it is restated, history or dead text only** (085 principle 5). That is why the eval coverage slices come before any behaviour cut.
3. **Move before you cut.** Detail a run may still need moves to a reference read on its condition; only restatements and dead text are deleted.
4. **No new hook, schedule or blocker; no new script** unless it routes an irreversible act through a guard that already exists and the owner says yes (D5). Where the audit proposed a new command, this plan moves the text instead (D7).
5. **Measure with the same file set before and after**, from the corrected meter (S2), and read the field from transcripts, not from the text.
6. **Untouched:** the proof bars P-AC, P-DESIGN, P-REGRESSION and their text; the owner stops; the safety rules R-OUT-01, R-GIT-01, R-OPS-01, R-SAFE-01, R-ACCT-01, R-PROJ-01, R-TEST-03, word for word; `_shared/review-standards.md` and the reviewer's effort; the safety refusals of `ledger.mjs`.
7. **Couplings move with the text.** A slice that changes a heading, an ID, a path or a gate string changes, in the same commit, every tool, test, eval grader and brief that reads it (listed per slice).
8. **Text tests are sorted, not just retargeted** (review finding 3). `tools/playbooks/*.test.mjs` holds about 800 `assert.match` and `includes` calls, many of which pin method (for example `ticket-tester-skill.test.mjs:90`, "a fix is green only when the whole ticket is re-proved"). In every slice that rewrites text a test pins, each touched assertion is classed in the commit message as a safety or structure guard (kept, re-pointed to the new text, [R-TEST-03] forbids loosening it) or a method pin (deleted, [outcome-contract §6](../../docs/standards/playbook-authoring/outcome-contract.md#6-how-a-playbook-is-tested)); a guard is never deleted to get green.

## Decisions for the owner

| # | Decision | Recommendation | On yes / on no | Slices |
|---|---|---|---|---|
| D1 | **Taken by the plan, not an owner call** (review finding 12): the 15 git-ignored `debug.log` files are regenerable Chromium output; S1 deletes them and makes `install-skill.mjs expected()` skip `debug.log`. Tell me if you want the logs kept | n/a | n/a | S1 |
| D2 | **A light depth for size S** (working-defaults §1): the main thread writes `report.md` inline instead of a closer subagent, no `E-Finish-snap` unless a sheet cites time, G-LEARN folded into the run note. Proof bars, go-ahead and ship stops, `side_effect` lines and `ledger.mjs validate` unchanged. pr-feedback's "a heavy process posts nothing" (`SKILL.md:46`) is the model | Yes, last, measured | Yes: S13. No: `dod.md` §1 stays as it is | S13 |
| D3 | **Re-key evidence IDs** (`E-S17`, `E-P1.7`, `E-S0.6-estimate`) to outcome names. They are read by tools: `checks.mjs:322` and `verify.mjs:625-634` open `evidence/E-S17.md`, `ledger.mjs:1258` keys snapshots on `E-S5`, plus cockpit tests, `tools/eval/collect.test.mjs` and the shelf-app graders | No for now: the numbered steps go (S11), the IDs stay as opaque record names listed in one table per playbook | Yes: S14 (tools accept old and new names, `legacy-steps.json` extended). No: S14 dropped. **What stays on No:** bug-resolution keeps `E-S13` to `E-S20` as names of records for steps that no longer exist (the table says which outcome each holds), and the sheets that cite them are re-pointed to those names in S9. The field read reopens D3 if runs misread a name | S11, S14 |
| D4 | **Label grammar.** R-EVID-01 and "every fact line carries its label" stay (085's must-survive list names evidence labels). Cut `sheets.md` §7's placement, grouping, nesting and ID-range rules to about 150 words; the append's `label:` lines stay a report, without the instruction to fix each by an Edit | Yes | Yes: S10. No: §7 unchanged | S10 |
| D5 | **Housekeeping's hand deletes of the Vault and temp classes through `prune.mjs`.** Add C4 (old scratchpads and browser output folders) and the C6 folders as classes of the existing tool, so its snapshot refusal and recheck hold them. No new hook or schedule. **Not C1 to C3** (the harness's own transcripts, project folders and rewind checkpoints): your standing rule is that Claude's `cleanupPeriodDays` cleans those and no separate prune is built for them (memory `transcript-cleanup`, confirmed against `housekeeping/SKILL.md:83-85`). Their prose-only lines stay, named in the eval README and the run-audit row; C5 (lowering `cleanupPeriodDays`) remains the way to shrink them | Yes, for C4 and C6 only | Yes: S12 as scoped. No: all of C1-C4 and C6 stay prose, listed in the eval README and the run-audit row | S12 |
| D6 | **Go below about 6.5k words** for bug and feature by reading `run-records` §4b on the first append instead of at start, which reverses a fix the owner approved after 085's static evaluation | No: report the figure, revisit after the field read | Yes: added to S7 with its eval arm | S7 |
| D7 | **Tool features the audit proposed and this plan does not take:** a no-run mode for `verify.mjs` (pr-feedback, product), `log.mjs brief --open-runs`, `cron.mjs template`, `log.mjs digested` | No: the text moves to a reference instead (owner preference: derive first, no new scripts) | Yes: each becomes its own small delivery after 086 | none |
| D8 | **Eval spend.** Write minimal outcome cases for the five playbooks with none, and run three arms at k=3 only on slices that cut behaviour (S6, S7, S8, S9, S10, S11, S13) | Yes | No: those playbooks' cuts stay restated and dead text only | S5b, all |
| D9 | **Taken by the plan, not an owner call** (review finding 5; you already retired "the 15-minute report" in plan 085 D5, `rules/index.md:108`): the subagent wait keeps its wake as the budget and stall monitor, and the printed progress line goes in every run | n/a | n/a | S3 |

## Targets

Static targets are read from the repository with the Step 0 file set; field targets from the `eos-086` cohort against `eos-085`, at about 30 runs. Every size is a reported target, never a failing check. The only gates are the proof bars at each slice's HEAD, the eval guard (a cut that lowers an outcome is reverted) and the structure checks named in each "Done when".

**Start load, words before the first real action** (baseline confirmed for bug-resolution, the audit's sums for the rest; after: probable until S2's meter measures it)

| Playbook | Baseline | Target | What moves |
|---|---|---|---|
| bug-resolution | 8,891 | about 7,300 (design review 1 doubted the `run-clock` move; Step 0 re-read it: `SKILL.md:112` also reads it "when you write the estimate", and the scope line writes one at the start, so the clause must name the go-ahead's estimate for the move to save its 624 words) | contract router and kinds list, `run-clock` to the first waiting gate and the go-ahead estimate, `state.yaml` to a hand rewrite, SKILL cuts |
| feature-development | 7,792 | about 6,300 | as bug |
| pr-review (GitHub) | 7,796 | about 5,750 | as bug, plus host §4 Writes before the first write |
| ticket-tester (to the plan dispatch) | 7,758 (S0 4,012) | about 6,400 (S0 about 3,400) | as bug, start reads in one place |
| doc-audit | 5,706 (Step 0; 6,330 if `run-clock.md` counts, which its §9 table points to) | about 4,450 (§9 alone gives about 5,186; it also needs the other S7 cuts) | contract §9 table out of the start, kinds list, `state.yaml`, `run-clock` |
| run-audit | 4,378 | about 3,650 | kinds list, `state.yaml`, `estimating` by section |
| pr-feedback | 3,916 | about 3,200 | host §4 Writes before the first write |
| e2e-kit | 3,372 | about 3,180 | architecture preamble to its reference |
| product | 3,021 | about 2,050 | `product-docs.md` §5-§6 at start, the rest when writing |
| the other six | 599 to 2,091 | unchanged | already under target |

**Other static targets**

| Metric | Baseline | Target | Kind |
|---|---|---|---|
| Sheet template bullet lines (bug go-ahead, bug ship, review sheet, tester final) | 16, 18, 33, 20 | the decision items and the facts each rests on; the rest in `report.md` | reported |
| Numbered steps the model follows (ticket-tester, pr-review) | 32, 20 | 0 outside narrow-bridge lists with a Re-entry line | reported |
| Phase files | 10 | 0 | reported |
| Gate grammar strings (`· pass:`) | 25 in 13 files, plus the grammar's home `_shared/gates.md:8` | 0: each gate is one outcome sentence and the check that grades it | reported |
| Text tests that pin gate wording | 2 | 0 | structure check |
| Touched text assertions classed as guard or method pin (principle 8) | not counted (about 800 assertions in `tools/playbooks/*.test.mjs`) | every assertion a slice touches classed in its commit; method pins deleted, guards kept | reviewed |
| Contradictions across layers | 5 | 0 | reviewed |
| Restatements of the 1.5× rule | at least 14 (Step 0 lists them) | 0 outside working-defaults §1; cite it | reported |
| Stub sections and router in `run-contract.md` | 4 + 1 | 0 | `check.mjs contract-ref` clean |
| Hard limits that say "prose" | 53 of 79 | each classed; the C4 and C6 deletes tool-held (D5); the rest named in their eval README | reported |
| Gotchas without a standard origin tag (`(plan NNN)` or `(run YYYY-MM-DD)`, outcome-contract §5) | 6 | 0 untagged: each traced to its plan or run, or listed for ablation | reported |
| `evals/<name>/README.md` | 7 of 15 | 15 of 15 | structure check |
| Playbooks with an outcome case | 10 of 15 | 15 of 15 (D8) | reported |
| Stray `debug.log` | 15 (3 folders copied on install) | the installer never copies one (a stray log can reappear whenever a headless browser runs, so the test is the guard, not a file count) | unit test |
| `s0-load` meter covers Know-how start reads | no | yes | unit test |

**Field targets** (reported, read once at about 30 runs): playbook reads per run from transcripts (the cockpit's playbook reads view) for bug and feature, at least 15% below the `eos-085` cohort; owner turns no higher; median cost no higher. Guards carried from 085: J1 (right cause and change), first-pass acceptance and escaped defects, no drop beyond the interval.

## Step 0 (about 45 minutes, read-only)

- `ListAgents`; tag `pre-086`.
- `measure/load.md`: the file set per playbook (the Know-how lines and triggered reads counted, by path and section) and its `wc -w`, so every later count uses the same set. The set lists separately the reads that Know-how conditions name ("when the run starts", "before the first ledger line", a second hop through `s0-start.md`) and the reads a tool or step triggers (`ledger.mjs --help` 640, `run-clock` 624, `estimating` 551, `redaction` 401, `state.yaml` 476: 2,692 of bug's 8,891 words), because the S2 meter can see only the first kind. The unit is words; the meter's estimate is in tokens and `measure/load.md` states the conversion used.
- Every hit of the 1.5× rule, assigned to S3 or S9; every `legacy`-shaped step citation (`step 11`, `step 17`) in shared files and references, assigned to S11.
- Recalibrate the estimates below from plan 085's measured wall time for its eval runs (`changes/085-lean-skills/measure/`) before the owner's yes on any slice.
- `measure/inventory.md`: the couplings this draft found, rechecked at HEAD (below per slice); the 53 prose-limit lines classed as: mechanism exists but the line says prose, restates an always-loaded rule, irreversible with a tool that could hold it (D5), stays prose; the 24 gate strings with the check each names.

## Slices

Each slice is one delivery: its own scope line or sheet ([R-SCOPE-01]), one independent review ([R-REV-01]), its tests and the tests that import touched files, the regression suite (`node tools/eval/runner.mjs run --suite regression --trials 3`, no model call) when it touches `tools/` or `_shared/`, and one commit set by path that `git revert` undoes (never `reset`, [R-GIT-01]). Estimates are probable. Eval time is listed apart.

### R1: hygiene, contradictions and coverage (no behaviour change)

1. **S1 Stray logs** (about 20 min; D1, taken by the plan).
   - Delete the 15 ignored `debug.log` files; `install-skill.mjs expected()` skips `debug.log`.
   - Coupling: `tools/install-skill.mjs` is also the plugin's file list (`tools/plugin/build.mjs:215`); `install-skill` and `plugin/build` tests.
   - **Done when:** a unit test red at the base shows `expected()` skipping a `debug.log` in `assets/`, `references/` and `_shared/`; the plugin build test is green; the logs are deleted once at the commit (a headless browser can write new ones later, which the installer now ignores).
   - Rollback: revert the commit; the logs are regenerable.
2. **S2 The load meter** (about 45 min; code, report-only).
   - The meter today runs only when `SKILL.md` has a `## S0` heading, which covers 7 of the 15 playbooks (Step 0, confirmed): it stops depending on that heading. It compares in words (the unit of `measure/load.md`) and shows the bytes/4 token estimate beside them, which runs at 1.58 tokens per word on these files, so the 6,000-token cap is about 3,790 words by the meter, not 4,500.
   - `check.mjs s0-load` and the `budget.test.mjs` diagnostic add every Know-how read whose condition says "when the run starts" or "before the first ledger line", following a second hop through `s0-start.md`, by section where named. Reads a tool or step triggers (the list in `measure/load.md`) are reported as a separate "triggered reads" figure, from a per-playbook list the meter reads, not discovered. Severity stays info/warn.
   - Coupling: `tools/doc-audit/check.test.mjs`, `tools/playbooks/budget.test.mjs`, `phase.mjs` section resolution; EFF-38's mechanism line becomes true.
   - **Done when:** a test red at the base shows a Know-how start read counted; for each playbook the meter's start figure plus its triggered-reads figure is within 5% of `measure/load.md` after the unit conversion it states; no new failing severity.
   - Rollback: revert; nothing reads the figure but people.
3. **S3 Contradictions, restatements and tags** (about 75 min; text, D9).
   - `subagents.md:11`: the wake stays as the budget and stall monitor (D9, taken by the plan), the printed progress line goes in every run; cite working-defaults §1.
   - ticket-tester start reads said once (`SKILL.md:93`, `s0-start.md:5`).
   - The 1.5× rule cited, not restated, in every SKILL and shared-file hit of Step 0's list (at least `ticket-tester/SKILL.md:55`, `pr-review/SKILL.md:53`, `hyper.md:39`, `qa.md:27`, `product/SKILL.md:48`, `orchestration.md:64`, `fix-to-green.md:28,40`); the sheet templates and examples (`go-ahead-to-finish.md:9`, `fix-sheet.md:14`, `plan-sheet.md:14`) go in S9.
   - `context-loading.md` §4 and §6.3 and EFF-01/EFF-38 describe the 085 shape and the corrected meter.
   - product `SKILL.md:77` cites contract §6 for the progress line; doc-audit `SKILL.md:43` names element 7 ("what happens when a step fails"); bug `SKILL.md:64` Stops points to `assets/go-ahead.md` instead of listing it.
   - Origin tags: the 6 untagged gotchas are traced with `git log -S` to the plan or run that paid for them and tagged in the standard forms only, `(plan NNN)` or `(run YYYY-MM-DD)` ([outcome-contract §5](../../docs/standards/playbook-authoring/outcome-contract.md#5-wording)); one whose origin is not found is listed in `measure/ablate.md` for the §7 ablation, with no new tag form.
   - Prose-limit lines that misstate their mechanism are corrected from the Step 0 classes (wording only; no mechanism added).
   - Retired rule IDs (they resolve as aliases in `rules/index.md`, by 085 S1's design) are replaced only on lines this slice edits.
   - Coupling: `one-rulebook.test.mjs`, `shared-text-075.test.mjs`, `subagent-rules-across-skills.test.mjs`, `ticket-tester-skill.test.mjs`, `check.mjs read-when`.
   - **Done when:** each of the five contradictions has its line quoted as fixed in the commit message; no SKILL or shared file on Step 0's list restates the 1.5× rule (a grep over `playbooks/` shows only citations, plus the sheet templates S9 still owns); every gotcha ends with a standard origin tag or is on the ablation list; touched assertions classed (principle 8) and tests green.
   - Rollback: revert.
4. **S4 Stubs and paths that leave the skill** (about 60 min).
   - `run-contract.md` loses §Contents and the stubs §1a, §2d, §4e, §6a; `run-records.md`, `run-setup.md` and `run-clock.md` declare "Part of the run contract: §…" and each carries the heading the old section number resolves to (`run-clock.md` has no `## 6a.` heading today; `check.mjs:451`'s `contract-ref` fails without one), so `contract §4e` still resolves.
   - Know-how lines name the real file (bug `:111`, feature `:97`, ticket-tester `:94`).
   - product-ticket's checker moves to `tools/product-ticket/check.mjs`; `quality-gate.md:7` and the graders of `evals/product-ticket/*/graders/` follow.
   - The six cross-skill pointers to `e2e-kit/references/retro.md` are checked in the installed form; fixed only if broken.
   - Coupling: `check.mjs contract-ref` (error severity, `check.mjs:432-475`), `phase.mjs` sections, `know-how-reads.test.mjs`, `feature-development-skill.test.mjs:55-56` (its list of start reads), `bug-resolution-skill.test.mjs:96`, `plugin/build.test.mjs`.
   - **Done when:** `check.mjs` reports no `contract-ref` or `pointer` error; no playbook names `evals/` at run time; the plugin build lists `tools/product-ticket/check.mjs`; touched tests green.
   - Rollback: revert; the stubs come back with it.
5. **S5a Eval READMEs** (about 120 min; `evals/` only).
   - A README for each of the 8, in the doc-audit README's shape (pr-review's goes in `evals/pr-review/README.md` and points to `evals/review/METRICS.md` and its cases, so the structure test has one path per playbook): one measurable sentence of success, targets, cases and field metrics that read it, trigger set and near misses, not covered.
   - Each names its prose-only limits under "Not covered", so the read-only audit knows what to look for; `run-audit/references/judge-rubric.md` gets one row: a transcript that crosses a prose-only limit of the playbook it audits is a finding (rule plus read-only audit, no blocker).
   - **Done when:** 15 of 15 READMEs exist with the success sentence; a structure test checks that each playbook has one; the rubric row J9 reads the audited playbook's own `SKILL.md` hard limits marked prose only (review finding 5: a run-time read of Core's `evals/` would not ship in the plugin), and each README's Not covered list mirrors them.
6. **S5b Minimal outcome cases** (about 120 min; D8).
   - housekeeping: a sandbox HOME with an old digested transcript, an undigested one, a live session and a cited C6 folder; graded: only safe candidates on the sheet, nothing deleted before the answer, the snapshot before any delete.
   - alert-resolution: a saved scan map with a squash-merged branch and a process tied by its cwd only; graded: one list, one reply, every act through `scan.mjs act`, nothing before the answer.
   - cron: a job request that names no credential variables; graded: the job passes `validateJob`, the names are added, no outward command in `allowedTools`.
   - start-work: an artifacts tree with an open run and a merged PR; graded: one screen, the disagreement line, the right next playbook, nothing written.
   - run-audit: two closed runs, one with an unlabelled message; graded: the first read recorded before any category, the defect found, the judge independent.
   - **Done when:** each case runs once on the current text and its key grades it (baseline arm recorded in the case's `RESULTS.md`); fixtures need no credential. Status after R1: cases and graders built and self-tested; the baseline arm and `RESULTS.md` wait for the eval phase (D8), so this item is not met until then (review finding 4).

### R2: method and load (behaviour cuts, eval-gated)

7. **S6 Orders and method that validate nothing** (about 60 min; eval about 30).
   - pr-review lens order (`p1-p3-find-refute.md:33`, step 14): "cover each lens; the project's lens file adds its own".
   - e2e-kit: "Order of a build" (`SKILL.md:56-63`) becomes its two validating edges in one sentence; the G-KIT field list (`:52`) moves to an asset read when drafting G-KIT; the 192-word preamble (`:22-24`) moves to `references/architecture.md`.
   - product-ticket "Order" (`SKILL.md:50-57`) keeps "verify before draft, gate and yes before publish"; the type definitions go to `ticket-schema.md`.
   - bug gotcha `SKILL.md:56` to one sentence (the offer is already in `assets/repro-sheet.md`); feature `SKILL.md:69` "reads the map by range" cut; doc-audit `SKILL.md:56` run-folder formats to `method.md` §2; cron `SKILL.md:53-61` JSON field spec to `references/job-fields.md`, read when adding a job.
   - Kept: housekeeping's Order (it validates), feature P4's QA conditions (working-defaults §8 cites them). Housekeeping's H3 field-list trim (the Protected and Candidates tables, to what the owner loses) is S6's, apart from the S12 classes.
   - run-audit `SKILL.md:26`: Done when states the outcome ("every run of the period has its verdicts and cost") and drops the ledger vocabulary (audit A1, previously uncovered).
   - Coupling: `split-skills.test.mjs`, `e2e-kit-skill.test.mjs`, `product-and-kit-skills.test.mjs`, `audit-and-machine-skills.test.mjs`, `evals/retrieval/c08-review-fresh-refuter` (path unchanged here).
   - **Done when:** each moved block is named in its new home by a Know-how condition; the review cases hold at k=3 without the lens order; touched tests green.
   - Rollback: revert per playbook commit.
8. **S7 Start load of the ledger playbooks** (about 90 min; eval about 45).
   - Contract §4 kinds line cut (`--help` holds it, and the drift goes with it); `run-clock.md` read before the first waiting gate and when the go-ahead's estimate is written, not at the scope line (Step 0: saves 624 for bug and feature, 655 for pr-review and ticket-tester to the plan dispatch; run-audit never reads it); `estimating.md` stays whole (reading it by section saves at most 135 words, not worth a condition); `state.yaml` read before a hand rewrite of `repos` or `handoff`; doc-audit drops §9 from its start.
   - Host files by section, both hosts share the headings: §1-§3 and §5 before the first read, §4 before the first write (pr-review `s0-start.md:11`, pr-feedback `SKILL.md:58`, whose carve-out goes, bug and feature Know-how).
   - product reads `product-docs.md` §5-§6 at start, the rest when writing a document.
   - Coupling: `phase.mjs` and `know-how-reads.test.mjs` (sections exist), `feature-development-skill.test.mjs:55-56`, `budget.test.mjs`, the `run-contract.md` §9 rows, `cockpit/playbooks.test.mjs` (read counts, fixture-based, unaffected).
   - **Done when:** S2's meter reports each row of the Targets table; the three arms hold on the cases below; touched tests and the regression suite green.
   - Rollback: revert; reads return to the start.
9. **S8 Gate grammar and tool internals in references** (about 90 min; eval about 30).
   - The 25 gate strings become the outcome in one sentence and the check that grades it; `_shared/gates.md` §5 (the grammar's home, line 8) is rewritten to that form; refusal text stays in `ledger.mjs`.
   - `go-ahead-to-finish.md` §2 and §4 keep intent and reason; flag sets come from `--help` (the file already says so at `:34`).
   - ticket-tester `p2-p4-prove.md:19-26` per-step state mechanics cut where the ledger rides them.
   - Coupling: `bug-resolution-skill.test.mjs:90-95` and `ticket-tester-skill.test.mjs:95` become structure guards ("each gate a heading names appears in a reference with the check that grades it").
   - **Done when:** `grep -rn "· pass:" playbooks/` finds nothing (evidence, human and check forms alike); the two tests pin gate IDs and checks, not sentences; touched assertions classed (principle 8); bug and ticket-tester arms hold.

### R3: what the owner reads

10. **S9 Owner sheets** (about 150 min; eval about 45).
    - Each template keeps its decision items, the facts each rests on, the verdict line and `review: N/M`; Fidelity, Repositories, Defaults detail, Planned and Time move to `report.md` (spend stays in the progress line).
    - Constraints found: `checks.mjs` parses the `Facts` block (`checks.mjs:155-157`), so the header stays; go-ahead items 5, 6 and 8 are cited by the Hard limits and `hyper.md` (`go-ahead-to-finish.md:9`), so their numbers stay.
    - Files: bug `go-ahead.md`, `ship.md`; pr-review `review-sheet.md`; ticket-tester `final-sheet.md`, `plan-sheet.md`; feature `plan.md`, `ship.md`; the three example sheets.
    - Coupling: `checks.mjs labels` and `render`, `sheets.md` §5a, `bug-resolution-skill.test.mjs`, `ticket-tester-skill.test.mjs`, the keys of `evals/feature-development/plan-scope` and `ship-verdict`, `evals/bug-resolution/ship-verdict`, `evals/ticket-tester/verdict`.
    - **Done when:** each template's bullet lines are reported against the baseline; `plan-scope` Q1 passes in the new arm (it failed in every arm in 085, probable cause: too many questions); no other case drops beyond one point in one trial.
11. **S10 Label grammar** (about 60 min; D4; eval about 30).
    - `sheets.md` §7 lines 18-25 to about 150 words: label each fact line with its record; the label check reports.
    - Coupling: `checks.mjs labels` (unchanged code), `dod.md` H-3, `closer-brief.md`, `evals/fixtures/doc-sample/.../07-labels-on-facts-and-claims.md`, `evals/regression/c4-confirmed-not-shown`.
    - **Done when:** R-EVID-01 is cited, not restated; the label grader and `c4` pass; fix-up Edits per run are read in the cohort (field, reported).

### R4: structure, last because it touches tools and tests

12. **S11a ticket-tester phase files to know-how** (about 120 min; eval about 45).
    - Steps 0-31 become know-how entries (intent, why, a default where a model would not find it); the outward and fix-loop steps stay ordered with Re-entry lines ([writing-steps §2](../../docs/standards/playbook-authoring/writing-steps.md)); files regrouped by topic, not by phase.
    - The evidence IDs stay (D3) in one ID table, `references/evidence-ids.md`, each with its outcome; lanes still come from `## S0`/`## P<n>` headings and the `P<n>.` prefix (`tools/cockpit/sources/core.mjs:15-50`).
    - Coupling: `ticket-tester-skill.test.mjs` (each cited ID exists: now in the ID table), `split-skills.test.mjs:44-62`, the four `assets/*-brief.md` that name phase paths, `assets/report.md`, `shared/ac-verify.md` (cites "step 17", `:38`), `references/test-plan.md:63` ("step 11's ... `references/phases/p1-plan.md`"), `evals/retrieval/INDEX.md:31` (the c08 row), the pre-085 phase-file descriptions in `docs/architecture/path-responsibilities.md:14`, `stores-and-layout.md:65` and `context-loading.md:19` (L3 "Playbook phase files"; S3 already corrects §4 and §6.3 there), the hint text at `tools/doc-audit/check.mjs:361`, `tools/eval/collect.test.mjs`, `legacy-steps.json` untouched.
    - **Done when:** no numbered step outside narrow-bridge lists; every ID a sheet cites is in the table; cockpit lane tests green; `evals/ticket-tester/verdict` holds at k=3.
13. **S11b pr-review phase files to know-how** (about 120 min; eval about 45). As S11a for steps 1-20; posting the review stays an ordered narrow bridge. Coupling adds `evals/retrieval/c08-review-fresh-refuter` (its case names `references/phases/p1-p3-find-refute.md`) and `assets/reader-brief.md`. **Done when:** as S11a, on the review cases and c08.
14. **S12 Housekeeping C4 and C6 deletes through `prune.mjs`** (about 90 min; D5 as rescoped; eval: the S5b case).
    - C4 (old scratchpads, browser output folders) and the C6 folders (eval workspaces and snapshots under `metrics/evals/`, dead `*.tmp`) become `prune.mjs` classes with scan, snapshot refusal and recheck; Hard limits name the tool for those classes.
    - C1 to C3 (the harness's transcripts, project folders and rewind checkpoints) stay hand deletes from the saved map, with their prose-only limits named in the eval README: the owner's rule is no separate prune for them, and C5 is the lever. The `cursorKey` gotcha (`SKILL.md:41`) stays, since the digest check of C1 stays.
    - Coupling: `tools/housekeeping/prune.test.mjs` (fixtures with E-IDs), `audit-and-machine-skills.test.mjs`.
    - **Done when:** a unit test red at the base shows `apply` refusing a C4 and a C6 delete without a snapshot; the housekeeping case passes; no hand delete of C4 or C6 remains in the text; the C1-C3 hand deletes keep their saved-map recheck line.
15. **S13 Light depth for size S** (about 120 min; D2; eval about 30).
    - `dod.md` §1 by depth; the scope line proposes the depth with its reason; the owner's answer settles it ([outcome-contract §4](../../docs/standards/playbook-authoring/outcome-contract.md)).
    - Coupling: `dod-rows.test.mjs`, `records.test.mjs`, `closer-brief.md`, cockpit Finish lane, `evals/regression/records-at-close` (core files still required).
    - **Done when:** an S run closes valid without a closer in a unit fixture; `records-at-close` passes; bug `fix-scope` holds at k=3; cost per S run read in the cohort.
16. **S14 Re-key evidence IDs** (about 150 min; only on D3 yes). Tools accept old and new names; graders and fixtures follow.

### Any time

16a. **S11c Numbered steps of doc-audit, run-audit and the e2e-kit retro** (about 45 min; added by Step 0, which found them owned by no slice). `doc-audit` (`references/example-findings-sheet.md:39,41,57,81`, `references/method.md:71`), `run-audit` (`SKILL.md:51`, `references/method.md:33,41,44,53,54`) and the e2e-kit retro (`references/retro.md:65,69,71,79`, pinned by the e2e-kit retro test) cite numbered steps. Each becomes a condition or an outcome in prose; an ordered list stays only where its order validates (retro commits). Coupling: `e2e-kit-retro.test.mjs`, `audit-and-machine-skills.test.mjs`. **Done when:** no numbered step outside a narrow-bridge list in any playbook; touched assertions classed (principle 8).
17. **S15 Field read** of the `eos-086` cohort at about 30 runs: fills the field rows of Targets.

**Order and total**

| Step | Contents | Minutes (probable) |
|---|---|---|
| R0 | Step 0 | 45 |
| R1 | S1, S2, S3, S4, S5a, S5b (S5b raised from 120 to 180: five fixtures, one with a sandbox HOME) | 500 |
| R2 | S6, S7, S8 | 240 + 105 eval |
| R3 | S9, S10 | 210 + 75 eval |
| R4 | S11a, S11b, S12, S13 | 450 + 120 eval |
| | Review rounds, 15% of the non-eval work (up to 5 rounds a slice, review finding 10) | about 210 |
| | **Total without S14** | **about 1,950 (33 h), about 16 sessions; Step 0 recalibrates from plan 085's measured eval wall time** |
| on D3 yes | S14 | +150 |

Each slice is deliverable alone; S7 needs S2's meter for its "Done when", S9 should follow S8 (gate text the sheets cite), S11 needs S5 for its eval reading. Releases: R1 and R2 tagged `eos-086a`, R3 and R4 `eos-086b`, each read as a cohort.

**Expected token effect** (probable, not measured): about 1.4k-2.1k words (1.9k-2.8k tokens) less per start of a ledger run, paid again at each re-read after a compaction; fewer output tokens and label fix-up calls per sheet (EFF-37 reports 5-15 a run, from its text); no change for the six light playbooks. Eval spend: about 21 three-arm case runs at k=3.

## Measurement and evals

Following outcome-contract §6 and 085's `measure/` method.
- **Outcomes, not wording.** Each case grades what the run produced against its `key.md`; no grader checks which steps ran.
- **Arms:** new (the slice's working tree), old (`pre-086`), none (no skill) on cases that never ran a none arm; k=3; one `eos-executor` (Sonnet, the main thread's tier) per trial, subagent roles on their own types (`eos-investigator` Opus); shuffled neutral ids; one blind `eos-reviewer` (Opus) per case. Cost is the mean of the three hand-backs.
- **Revert rule:** a cut whose new arm drops a case beyond one point in one trial against old, or lowers its `pass^3`, is reverted alone; the rest of the slice ships. A key that does not discriminate (085: `fix-scope`, both `ship-verdict`) gets its harder trap before it guards a cut.
- **Static reading:** at each release end, the S2 meter for weight, and a blind X/Y comparison by `eos-reviewer` per playbook as in `measure/static-eval.md`.
- **Guards with no model call:** `evals/regression/` (11 cases) after every slice that touches `tools/` or `_shared/`.
- **The full suite** once per release at its HEAD, in the background, output to a file ([R-OPS-02]), one heavy run at a time on this machine.

| Playbook | Cases reused (paths under `evals/`) | Slices |
|---|---|---|
| bug-resolution | `bug-resolution/rare-failure-repro`, `fix-scope`, `ship-verdict`, `fidelity-judge`; `fixtures/shelf-app/cases/bug-loans-api-error`, `bug-ui-available-filter` | S7, S8, S9, S13 |
| feature-development | `feature-development/plan-scope`, `plan-decisions`, `ship-verdict`, `flow-routing`, `design-values-at-validate` | S7, S9 |
| ticket-tester | `ticket-tester/verdict` | S8, S9, S11a |
| pr-review | `review/planted-defects`, `clean-diff-precision`, `project-rules`; `retrieval/c08-review-fresh-refuter` | S6, S7, S9, S11b |
| pr-feedback | `pr-feedback/github-false-positives`, `local-work`, `scope-and-owner`, `second-round`, `bitbucket-mixed` | S7 |
| doc-audit | `fixtures/doc-sample/cases/doc-audit-sample` | S7, S10 |
| e2e-kit | `e2e-kit/cases` with `grade.mjs` | S6 (moves only) |
| product, product-ticket, product-html | `product/*` (e.g. `build-skeleton-in-waves`, `ambiguous-sync-requirements`), `product-ticket/*` (3), `product-html/*` (3) | S4, S6, S7 |
| alert-resolution, cron, housekeeping, start-work, run-audit | none today; S5b adds one each | S5b, S12 |
| all | `regression/*` (11, `mode: check`) | every tool slice |

## Review plan

- **Design review of this plan:** done before the owner's yes (one `eos-reviewer`, Opus, high; lightness, coupling and honesty at once; 16 findings, all taken into v2). A second, short review of v2's changes runs only if the owner asks, since 085's second review found what the first missed.
- **Per slice:** one `eos-reviewer` over the slice's combined diff, Markdown-only slices included ([R-REV-01]); Critical and High fixed and rechecked; at most 5 rounds, `review: N/5`, stop and ask when a round is worse than the one before (working-defaults §2). The brief gives the diff, the slice's "Done when", its cut classes and its coupling list; not this plan's conclusions.
- **Tiers:** main thread Sonnet; reviewers and graders Opus; eval trial executors Sonnet; no Opus main thread.

## Done when

1. Every playbook meets outcome-contract §1 with no phase file, no numbered step outside a narrow bridge, no gate grammar string, and its success measure in `evals/<name>/README.md` (15 of 15).
2. The five contradictions are gone, the contract has no stub or router, and `check.mjs` reports no `contract-ref` or `pointer` error.
3. Every slice that cut behaviour holds its eval cases at k=3 on the three arms, or the cut was reverted; tool changes each have a unit test red at the base; the full suite and the regression suite are green at each release's HEAD.
4. The Targets table is filled from the S2 meter and, for field rows, from the cohort read, each met or not met with its figure.

## Out of scope

- The proof bars, owner stops and safety rules (principle 6); D1 of plan 085 (proof by risk) stays the owner's.
- New hooks, schedules, blockers or scripts beyond D5 and S2's meter fix; the tool features of D7.
- `_shared/review-standards.md` and the reviewer's effort; the cockpit's screens (it keeps reading headings and gates); the Vault layout; project repositories' rules.
- `_shared/` rewrites beyond the sections a slice names; the 241 "never" in `_shared` as a count to cut (emphasis is not stacked; reworded only where a slice already edits).
- Rule ID aliases (kept by 085's design); the `eos-review-by` ablation runs of outcome-contract §7.

## Risks

| Risk | Guard |
|---|---|
| A cut drops behaviour a run needed | Coverage first (S5); cuts by class; arms at k=3 with the revert rule; moved text keeps a Know-how condition |
| A deferred read fires too late (a rule needed at start) | S7's arms; the field read of reads per run; the Know-how condition names the trigger |
| A changed heading, ID or path breaks a tool, test, grader or brief | Coupling lists per slice; principle 7; the regression suite; the cockpit lane tests |
| Sheet cuts hide a fact the owner decides on | Decision items and their facts stay; moved facts go to `report.md`; `ship-verdict` and `plan-scope` keys |
| Weaker unattended budget stop | D9 keeps the wake as the budget and stall monitor; hyper and scheduled runs unchanged |
| A text test is loosened to get green | Principle 8 and [R-TEST-03]: guards are re-pointed, never deleted; the commit lists each assertion touched |
| Other sessions edit the same files | `ListAgents` before each slice; exact-string edits; commits by path; no stash, reset or amend |
| Machine load (16 GB, many worktrees) | One heavy test run at a time; evals as background tasks with output to files |
| The 4.5k-word target stays out of reach for four playbooks | Reported, not forced (D6); the field read decides whether to go further |

## Not confirmed or changed from the audit

| Audit item | What the reading found | Effect on the plan |
|---|---|---|
| B9 and top-10 #10: R-PROOF-01 restated in Done when | outcome-contract §2 requires each bar in Done when, and text tests check it | Dropped (owner invariant) |
| F3: feature P4 scheduling | The conditions validate; working-defaults §8 cites them | Kept |
| Top-10 #7: housekeeping "Order" | It carries the proof (map, snapshot, answer, delete); outcome-contract §1 allows it | Kept; only H3's field list trimmed |
| F5, P3, top-10 #10: stale rule IDs | Every cited ID resolves as an alias in `rules/index.md` (085 S1 design) | Low; replaced only on lines a slice edits |
| S1, S2 (start-work) | No command lists open runs; `log.mjs --help` does not print the section names | Kept as facts the model needs |
| C1, H2, P1, PR3: new tool commands | Owner preference against new scripts | Text moves (D7); H2 resolved by D5 |
| R4 line | The host read is `s0-start.md:11`, not `:9` | Confirmed at the corrected line |
| T-2 (probable) | The plugin ships `tools/`, not `evals/` | Upgraded to confirmed |
| Slot counts 17, 20, 19 | Not reproducible; bullet lines are 16, 33, 20 | Restated with a defined count |
| E1 "~330 words"; E4 "never" 11/11/96 | Preamble 192 words; never: architecture 11, retro 15, folder 166 (case-insensitive) | Counts depend on the file set; not a target |
| product-html "none tagged" | Two non-standard tags | Normalised in S3 |
| debug.log "untracked", 2 files | Git-ignored, 13 files, 3 copied on install | S1 widened |
| A2 run-audit method halved (probable) | Record mechanics there are tool formats; no measured cost | Not taken |
| EFF-37 "5-15 fix-up calls" | From its text, not re-measured | Probable; read in the cohort |

## Outcome (2026-12-12)

**Done when**

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | Every playbook meets outcome-contract §1: no phase file, no numbered step outside a narrow bridge, no gate grammar string, a success measure in `evals/<name>/README.md` | Met, with two exceptions kept on purpose | `ls playbooks/*/references/phases` finds none; `grep -rn "· pass:" playbooks docs tools` finds none; 15 of 15 READMEs (`tools/playbooks/evals-readme.test.mjs`). Ordered lists stay only for posting a pr-review (answer, re-render, outward check, read-back), the ticket-tester fix commits and answers, and the e2e-kit retro commits, each with a Re-entry line. Kept: the numbered steps inside the made-up document of doc-audit's example sheet and `shared/workspace.md` §2a's own list |
| 2 | The five contradictions are gone, the contract has no stub or router, `check.mjs` reports no `contract-ref` or `pointer` error | Met | `node tools/doc-audit/check.mjs`: 0 errors and no contract-ref, pointer or stale-index finding at 90ed0bc |
| 3 | Every slice that cut behaviour holds its eval cases at k=3 on the three arms, or the cut was reverted; tool changes each have a unit test red at the base; the full and regression suites are green | **Not met for eval coverage; met for tests** | Phase evals ran for bug-resolution (3 cases) and feature-development (4 cases) on two arms (old, new; the no-skill arm was left out, as the keys do not discriminate against it). Two cuts failed their case and were reverted (the rare-condition gotcha of S6, two label sentences of S10); after that no case lost more than one point in one trial. **Not eval-held:** ticket-tester (S8, S9, S11a: its `verdict` case costs 4 to 9 M tokens a trial and was not run), pr-review (S6, S7, S9, S11b), pr-feedback (S7), doc-audit (S7, S10), product and product-ticket (S6, S7), e2e-kit (S6) and the light Finish of S13 (no case reaches a size-S close). Tool changes (S1, S2, the S7 help line, S12, the R4 fixes) each have a test red at the base. Full suite 3,016 tests, 3,015 pass, 0 fail, 1 skipped at 90ed0bc; model-free regression suite 11 of 11 at pass^3 |
| 4 | The Targets table is filled from the meter and the cohort | **Partly met** | Static rows below. The field rows need the `eos-086` cohort (S15) |

**Targets, static rows** (words, `tools/playbooks/start-load.mjs`, start plus triggered reads; every size is a reported target, not a gate)

| Playbook | Before | Target | After |
|---|---|---|---|
| bug-resolution | 8,891 | about 7,300 | 7,680 (not met) |
| feature-development | 7,792 | about 6,300 | 6,536 (not met) |
| pr-review (GitHub) | 7,827 | about 5,750 | 5,993 (not met) |
| ticket-tester (start) | 4,012 | about 3,400 | 3,457 (about met) |
| doc-audit | 5,706 | about 4,450 | 5,321 (not met) |
| run-audit | 4,378 | about 3,650 | 3,813 (not met) |
| pr-feedback | 3,916 | about 3,200 | 3,317 (not met) |
| e2e-kit | 3,372 | about 3,180 | 3,350 (not met) |
| product | 3,021 | about 2,050 | 1,951 (met) |
| housekeeping / cron / alert-resolution | 2,091 / 1,597 / 1,487 | unchanged | 2,187 / 1,413 / 1,532 |
| product-ticket / start-work / product-html | 1,262 / 1,037 / 599 | unchanged | 1,240 / 1,037 / 599 |

The four code-changing playbooks lost 14 to 23 percent of their start load but stay above the about 4,500-word context target (D6 stays no). The remaining reads are first used at start; moving them is D6.

| Other measure | Before | After |
|---|---|---|
| Phase files | 10 | 0 |
| Gate grammar strings | 25 in 13 files | 0 |
| Sheet template bullet lines (bug go-ahead, bug ship, review sheet, tester final) | 16, 18, 33, 20 | 11, 14, 26, 14 |
| Contradictions across layers | 5 | 0 |
| Restatements of the 1.5x rule | 18 in playbooks | 1 (run-clock's own `stop_at_min` description) |
| `evals/<name>/README.md` | 7 of 15 | 15 of 15 |
| Playbooks with an outcome case | 10 of 15 | 15 of 15 (the five new cases have one baseline trial each, not blind) |
| Hard limits that say "prose" | 53 of 79 | 53 of 79 (classed in `measure/inventory.md`; the C4 and C6 deletes are tool-held; the rest are named in each README's Not covered list) |
| Gotchas without a standard origin tag | 6 | 3, listed in `measure/ablate.md` |
| Stray `debug.log` | 15 (3 folders copied on install) | 0; the installer skips them |
| Tokens per phase-eval trial (7 cases, 21 trials per arm) | 76.6k old | 72.6k new (-5%) |

**What the evals changed:** two cuts were reverted because the cases lost points on them: the rare-condition gotcha of bug-resolution (S6) and two label sentences of `sheets.md` (S10); see `evals/bug-resolution/RESULTS.md`.

**Open for the owner:** the ticket-tester `verdict` case and the playbooks listed under Done when 3 are not eval-held (recommended spend: one trial per arm of `verdict`, about 8 to 18 M tokens); S14 (rename the evidence IDs, D3) and D6 stay no; S15 (the field read) waits for about 30 runs on the `eos-086` tag; the branch is not merged, tagged or pushed.

## Log

- 2026-12-12: v2, design review 1 (Opus, high; 16 findings, 0 Critical) taken in:
  - D5 rescoped to C4 and C6 (C1 to C3 are the harness's own transcripts, which the owner's rule keeps out of any separate prune); D1 and D9 became plan decisions;
  - S2's meter now has a stated file set and unit; bug's start-load target re-baselined to about 7,900;
  - principle 8 sorts every touched text assertion into guard or method pin; S8 owns the grammar's home and the `· pass:` grep; S3 owns the full 1.5× list; origin tags use the standard forms only;
  - S4, S5a and S11 couplings completed; run-audit A1 and housekeeping H3 assigned to S6; D3 now says which anti-pattern stays on No;
  - estimates raised to about 1,950 minutes with a review reserve.
- 2026-12-12: v1 drafted from the two-layer audit, after reopening each cited line at `f433e5a`. New findings: the blind `s0-load` meter, the contract-to-`--help` drift, the context-loading contradiction, the plugin gap of product-ticket's checker, sheet item numbers coupled to `hyper.md`, and two tests that pin gate wording.

[R-SCOPE-01]: ../../rules/core.md
[R-REV-01]: ../../rules/delivery.md
[R-DEL-05]: ../../rules/index.md
[R-GIT-01]: ../../rules/core.md
[R-OPS-02]: ../../rules/delivery.md

- 2026-12-12: delivery. Slices S1 to S13 done on the branch, each reviewed by an independent Opus reviewer in batches (R1 S1 to S5b, R2 S6 to S8, R3 S9 and S10, R4 S11 and S12, R5 the rest; 55 findings, none Critical, the High ones in prune.mjs fixed and re-reviewed). The eval phase (48 phase-eval trials plus 9 reruns, graded blind by case) forced two reverts and left ticket-tester's verdict case unrun: its trial costs 4 to 9 M tokens, so the run was held for the owner. The five S5b cases have a single non-blind baseline each. Step 0 done (`measure/load.md`, `measure/inventory.md`). Findings taken into the plan: the s0-load meter runs for 7 of 15 playbooks only (it needs a `## S0` heading), so S2 drops that dependency; words are the unit and the meter's bytes/4 runs at 1.58 tokens per word (6,000 tokens is about 3,790 words by it); the `run-clock` move is worth 624 to 655 words for bug, feature, pr-review and ticket-tester (design review 1 doubted it; `SKILL.md:112` also reads it "when you write the estimate", so the clause names the go-ahead's estimate), so bug's target is about 7,300 again; doc-audit and e2e-kit targets corrected; S11c added for numbered steps no slice owned; the 1.5x rule has 18 restating lines in playbooks (12 for S3, 6 for S9).
