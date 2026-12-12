# Step 0: inventory of what each slice touches

Read-only, taken by grep in the worktree `C:/Projects/engineering-os-086` at `b8a6619`. The worktree moved to `c3dd569` (S5a, another session's commit) during the reading; the lists below that touch `evals/*/README.md` are from `c3dd569`. Line numbers hold at both commits for every file S5a did not touch. Counts are confirmed by grep; classes are judgment (probable) unless a line says otherwise.

## 1. The 1.5x / X-BUDGET budget rule outside its home

Home: `docs/standards/working-defaults.md:24` (§1). `rules/index.md:90,106` are excluded, as the brief asks. Grep: `1\.5 ?(×|x|times)|X-BUDGET|150 ?%` over `playbooks/`, `docs/`.

**Restatements** (the factor, or the attended and unattended behaviour, written out instead of cited): 20 lines.

| file:line | What it restates | Slice |
|---|---|---|
| `playbooks/ticket-tester/SKILL.md:55` | attended: the progress line and next Time line say it; unattended: stop | S3 |
| `playbooks/pr-review/SKILL.md:53` | the same | S3 |
| `playbooks/doc-audit/SKILL.md:54` | "past the estimate an attended run only says so on its progress line; when it stops the run (an unattended mode...)" | S3 (not on the plan's list) |
| `playbooks/product/SKILL.md:48` | 1.5 times, no stop since it runs attended | S3 |
| `playbooks/product/references/orchestration.md:64` | 1.5 times in an autonomous or scheduled run | S3 |
| `playbooks/ticket-tester/references/fix-to-green.md:28` | 1.5 × the fix estimate | S3 |
| `playbooks/ticket-tester/references/fix-to-green.md:40` | attended or unattended behaviour | S3 |
| `playbooks/_shared/hyper.md:39` | 1.5× the estimate, a stop only in hyper | S3 |
| `playbooks/_shared/qa.md:27` | 1.5×, a line or a stop | S3 |
| `playbooks/_shared/estimating.md:3` | "a hyper, autonomous or scheduled run ... stops and reports" | S3 (not on the plan's list) |
| `playbooks/_shared/run-clock.md:8` | the 1.5 × factor (the tool's computation, which may stay as a tool fact) and the attended or unattended behaviour (cite §1) | S3 (not on the plan's list) |
| `playbooks/_shared/subagents.md:11` | "Over the stop is `X-BUDGET`: tell the subagent to stop" in the wake that D9 rewrites | S3 (with D9) |
| `playbooks/bug-resolution/references/go-ahead-to-finish.md:9` | 1.5 × the estimate of `E-S6` | S9 |
| `playbooks/pr-review/assets/review-sheet.md:30` | "1.5× at {stop_at_min}" | S9 (not on the plan's list) |
| `playbooks/ticket-tester/assets/final-sheet.md:24` | the same | S9 (not on the plan's list) |
| `playbooks/ticket-tester/assets/plan-sheet.md:14` | "1.5× the estimate ... (a stop only in an unattended run)" | S9 |
| `playbooks/ticket-tester/assets/fix-sheet.md:14` | "1.5× is {fix estimate × 1.5} min, a stop only in an unattended run" | S9 |
| `playbooks/ticket-tester/references/example-final-sheet.md:30` | "1.5× at 105" | S9 (not on the plan's list) |
| `docs/decisions/ADR-0014-autonomous-bug-runs.md:13` | 1.5 × the estimate | none: an ADR is a decision record, left as history |
| `docs/decisions/ADR-0015-hyper-mode.md:7,13` | 1.5× the estimate | none: decision record |

The plan names 12 lines plus "at least 14". This list holds 18 lines in playbooks: 12 for S3 and 6 for S9.

**Citations or the exit code only** (no restatement; nothing to change): `exceptions.md:3,47` and `INDEX.md:13` (the list of exits), `exceptions.md:15` (the `X-BUDGET` row, the exit's home, which cites working-defaults §1), `run-contract.md:90`, `run-clock.md:5`, `dod.md:7,59`, `feature-development/SKILL.md:93`, `run-audit/SKILL.md:55` ("as `shared/exceptions.md` says"), `docs/standards/playbook-authoring/branching-and-exceptions.md:11`, `definition-of-done.md:36`, `loops.md:23`.

## 2. Numbered-step citations outside the phase files

Grep: `step N`, `steps N to M`, `E-P<n>.<n>`, `E-S<n>`, over `playbooks/_shared`, `*/references`, `*/assets`, `*/SKILL.md`, phase files excluded (S11 rewrites them whole): 271 lines. Evidence IDs stay as names under D3, so an ID is listed only where a slice must keep it resolving.

**S11a (ticket-tester steps 0-31)**
- Shared: `_shared/INDEX.md:10` (steps 11 and 20); `_shared/design-parity.md:3` (steps 11 and 20); `_shared/ac-verify.md:38` (step 17 and the `p2-p4-prove.md` path), `:46` (step 12), `:47` (steps 16 to 20).
- Assets: `fix-b-brief.md:2,10,19`; `fix-brief.md:2,10`; `fix-sheet.md:20,23`; `plan-brief.md:2,19`; `prove-brief.md:2,6,16`.
- References: `checks-and-proofs.md:3,5,7,8,9,12,20,24,25,36,44,60`; `example-final-sheet.md:3`; `fix-to-green.md:1,3,7,15,18,30,32,33,35,43,47,51,55,57`; `layout.md:3,9,16`; `test-plan.md:3,11,17,29,32,35,37,39,46,53,55,61,63,65,73,103,105,108,114,115,117`.
- IDs that stay (D3) and go into `references/evidence-ids.md`: `E-P5.22`, `E-P5.21`, `E-P3.16`, `E-P3.17`, `E-P1.10`, `E-P4.20`, `E-P5.22-counts`, `E-S0.3`, `E-S0.7-estimate`, `E-P1.12-ready`, cited in `assets/final-sheet.md:3-24`, `fix-sheet.md:3`, `plan-brief.md:9,22`, `plan-sheet.md:14`, `prove-brief.md:9`, `report.md:14`, `references/example-final-sheet.md:8-30`, `test-plan.md:78`.

**S11b (pr-review steps 1-20)**
- `pr-review/SKILL.md:82` (step 7); `assets/reader-brief.md:4,10,13,14,26`; `assets/refuter-brief.md:4`; `references/finding-record.md:3,21,23,25`; `references/lenses.md:3,5,12,14,19` (`:3` is step 14, the lens order S6 cuts); `references/example-review-sheet.md:3` (step 18).
- IDs that stay (D3): `E-P1.7`, `E-P1.8`, `E-P1.9`, `E-P1.9-2`, `E-P1.10`, `E-P1.11-1`, `E-P1.11-2`, `E-P1.12`, `E-P2.13`, `E-P3.18-counts`, `E-S0.3`, `E-S0.6-estimate`, in `assets/review-sheet.md:3,22,25,27,30` and `references/example-review-sheet.md:23-52,89`; `_shared/gates.md:12` uses `E-P1.9` as an example of an ID family; `_shared/sheets.md:24` uses `E-S0.6-estimate` and `E-S0.4-r1` as examples.

**Not S11: ordered lists that stay, cited by their own numbers**: `shared/workspace.md` §2a steps 0-5 (`workspace.md:10,13,42`, `brief-common.md:20`, `dod.md:10`, `pr-feedback/SKILL.md:64`, `product/SKILL.md:38`, `product/references/build.md:19`, `alert-resolution/references/worktrees.md:14`, `bug-resolution/references/go-ahead-to-finish.md:17`, `reproduction.md:9`); `shared/outward.md` §5 steps (`host-github.md:40,42`, `host-bitbucket.md:36,38`, `feature-development/assets/ship.md:28`); `dod.md` §1 steps (`dod.md:7,22`, `final-message.md:5`, `bug-resolution/references/messages.md:7`); `design-parity.md:37` (its §3); `hyper.md:65` (pr-feedback's Ship steps); `watch.md:8` (its own list). `dod.md:10` cites "run-contract §2a step 5", which lives in `workspace.md`.

**Owned by no slice**: numbered steps of doc-audit (`references/example-findings-sheet.md:39,41,57,81`, `references/method.md:71`), run-audit (`SKILL.md:51`, `references/method.md:33,41,44,53,54`) and the e2e-kit retro (`references/retro.md:65,69,71,79`, pinned by `kit-retro-clone-worktree.test.mjs:99`). The plan's Done when 1 ("no numbered step outside a narrow bridge" for every playbook) covers them; S11 does not. Either each is classed as a narrow bridge with a Re-entry line, or a slice takes them.

**Bug `E-S` IDs** (`E-S3` to `E-S20`, 115 lines in bug assets and references): D3 keeps them; S9 re-points the sheets (`assets/go-ahead.md`, `ship.md`, `closing.md`, `handoff-sheet.md`, `repro-sheet.md`, `fix-brief.md`, `investigate-brief.md`). Not S11.

## 3. The 53 hard limits that say "prose"

53 of 79 Hard limits lines contain "prose" (confirmed). Classes:
- **A**: a mechanism exists but the line says prose.
- **B**: the line restates an always-loaded rule (`rules/core.md`, `rules/delivery.md`).
- **C**: irreversible, and a tool could hold it (D5: housekeeping C4 and C6 only).
- **D**: stays prose (the line already names what holds it, or no tool can).

| Line | Class | Why |
|---|---|---|
| `feature-development/SKILL.md:36` | A (probable) | `ledger.mjs snapshot` and `checks.mjs files`, which bug's same limit names (`bug-resolution/SKILL.md:41`), run on any ledger run |
| `feature-development/SKILL.md:40` | A | `tools/hooks/guard.mjs:9,107` blocks a forced `git worktree remove` anywhere |
| `pr-feedback/SKILL.md:36` | A (partial, probable) | `guard.mjs:23` blocks stash, reset, checkout, restore and clean in a shared tree; the PR's own linked worktree is not held |
| `ticket-tester/SKILL.md:35` | B | [R-TEST-03] and [R-SCOPE-03] |
| `e2e-kit/SKILL.md:38` | B | [R-SCOPE-03] |
| `feature-development/SKILL.md:38` | B | [R-SCOPE-03] and [R-SAFE-01] |
| `run-audit/SKILL.md:36` | B | [R-PROJ-01] |
| `housekeeping/SKILL.md:30` | C for C4 and C6, D for C1-C3 | Protected paths: the hand deletes are prose; after S12, `prune.mjs` classes hold C4 and C6 |
| `housekeeping/SKILL.md:32` | C for C4 and C6, D for C1-C3 | snapshot before delete; `prune.mjs apply` already refuses without one for its classes |
| `housekeeping/SKILL.md:33` | C for C4 and C6, D for C1-C3 | recheck from the saved map |
| `alert-resolution/SKILL.md:35` | D | `act --yes` holds the act; tying it to the reply is prose (irreversible, out of D5's scope) |
| `alert-resolution/SKILL.md:37`, `cron/SKILL.md:35` (no `cwd` check found in `tools/cron/`) | D | |
| `bug-resolution/SKILL.md:41,43,46` | D | each names its mechanism (snapshot and `checks.mjs files`; `checks.mjs outward` and the ask rules; go-ahead item 6) |
| `doc-audit/SKILL.md:33,34,35` | D | `:34` and `:35` name `check.mjs` and `checks.mjs files` correctly |
| `e2e-kit/SKILL.md:35,36,37,39` | D | `:35` names `.gitignore` and the scrub reporter |
| `feature-development/SKILL.md:37,42,43` | D | `:43` untrusted input (security-rule-of-two, not always loaded) |
| `housekeeping/SKILL.md:31,34` | D | the yes per item cannot be held by a tool that reads a map the model wrote; `:34` is off-machine copies |
| `pr-feedback/SKILL.md:34,35,37,38` | D | `:34` and `:35` name the ask rules and `guard.mjs` correctly |
| `pr-review/SKILL.md:33,34,35` | D | |
| `product-html/SKILL.md:29,30` | D | |
| `product-ticket/SKILL.md:29,30,31,32` | D | |
| `product/SKILL.md:35,36,37,38,39` | D | `:36` and `:37` say "checker proposed" (D7: no new script) |
| `run-audit/SKILL.md:35` | D | |
| `start-work/SKILL.md:29,30` | D | |
| `ticket-tester/SKILL.md:34,36,39,40` | D | `:34` names `checks.mjs files` after G-FIX; `:36` is broader than [R-SAFE-01] |

Totals: A 3, B 4, C 3 (each also D for C1-C3), D 43. Per playbook (prose of total): alert-resolution 2/7, bug 3/6, cron 1/5, doc-audit 3/5, e2e-kit 5/7, feature 6/8, housekeeping 5/6, pr-feedback 5/5, pr-review 3/3, product-html 2/4, product-ticket 4/4, product 5/5, run-audit 2/5, start-work 2/2, ticket-tester 5/7.

## 4. Gate grammar strings (`· pass:`)

25 strings in 13 files, plus the grammar's home `playbooks/_shared/gates.md:8` (confirmed). "Check named" is the tool the string names. "none" means the predicate is the model's reading of the named records; the append still runs its render and label checks on `--check` files, and the `answer` verbatim check for human gates (`run-contract.md:31,33`).

| file:line | Gate | Words | Check named |
|---|---|---|---|
| `bug-resolution/references/diagnosis.md:84` | G-HANDOFF · human | 42 | none |
| `bug-resolution/references/go-ahead-to-finish.md:12` | G2 · human | 101 | `ledger.mjs` refuses |
| `bug-resolution/references/go-ahead-to-finish.md:41` | G4 · evidence | 262 | `checks.mjs g4`, `checks.mjs proof`, `verify.mjs checks`, `verify.mjs suite`; ledger refuses |
| `bug-resolution/references/go-ahead-to-finish.md:50` | G5 · human | 86 | none |
| `bug-resolution/references/intake.md:35` | G-PRE · human | 87 | none |
| `bug-resolution/references/reproduction.md:14` | G1 · evidence | 101 | `checks.mjs g1`; ledger refuses |
| `bug-resolution/references/reproduction.md:18` | G-REPRO · human | 26 | none |
| `doc-audit/references/method.md:29` | G1.1 · check | 41 | none (the checker's `evidence/p1.jsonl`) |
| `doc-audit/references/method.md:38` | G2.1 · evidence | 36 | none |
| `doc-audit/references/method.md:49` | G3.1 · human | 38 | none |
| `doc-audit/references/method.md:58` | G5.1 · check | 39 | none (the rerun's `evidence/p5.jsonl`) |
| `pr-review/references/phases/p3-sheet.md:11` | G3.1 · evidence | 98 | none |
| `pr-review/references/phases/p4-finish.md:10` | G4.1 · human | 69 | none (the ship gate of `shared/outward.md` §1) |
| `run-audit/references/method.md:27` | G1.1 · check | 44 | none (`collect.json`, the script's exit) |
| `run-audit/references/method.md:37` | G2.1 · evidence | 55 | none |
| `run-audit/references/method.md:49` | G3.1 · human | 59 | none |
| `ticket-tester/references/fix-to-green.md:26` | G-FIX · human | 49 | none |
| `ticket-tester/references/fix-to-green.md:55` | G-GREEN · evidence | 116 | `checks.mjs review` |
| `ticket-tester/references/phases/p1-plan.md:16` | G-PLAN · evidence | 65 | none |
| `ticket-tester/references/phases/p1-plan.md:18` | G-ASK · human | 48 | none |
| `ticket-tester/references/phases/p2-p4-prove.md:15` | G-BUILD · evidence | 42 | none |
| `ticket-tester/references/phases/p2-p4-prove.md:25` | G-AC · evidence | 70 | `checks.mjs ac`, `checks.mjs design`; ledger refuses |
| `ticket-tester/references/phases/p5-verdict.md:10` | G-REPORT · human | 69 | none |
| `_shared/dod.md:18` | G-DOD · evidence | 45 | none in the string; `ledger.mjs` computes H-1 to H-5 (`ledger.mjs:1183-1205`) |
| `_shared/dod.md:51` | G-LEARN · evidence | 49 | none; `ledger.mjs:1173` refuses a G-LEARN pass on an open status |
| `_shared/gates.md:8` | the grammar | n/a | n/a |

7 of the 25 strings are in phase files that S11a and S11b dissolve later (`p1-plan.md` 2, `p2-p4-prove.md` 2, `p5-verdict.md` 1, `p3-sheet.md` 1, `p4-finish.md` 1). S8 runs first, so it rewrites them in place and S11 moves the rewritten text.

## 5. The six gotchas without a standard origin tag

The git history of this repository starts at plan 078 (50 commits, the oldest `cddc158`, 2026-12-09; confirmed). `git log -S` and `-G` find each of the six phrases first in `89dd72e` (plan 085 S2b-S7c), the rewrite into the target shape, so git cannot reach an origin older than plan 078. Plan records under `changes/` were searched instead.

| Line | Gotcha | Origin found | Tag to use |
|---|---|---|---|
| `alert-resolution/SKILL.md:43` | a squash merge hides a merged branch | not found (`changes/078-.../audit/audit-a.md:128` says the paid-for facts were already inline before 078) | none: `measure/ablate.md` |
| `alert-resolution/SKILL.md:44` | a process tied by its cwd only | not found | none: `measure/ablate.md` |
| `alert-resolution/SKILL.md:45` | closing an idle session loses an unsent draft | not found | none: `measure/ablate.md` |
| `cron/SKILL.md:41` | the shared credential-variable fallback | not found (`changes/021-project-crons/plan.md` has no such line) | none: `measure/ablate.md` |
| `product-html/SKILL.md:36` | a page is a snapshot (`(2026-11-17)`) | plan 053: its record dates the owner's request for the view to 2026-11-17 and specifies refresh only on request (`changes/053-product-docs-skills/plan.md:72-76`), probable | `(plan 053)` |
| `product-html/SKILL.md:37` | a refused `.product-view` folder is someone's own (`(the renderer's guard)`) | plan 053 specifies the self-ignoring folder but never the refusal; S3 traced the refusal to `changes/078-*/audit/audit-b.md:96` (review finding 12), confirmed | `(plan 078)` |

## 6. Coupling per slice (tests under `tools/`, evals under `evals/`)

Every item is a file that imports, reads or pins text the slice changes. Synthetic fixtures (for example the `run-contract.md` stubs written by `tools/doc-audit/check.test.mjs`) are named only where their shape follows the real file.

**S4 (contract stubs, Know-how paths, product-ticket checker, retro pointers)**
- `tools/doc-audit/check.mjs:84,432-475` (`contract-ref`, error) and `:440-450` (the core headings of `run-contract.md`; a section declared in two files is an error); `check.test.mjs:288-301` (contract-ref fixtures, synthetic).
- `tools/playbooks/phase.mjs` `sectionOf()` (a `§6a` with no `## 6a.` heading throws); `phase.test.mjs:24` (the `KNOW_HOW` list of bug's real start reads: `shared/run-contract.md`, `shared/run-records.md`, `shared/run-clock.md`, `references/intake.md` and more), `:57,75` (synthetic).
- `tools/playbooks/know-how-reads.test.mjs:21,40`; `feature-development-skill.test.mjs:55-56`; `bug-resolution-skill.test.mjs:96` and the next lines (every Know-how read exists).
- `evals/product-ticket/check.mjs:3` (its usage line names its path) and the graders that run it, `evals/product-ticket/*/graders/*.md` (for example `bug-double-payment-symptom/graders/01-pointers-exist-at-commit.md:7`, `04-stamp-matches-commit.md:7`; `story-invoices-csv-export/graders/01..09`); `tools/plugin/build.mjs:21-28` and `build.test.mjs` (the plugin's `tools/` list).
- Retro pointers: `product-and-kit-skills.test.mjs:78-79`, `e2e-kit-areas.test.mjs:342`, `e2e-kit-field-gaps.test.mjs:262`, `e2e-kit-retro.test.mjs:14`, `e2e-kit-review1.test.mjs:325`, `e2e-kit-stack-learn.test.mjs:256-276`, `kit-retro-clone-worktree.test.mjs:99-108` (paths unchanged unless broken).
- Cockpit reads of `run-contract.md` by path: `tools/cockpit/playbooks.test.mjs:119-123,153,252`, `web/js/ui/playbooks.test.mjs:22`, `eos-usage.test.mjs:20` (fixture-based, unaffected by sections).

**S7 (start reads by section)**
- `tools/playbooks/phase.test.mjs:24` (bug's `KNOW_HOW` list, which includes `shared/run-clock.md`), `:105-113` (feature's `dod.md` by sections `1, 2, 4, 5`); `know-how-reads.test.mjs`; `feature-development-skill.test.mjs:55-56`; `budget.test.mjs:16,146-149` (the start diagnostic, bytes/4).
- `bug-resolution-skill.test.mjs:157` (`estimating.md` "suite's last known duration", in §2, kept if §2 is read); `lean-records.test.mjs:83` (copies `_shared/state.yaml` into a fixture run); `tools/install-skill.test.mjs:190` (`state.yaml` must exist in `_shared`).
- Host files by section: `evals/pr-feedback/tools/setup.mjs:14-15` (maps `shared/host-*.md` into the trial; path unchanged), `evals/pr-feedback/tools/gh.mjs:2`, `bitbucket.mjs:2` (fakes of what the host files use).
- `run-contract.md` §9 rows (`:80-101`); `tools/run-state/checks.mjs:61` (a comment citing "run contract §9"); `tools/cockpit/playbooks.test.mjs` (read counts, fixture-based).

**S8 (gate strings)**
- `tools/playbooks/bug-resolution-skill.test.mjs:92` (regex `` ^`G · (human|evidence) · pass: `` for 7 gates), `:93` (G1's pass text names `checks.mjs g1 <run> exits 0`), `:86-87` (gate IDs to cockpit lanes, `tools/cockpit/progress.mjs`; IDs unchanged).
- `tools/playbooks/ticket-tester-skill.test.mjs:95` (G-GREEN's pass text).
- `tools/playbooks/hyper-mode.test.mjs:70` (reads `go-ahead-to-finish.md`, the go-ahead's hyper stops).
- `tools/eval/collect.test.mjs:258-265,1011-1014` (gate IDs only; unaffected).

**S9 (owner sheets)**
- `tools/run-state/checks.mjs:155-157` (the `Facts` block); `tools/cockpit/sources/runs.mjs:38` (sheet paths); `tools/cockpit/model.test.mjs:449,1012-1018`.
- `bug-resolution-skill.test.mjs:144,159,160,223` (`assets/ship.md` wording); `design-vs-criteria-077.test.mjs:26` (go-ahead item 8); `owner-o11-075.test.mjs:16` (`assets/go-ahead.md`); `qa-layer.test.mjs:29-30` (the QA item in both ship sheets); `run-stops-and-trees.test.mjs:35` (feature ship); `hyper-mode.test.mjs:54` (both ship sheets); `feature-development-skill.test.mjs:106,107,196,248,282` (`assets/plan.md`, `assets/ship.md`); `ticket-tester-skill.test.mjs:22-25` (sheet evidence IDs must be step numbers), `:69` (the three tester sheets); `one-rulebook.test.mjs:38` (the Defaults taken line).
- Evals: the keys of `evals/feature-development/plan-scope`, `ship-verdict`, `evals/bug-resolution/ship-verdict`, `evals/ticket-tester/verdict` (the plan's list; not reopened here).

**S11a (ticket-tester phase files)**
- `tools/playbooks/ticket-tester-skill.test.mjs:14` (`phaseFiles()` reads `references/phases/`), `:19-26` (step numbers `^\d+\. \*\*` in phase files; every `E-[SP]n.m-` a sheet cites must be one), `:109-110` (the line starting `11. **Design source**` in `p1-plan.md`).
- `bug-resolution-skill.test.mjs:164-167` (reads `ticket-tester/references/phases/p2-p4-prove.md`; "stops as in step 16").
- `e2e-kit-use.test.mjs:27-29` (reads `p2-p4-prove.md`; messages name steps 14 and 16).
- `split-skills.test.mjs:44-62` (phase files exist and are named by a row or Know-how line).
- `no-size-skip.test.mjs:63` ("within step 9's time box", probable ticket-tester text).
- `tools/cockpit/sources/core.mjs:15-50` (lanes from `## S0`/`## P<n>` headings and `P<n>.` prefixes); `tools/doc-audit/check.mjs:105` (`STEP` regex: a numbered step counts as a read condition), `:361` (hint text "references/ or phases/").
- `tools/run-state/verify.mjs:474,702`, `verify.test.mjs:226` ("step 18" in comments and a test title); `checks.mjs:481` (message "p0-start.md step 4", a stale bug pointer); `ledger.mjs:1255` (comment).
- Shared and docs text: `_shared/ac-verify.md:38,46,47`, `_shared/INDEX.md:10`, `_shared/design-parity.md:3`, `references/test-plan.md:63`, the four `assets/*-brief.md`, `assets/report.md`; `docs/architecture/path-responsibilities.md:14`, `stores-and-layout.md:65`, `context-loading.md:19` (plan's list).
- `tools/eval/collect.test.mjs:743-744` and `tools/eval/retrieval.test.mjs:39-43` classify bug's pre-085 phase paths (fixtures; unaffected).

**S11b (pr-review phase files)**
- `tools/playbooks/split-skills.test.mjs:53` (pr-review's phase-to-file map); `subagent-rules-across-skills.test.mjs:39` (refuter is `eos-reviewer`, read from `p1-p3-find-refute.md`: a guard to re-point).
- `evals/retrieval/c08-review-fresh-refuter/case.yaml:7`, `graders/01-found.md:3,6`; `evals/retrieval/INDEX.md:31`.
- `pr-review/assets/reader-brief.md`, `refuter-brief.md`, `references/lenses.md`, `finding-record.md`, `example-review-sheet.md:3` (section 2).

**S12 (housekeeping C4, C6)**
- `tools/housekeeping/prune.test.mjs:7` (imports `scan`, `apply`, `summarize`), `:65,76,125` (fixtures with run files and E-IDs).
- `tools/playbooks/audit-and-machine-skills.test.mjs:21` (`prune.mjs apply`, `compress.mjs apply` named), `:66-67` (proof order, protected list, every candidate class).
- `tools/playbooks/explore-then-codify.test.mjs:302-303` (housekeeping removes browser-tool output under `eos/mcp`: the C4 class).
- `evals/housekeeping/README.md:16-19` (written by S5a at `c3dd569`: "a hand delete of C1 to C4 or a C6 folder ..." must lose C4 and C6 when S12 lands).
- `tools/plugin/build.mjs:21`, `build.test.mjs:50,66,236`, `tools/plugin/rules.test.mjs:54-56` (housekeeping excluded from the plugin; unaffected).

**S13 (light depth for size S)**
- `tools/run-state/dod-rows.test.mjs:58`; `tools/run-state/ledger.mjs:966,1170-1205` (H-1 to H-5 of `dod.md` §2, the G-LEARN close); `tools/run-state/records.test.mjs` (plan's list).
- `tools/playbooks/phase.test.mjs:105-113` (feature reads `dod.md` §1, §2, §4, §5; the closer brief is not listed); `lean-records.test.mjs:102`; `run-stops-and-trees.test.mjs:20` (`dod.md` "none is removed"); `product-and-kit-skills.test.mjs:79` (`dod.md` names the e2e-kit retro); `shared-text-075.test.mjs:43`.
- `tools/plugin/build.mjs:75`, `build.test.mjs:115-132` (the plugin rewrites `shared/dod.md`); `tools/run-state/brief.test.mjs:131` (`closer-brief.md` renders).
- `evals/regression/records-at-close/case.yaml`, `evals/regression/INDEX.md:27`.

## 7. Text assertions in `tools/playbooks/*.test.mjs` that pin a gate string or a step wording

| Test file | Lines | What it pins | Proposed class (S8/S11 decide) |
|---|---|---|---|
| `bug-resolution-skill.test.mjs` | 92 | `` `G… · (human|evidence) · pass:`` for G-PRE, G1, G-REPRO, G-HANDOFF, G2, G4, G5 | guard on structure (every gate has a pass rule): re-point to "gate ID and the check that grades it" |
| | 93 | G1's pass names `checks.mjs g1 <run> exits 0` | guard: G1 is graded by `checks.mjs g1`; keep the tool name, drop the grammar |
| | 164-167 | `ticket-tester/references/phases/p2-p4-prove.md`; "A credential the app rejects stops as in step 16" | `:165` (`X-BLOCKED`, not retried) guard, re-point the path; `:166` step pin, method |
| `ticket-tester-skill.test.mjs` | 14, 19-26 | phase files with `^\d+\. \*\*` steps; each sheet's `E-[SP]n.m-` is a step | guard on ID resolution: re-point to `references/evidence-ids.md`; the step-number half is a method pin |
| | 95 | `G-GREEN · evidence · pass:` with "build, lint and typecheck green or each failure in the baseline" | guard on content (re-test reads the checks at the fix HEAD): keep the content, drop the grammar |
| | 109-110 | the line starting `11. **Design source**` names `design-parity.md` §1 | guard on content (design spec by values); step-number anchor is a method pin |
| `e2e-kit-use.test.mjs` | 27-29 | `p2-p4-prove.md` text; messages "step 14", "step 16" | guard on content (deployed verification cites, no stack starts); re-point the path |
| `split-skills.test.mjs` | 44-62 (pr-review at 53) | phase files exist and are named by a row or Know-how line | structure pin of the old shape: replaced by the "no phase files" guard already used at `bug-resolution-skill.test.mjs:41`, `audit-and-machine-skills.test.mjs:48`, `product-and-kit-skills.test.mjs:52` |
| `subagent-rules-across-skills.test.mjs` | 39 | refuter is `eos-reviewer`, read in `p1-p3-find-refute.md` | guard: re-point the path |
| `no-size-skip.test.mjs` | 63 | "within step 9's time box and writes;" | method pin on step wording (probable ticket-tester text) |
| `kit-retro-clone-worktree.test.mjs` | 99-108 | `retro.md` routes "steps 1 and 5" through the clone tool | e2e-kit retro (owned by no slice, see section 2) |
| `one-rulebook.test.mjs` | 55 | an allow-list reason: "step 0 of each playbook gives its own contract read order" | text of the test, not of a playbook; reword when S11 lands |
| `lean-records.test.mjs` | 54-81; `ship-handoff.test.mjs:45,121`; `run-lessons.test.mjs:26`; `one-rulebook.test.mjs:34` | bug's `E-S*` evidence IDs | unaffected under D3 |
| `budget.test.mjs` | 3 | a comment ("before step 1") | wording only |

Only two assertions pin the `· pass:` grammar itself (`bug-resolution-skill.test.mjs:92-93`, `ticket-tester-skill.test.mjs:95`; `:92` and `:93` are two assertions in one test), which matches the plan's "2" if it counts test files, not assertions.
