# Token audit: feature-development, bug-resolution, ticket-tester (2026-12-09)

Read-only, static, at `6793aa3`. Word counts by `wc -w` and by `tools/playbooks/phase.mjs <playbook> <phase> | wc -w` (confirmed). Tokens = words x 1.3. Scripts used: scratchpad `load.mjs` (per-phase loads through `phase.mjs`'s own `phaseTable`/`sectionOf`) and `dup.mjs`/`dup2.mjs` (shared 6- and 8-word shingles).

## 0. Cost model and assumptions

- Every call re-reads the whole context (efficiency.md, cost model). A document loaded at phase p is paid once per main-thread call from p to the end. A call removed late in a run saves the whole context at that point (150k to 300k tokens), so **removing a late call is worth more than cutting 1,000 words of text**.
- Main-thread calls per run are not measured for the current text. Assumed (probable): FD 140, BR 150, TT 125, spread over the phases as in the tables (`calls from here`). Anchors: plan 065 measured about 250 main-thread calls per field run before the main thread delegated fix, review and verify (confirmed there); plan 069 arms 46 to 103 calls per synthetic run, all threads (confirmed there).
- Caveat: a run that compacts past 200k re-reads only `SKILL.md` and the current phase file (run-contract §4b), so savings on S0 text are an upper bound for compacted runs.
- Subagents are assumed to load the always-loaded rules too (probable; EFF-24 first turns of 10k to 15k fit).

## 1. Main-thread load per phase (words)

Always loaded: `rules/core.md` 792 + `rules/delivery.md` 613 + `rules/bootstrap.md` 179 = **1,584**.

### feature-development (SKILL.md 2,589; entry 4,173 with rules)

| Phase | Files read on entry (words) | Phase | Context docs after | Calls from here | Re-read tokens |
|---|---|---|---|---|---|
| S0 | steps §S0 292, contract §intro 129, §1 951, §2 540, §4 2,663, §6 668, §8 62, estimating 542 | 5,847 | 10,020 | 140 | 1,064k |
| P1 Map | steps §P1 143, map-brief 774, subagents 648 | 1,565 | 11,585 | 125 | 254k |
| P2 Plan | steps §P2 189, assets/plan 602, sheets 1,894, ac-verify §1 936, design-parity §5 124 | 3,745 | 15,330 | 115 | 560k |
| P3 Build | steps §P3 156, build-brief 1,037, workspace §2a 1,068 | 2,261 | 17,591 | 100 | 294k |
| P4 Review | steps §P4 224, review-brief 1,264 | 1,488 | 19,079 | 85 | 164k |
| P5 Tests | tests.md 1,403, qa-brief 472 | 1,875 | 20,954 | 70 | 171k |
| P6 Ship | steps §P6 232, assets/ship 580, outward 1,399 | 2,211 | 23,165 | 40 | 115k |
| Finish | dod.md 1,324 (step 15; the table says "none", so `phase.mjs` prints nothing) | 1,324 | 24,489 | 15 | 26k |
| **Total** | phase files 20,316; with SKILL.md and rules 24,489 (about 31.8k tokens) | | | | **about 3.4M per run** (incl. 4,173 x 140 calls for SKILL+rules) |

On trigger, not counted: verify-first 156, evaluation-only 63, resume 875, hyper 1,722, validate 181, qa-judge-brief 297, qa.md After the hunt 314 (likely whole 1,535), host-<pr_host> 1,420 to 2,175, watch 282, exceptions 989.

### bug-resolution (SKILL.md 2,252; entry 3,836 with rules)

| Phase | Files read on entry (words) | Phase | Context docs after | Calls from here | Re-read tokens |
|---|---|---|---|---|---|
| P0 | p0-start 913, contract §intro 129, §1 951, §2 540, §4 2,663, §6 668, Before the first sheet 95, estimating 542 | 6,501 | 10,337 | 150 | 1,268k |
| P1 | p1-reproduce 1,951, knowledge 183, investigate-brief 959, subagents 648 | 3,741 | 14,078 | 135 | 657k |
| P2 | p2-diagnose 688, diagnose-brief 681 | 1,369 | 15,447 | 110 | 196k |
| P3 | p3-go-ahead 699, sheets 1,894, messages 215, go-ahead 931, ac-verify §1 936, design-parity §5 124 | 4,799 | 20,246 | 100 | 624k |
| P4 | p4-fix first section 256, fix-brief 1,201 | 1,457 | 21,703 | 85 | 161k |
| P5 | p5-review 436, review-brief 1,264 | 1,700 | 23,403 | 70 | 155k |
| P6 | p6-verify 1,220 | 1,220 | 24,623 | 55 | 87k |
| P7 | p7-ship 430, ship 844, ticket-comment 170, outward 1,399 | 2,843 | 27,466 | 40 | 148k |
| Finish | finish 261, dod 1,324, closing 651 | 2,236 | 29,702 | 20 | 58k |
| **Total** | phase files 25,866; with SKILL.md and rules 29,702 (about 38.6k tokens) | | | | **about 4.1M per run** |

On trigger: fidelity-judge-brief 435, repro-sheet 373, handoff-sheet 611, reproduction 2,454 and diagnosis 1,329 (when the main thread reads them), example-go-ahead 1,283 (only when unclear), workspace 3,201 (only when the main thread makes the fix tree), hyper, resume, host file, exceptions.

### ticket-tester (SKILL.md 1,856; entry 3,440 with rules)

| Phase | Files read on entry (words) | Phase | Context docs after | Calls from here | Re-read tokens |
|---|---|---|---|---|---|
| S0 | s0-start 363, contract §intro 129, §1 951, §2 540, §4 2,663 | 4,646 | 8,086 | 125 | 755k |
| P1 | p1-plan 1,103, plan-brief 530, estimating 542, subagents 648, contract §6 668, Before the first sheet 95, §8 62 | 3,648 | 11,734 | 115 | 545k |
| P2-P4 | p2-p4-prove 1,398, prove-brief 1,053 | 2,451 | 14,185 | 95 | 303k |
| P5 | p5-verdict 702, checks-and-proofs §5 208, sheets 1,894, final-message 637, outward 1,399, final-sheet 1,032, example-final-sheet 733 | 6,605 | 20,790 | 70 | 601k |
| P6 | p6-fix 506, fix-to-green 1,976, fix-sheet 575, fix-brief 419, fix-b-brief 656, review-brief 1,264 | 5,396 | 26,186 | 45 | 316k |
| Finish | finish 370, dod 1,324, report 320 | 2,014 | 28,200 | 15 | 39k |
| **Total** | phase files 24,760; with SKILL.md and rules 28,200 (about 36.7k tokens) | | | | **about 3.1M per run** (P6 only when a fix is asked) |

On trigger: sheets 1,894 + plan-sheet 497 at step 13 (P1), layout 555, hyper, resume, host file, exceptions.

**S0 load against the target** (context-loading §1: S0 load ≤ 6,000 tokens): FD 2,589 + 5,847 = 8,436 words (about 11.0k tokens), BR 2,252 + 6,501 = 8,753 (about 11.4k), TT 1,856 + 4,646 = 6,502 (about 8.5k). Run-contract §1+§2+§4 alone is 4,154 words in all three (confirmed). Plan 076's audits proposed a 1.2k to 2k-word S0 contract core; it was not done (`changes/076-outcome-contracts/audit/feature-development.md` §6, `ticket-tester.md` §5).

**Document re-reads are about 3 to 4M tokens per run**, against field runs of about 15 to 41M tokens (EFF-29 baseline 19.2M per bug run; plan 069 arms 5 to 19M). That matches EFF-23 (playbook documents about 10 %). The larger lever is main-thread calls at high context (§4, §5).

## 2. Subagent loads (words before real work; brief + what it is told to read now + agent type; rules 1,584 not included)

| Playbook | Subagent (type) | Brief | Reads at start | Total | Notes |
|---|---|---|---|---|---|
| FD | Map + plan draft (eos-investigator 705, or general-purpose with a design) | map 774 + plan-draft 373 | design-parity §1 705 (+top 278), ac-verify §2 979, ac-verify §1 936, estimating §2 about 370, assets/plan 602 | about 5,700 | plus intake, maps, code |
| FD | Build (eos-executor 633) | 1,037 | plan sheet, impact map by range; browser-testing 2,596 when a screen is checked; tests §4 on continuation | about 1,700 (+2,600) | lean |
| FD/BR/TT | Reviewer (eos-reviewer 186) | review-brief §2 618 | review-standards 1,710 | about 2,500 | keep (review-cost-accepted) |
| FD/BR | QA (eos-executor 633) | qa-brief 472 | qa 1,535, ac-verify 3,125, design-parity 1,731, browser-testing 2,596 | about 10,100 | |
| BR | Reproducer (eos-executor 633) | investigate 959 | p1-reproduce 1,951, reproduction 2,454, knowledge 183; on step: evidence-records 1,161, workspace §2a/§2b/§3 about 2,850, browser-testing 2,596, ac-verify §2 979 | about 6,200 (+7,600 by step) | audit 076: about 13,000 |
| BR | Fidelity judge (eos-reviewer) | 435 | intake items, spec | about 620 | |
| BR | Diagnosis (eos-investigator) | 681 | p2 688, diagnosis 1,329, p3 about 250, design-parity §1/§5 821, evidence-records 1,161 | about 5,600 | |
| BR | Fix (eos-executor) | 1,201 | p4 771, workspace §2a/§2c/§3 about 2,520; at step 20: p6 1,220, ac-verify 3,125, design-parity §3/§6 437 | about 5,100 (+4,800) | |
| TT | Plan reader | 530 | p1-plan 1,103, test-plan §0-§6 about 2,250, ac-verify §1/§1a 936, design-parity §1 705 (on step), subagents 648 | about 6,900 | |
| TT | Prove (eos-executor) | 1,053 | p2-p4-prove 1,398, checks-and-proofs §1-§4 2,540, ac-verify §2-§4 1,983, qa 1,535; on step: workspace about 2,850, layout 555, design-parity 1,731, browser-testing 2,596, subagents 648 | about 9,100 (+8,400) | largest subagent load |
| TT | Fix A / Fix B (eos-investigator / eos-executor) | 419 / 656 | p6-fix 506; fix-to-green §1-§2 483 / §3-§4 569, workspace §2a/§2c 1,334 | about 2,100 / 3,700 | |

## 3. Duplication

**Literal** (shared 8-word runs, `dup.mjs`, confirmed): low between SKILL.md, phase files and shared files (FD: SKILL.md and map-brief 18, SKILL.md and plan.md 10). The repeats are inside the briefs: BR investigate-brief / fix-brief 240 shingles, investigate / diagnose 133, diagnose / fix 128; TT fix-brief / fix-b-brief 160, prove / fix-b 85, final-sheet / example-final-sheet 60. The main thread loads every brief it renders, so each brief's boilerplate (Ledger lines, Never, Browser, Return, ceiling) is in its context two to four times (about 300 to 500 words each time, probable).

**Same rule, reworded** (read, probable unless marked):
| Rule | Where it is stated in one main-thread load | Words |
|---|---|---|
| Any commit after the proof reruns `verify.mjs checks` and `suite` | FD SKILL.md:31, :52, :113 (step 14 summary), steps.md step 14, tests.md §4 (confirmed by reading) | about 180 |
| Review cap 3 rounds, stop at first with no C/H | FD SKILL.md:60, :103, steps.md step 10, review-brief.md §1, tests.md §4, R-REV-01 | about 120 |
| The machine is shared: worktrees kept, held port waited, services left up | FD SKILL.md:39, :53, :117, tests.md §2, dod.md §1, workspace §3 item 8 | about 150 |
| Subagent continued by its ID, never replaced | FD SKILL.md:54, steps.md step 9, tests.md §4, SKILL.md:117/119, dod.md §1, R-AGT-02 | about 90 |
| G4 / G3.4 pass conditions and `open`/`repro_open` scope | BR SKILL.md:31, :33 and p6-verify.md:14 gate line; FD SKILL.md:31 and tests.md §5 (confirmed by reading) | about 200 (BR), 120 (FD) |
| Label format `(confirmed, E-<id>)` | run-contract "Before the first sheet", sheets §7 (the canonical one), plan-draft-brief item 3, build-brief Return, plan.md, ship.md, validate.md (13, 15, 8 mentions) | about 150 |
| P-AC/P-DESIGN/P-REGRESSION definitions | R-PROOF-01 (always loaded) and each SKILL.md Done when (FD about 450 words, BR about 500, TT about 420) | the tool mapping is playbook-specific and stays; about 100 to 150 restate R-PROOF-01 |

## 4. Reads made just in case

| # | Read | Why it is not needed then | Words | Label |
|---|---|---|---|---|
| J1 | FD P2: ac-verify §1, design-parity §5, assets/plan.md | By default the map investigator drafts the plan and reads these itself (steps.md step 6, plan-draft-brief Read items 3 to 5); the main thread "prints it as drafted". Needed only when the main thread drafts (small change). | 1,662 | confirmed |
| J2 | FD/BR/TT S0: contract §1 "The session is the main thread" multi-run paragraph | Only for a request with several subjects | about 230 | confirmed |
| J3 | S0: contract §2 missing-binding defaults | Only when a binding is missing; a tool could print the default taken | about 380 | confirmed |
| J4 | S0: contract §4 prose that describes what `ledger.mjs new/append` already does (Folder, Create, actor, layout-2 history) | The tool does it; the agent needs the command and the `state:`/`back:` conventions | about 500 | probable |
| J5 | FD S0 / BR P0 / TT P1: contract §6 progress line | `stop_at_min` and the snapshot are computed by tools; the format line and "one per message" suffice at S0 | about 500 | probable |
| J6 | TT P5: example-final-sheet.md | The cell says "when step 23 fills the sheet", but `phase.mjs` skips only "only when", so it always prints; it repeats final-sheet.md (60 shingles) | 733 | confirmed |
| J7 | TT P6: fix-b-brief at entry | Needed only after G-FIX passes | 656 | confirmed |
| J8 | TT P6: fix-to-green §3, §4 | Steps 26 to 28 run in the fix-B subagent, which reads them | 569 | confirmed |
| J9 | BR P1: p1-reproduce lines 7 and 28 (steps 7 and 9, reproducer only) | The subagent reads them; the main thread runs step 8 and the G1 evaluation | about 300 | confirmed |
| J10 | All briefs read whole by the main thread to fill braces | The main thread needs the slots and the Return line, not the acceptance items | FD about 2,900, BR about 4,000, TT about 3,300 | probable |

## 5. Records the agent writes that a tool re-reads or could derive

| # | Record | Written by | Read by | Derivable? | Label |
|---|---|---|---|---|---|
| R1 | report.md DoD H-1 to H-3, H-5 rows | agent, "copied as printed" from `ledger.mjs validate` (dod.md §2; ledger.mjs:1139 prints "paste into report.md") | cockpit, audits | yes: the tool already computes them | confirmed |
| R2 | report.md DOD-1, 3, 4, 5, 6, 7, 9 rows (BR closing.md:33-41) and FD/TT Done-when rows | agent | G-DOD, audits | yes: `checks.mjs g1/ac/design/g4/review`, side_effect and answer lines, the E-S5 recheck | confirmed (sources), probable (effort) |
| R3 | report.md Timeline rows, Deviations list | agent (dod.md §3; the rows "are printed from the ledger's gate times") | audits | yes: `tools/run-log/story.mjs` and the `deviation: true` lines | probable |
| R4 | `verification/ac-matrix.md` rows plus one `evidence` line per AC duplicating each row (FD tests.md §5, ac-verify §4 "Each row also gets an evidence ledger line") | agent / subagent | `checks.mjs ac`, `proof` | mostly: the AC list is `intake.md`, the stamps are `verify.mjs` rows; only the AC-to-spec mapping and proxy notes need the agent (one `AC-n <path>` per line in `work/specs.txt`/`e2e.txt`) | probable |
| R5 | design-parity.md parity-spec column | agent / QA | `checks.mjs design` | same mapping as R4 | probable |
| R6 | BR `## Bindings` list of intake.md (p0 step 3) | agent | E-S3, sheets | yes: the resolver knows each binding and its source (audit 073 p0:27) | probable |
| R7 | BR E-S5 main-checkout snapshot and its rechecks E-S5-<n> at each hand-back | agent | DOD-9 | yes: a start snapshot by `ledger.mjs new` and a check in `validate`/close (audit 073 p0:29, p1:35) | probable |
| R8 | `stop_at_min` (elapsed at the answer + 1.5 x estimate) | agent, on the go-ahead pass line | `budget`, X-BUDGET | yes: `append` can compute it from `estimate_min` | probable |

## 6. Refusal and retry loops

- `ledger.mjs append` refusals are actionable (field, verbatim, deviation ID, snap given by hand, fail without summary, verdict mismatch, G1/G2/G3.4/G4 proof gates) and print what to do (confirmed by reading). Each retry is still a main-thread call at full context.
- **Label lines**: append `--check` prints one `label:` line per unlabelled fact and never refuses, but the contract says to fix them by Edit before printing. Plan 069's fix arm: 118 owner-facing label lines over 8 trials, 88 of them in `report.md` (confirmed, `changes/069-artifact-loop/measure/arms-r2.txt`); EFF-37: 5 to 15 fix-up calls a run before plan 076 (probable). Most land at Finish, at the run's largest context.
- **Proof gates** (`checks.mjs proof/ac/design`): messages name the row and the fix (proof.mjs:194-238, confirmed). The loop source is the hand-written matrix: a Test cell must name the path `verify.mjs` ran, so a path written differently fails, is fixed and re-appended (probable).
- **`verify.mjs suite`** refuses while any `process` line is up (EFF-09) and stamps its SHA: any later commit, including a spec-only commit from the QA subagent after the suite, forces a full rerun (verify.mjs:835, confirmed). Ordering is already in tests.md §3; not a text gap.
- **`checks.mjs review`** fails when a non-test file changed after the reviewed head; a fix after review reopens review for that diff once (EFF-10). Bounded; keep.
- Audit gap: `changes/036-lean-run-records/measure.mjs:24` classifies run documents by `/runs/[^/]+-r\d+/`, the pre-plan-070 run name; runs are now `<playbook>-<yyyymmdd>-<4 hex>`, so today it would count a run's own documents as `work` or `playbook-docs` (confirmed by reading). Fix it before using it to confirm any proposal below.

## 7. Proposals, ranked by saving per run

Saving = removed words x 1.3 x main-thread calls from that point, plus removed calls x context at that point. "Calls" are the assumptions of §0, so every figure is **probable** unless the row says otherwise; word counts are confirmed.

| Rank | Proposal | Files (line) | Saving per run (tokens) | Risk to a bar or limit | Label | How an audit confirms it |
|---|---|---|---|---|---|---|
| 1 | **report.md written by a tool**: `ledger.mjs report <run>` (or `validate --write`) writes the DoD table (H rows it already prints; DOD rows from `checks.mjs g1/ac/design/g4/review/proof`, side_effect and answer lines), the Timeline from the gate times and the Deviations list, each line labelled with its evidence ID. The agent writes Outcome, Claims, Not done, Next. | `playbooks/_shared/dod.md` §2 (table rule), §3; `bug-resolution/assets/closing.md:29-45`; `ticket-tester/assets/report.md`; FD SKILL.md:117; `tools/run-state/ledger.mjs:966-990, 1139` | 5 to 12 fewer Finish calls at 150k to 250k context (audit 073: G-DOD 10 to 20 calls; plan 069: 88 of 118 label lines in report.md) = **about 0.9M to 2.5M** per run, each playbook | none: the rows come from the same checks the gates use; R-EVID-01 labels are written by the tool; G-DOD still refuses an unmet item | probable | main-thread calls from the first Finish call to `status` set; `label:` lines on report.md (`collect.mjs`, measure.mjs) |
| 2 | **AC matrix and per-AC evidence from the stamps**: `work/specs.txt` and `work/e2e.txt` lines carry `AC-n <path>` (and parity rows their D/screen ID); `checks.mjs ac --write` builds `verification/ac-matrix.md` from `intake.md` + the verify block + answer lines, fills the design record's spec column, and emits the `evidence` lines with the gate's batch. The agent adds only proxy and manual-check notes. | FD `references/tests.md` §1, §5; `_shared/ac-verify.md` §4 ("Each row also gets an evidence ledger line"); BR `references/phases/p6-verify.md`; TT `references/checks-and-proofs.md` §2-§4; `tools/run-state/proof.mjs` | FD main thread: 3 to 6 calls at 150k to 200k (matrix write, evidence batch, refused G3.4 and fix) = **0.5M to 1.2M**; BR/TT in the fix and prove subagents at 60k to 100k: **0.2M to 0.5M** | none if the tool refuses an AC with no stamped test, as `checks.mjs ac` does; the "row reaches the state it names" judgment stays with the QA subagent and review (ac-verify §4) | probable | calls between the QA return and the G3.4 pass; count of refused G3.4/G4 appends |
| 3 | **Briefs rendered by a tool**: `brief.mjs render <template> <run> --set key=value` (or `phase.mjs --brief`) fills the braces from state.yaml, bindings and named slots, writes `subagents/<name>-brief.md`, runs `checks.mjs brief`, and prints only the unfilled slots and the Return line; the main thread no longer reads the whole brief (J10). | the "Read on entry" cells naming `assets/*-brief.md` and `shared/qa-brief.md`, `review-brief.md` §2: FD SKILL.md:72-76, BR SKILL.md:72-77, TT SKILL.md:69-72; `tools/run-state/checks.mjs:583` (brief check) | FD about 0.37M, BR about 0.53M, TT about 0.31M (brief words x calls after each dispatch phase) plus one Write of 600 to 1,200 output tokens per dispatch | none: the subagent gets the same brief; an unfilled slot is refused as `verify.mjs` refuses one | probable | main-thread Read/Bash output tokens on `assets/*-brief.md`; phase.mjs output size |
| 4 | **A run-contract S0 core of about 1,800 words**: keep S0 order, resolver line, named roots in one line each, the proxy rule, `ledger.mjs new`, the ledger kinds table (EFF-05), Complete and current, §4b; move to their triggers J2 (multi-subject), J3 (missing binding; or proposal 5 prints it), J4 (what the tools already do), J5 (§6 detail, with R8 computed by `append`). | `playbooks/_shared/run-contract.md` §1 (line 31 paragraph), §2 (lines 50-58), §4 (Folder, Create, Layout prose), §6; the S0/P0/P1 cells of the three SKILL.md tables | about 2,300 words x 1.3 x 140/150/115-125 calls = FD **0.42M**, BR **0.45M**, TT **0.37M** (upper bound when the run compacts) | none to the bars; keep every field format the appends use, or refused appends rise (EFF-05) | words confirmed, saving probable | first-turn context after `phase.mjs` S0 (`budget.test.mjs` reports the S0 load); refused appends per run |
| 5 | **S0 and hand-back records by tools** (R6, R7, R8): the resolver or `ledger.mjs new` writes `## Bindings` with sources and defaults; `ledger.mjs new` snapshots each main checkout's HEAD and porcelain count, and `validate` / the close compares them (DOD-9); `append` computes `stop_at_min` from `estimate_min` on the go-ahead pass and prints the progress line's values. | BR `references/phases/p0-start.md` steps 3, 5, 6; `p1-reproduce.md` (G-REPRO recheck), `finish.md`; run-contract §6; `_shared/estimating.md` §3 | BR: 2 to 4 calls at about 40k, 3 to 5 rechecks at 100k to 250k = **about 0.5M to 0.9M**; FD/TT (scope line, stop_at_min, footing): **0.1M to 0.3M** | none: strengthens the "no tracked change before go-ahead" limit (a tool snapshot replaces a hand claim); R-DEL-02 still fires at `stop_at_min` | probable | calls before the scope line; E-S5-n lines disappear; X-BUDGET still fires in a replay |
| 6 | **Trigger-only reads**: FD P2 drops J1 unless the main thread drafts (mark them `only when the main thread drafts the plan`); TT P5 marks example-final-sheet `only when` (J6); TT P6 moves fix-b-brief to after G-FIX (J7) and reads fix-to-green §1, §2, §5, §6 only (J8); BR P1 reads p1-reproduce without steps 7 and 9 (J9, by a named section). | FD SKILL.md:73; TT SKILL.md:71-72; BR SKILL.md:72; `tools/playbooks/phase.mjs` (already honours `only when` and sections) | FD **0.25M**; TT 733 x 1.3 x 70 + 1,225 x 1.3 x 45 = **0.14M**; BR 300 x 1.3 x 135 = **0.05M** | none: each file is still read when its step runs; the plan's proof methods are still read by whoever drafts | confirmed (words, cells), probable (calls) | `phase.mjs <pb> P2/P5/P6 | wc -w` before and after |
| 7 | **One statement per rule**: in each SKILL.md keep the Done when and the gate once; let phase files cite "Done when 3" instead of restating the rerun-after-commit, review cap, shared-machine and continue-by-ID rules (§3 table). | FD SKILL.md:31, 39, 52-54, 60, 103, 113, 117; steps.md steps 9, 10, 14; tests.md §4, §5; BR SKILL.md:31-33, p6-verify.md:14 | about 600 words FD, 300 BR: FD **0.11M**, BR **0.06M**, TT small | none if the hard limits and gotchas stay in SKILL.md (they are the canonical place); phase files cite them | probable | `wc -w` of SKILL.md and phase files |
| 8 | **Prove subagent reads by step**: TT prove-brief reads now checks-and-proofs §1 only, and §2-§4, ac-verify §2-§4 and qa.md when steps 16, 17, 19 start | `ticket-tester/assets/prove-brief.md:8-14` | up to about 4,000 words x 1.3 x the calls before those steps; **0.1M to 0.3M** per prove dispatch (EFF-24: an editing subagent reads a median 57k before its first edit) | none | probable, needs a transcript check | subagent tokens before its first spec run |

Not proposed: trimming `review-standards.md` or the review brief (memory: review cost accepted); narrowing which lines need a label (R-EVID-01 is the owner's rule; proposal 1 cuts the label work instead); moving proof refusals to reports (they are outcomes, EFF-37 keeps them); skipping the suite rerun after a spec-only commit (that weakens P-REGRESSION).

## 8. Gaps

- No real-run transcript was read (the brief forbids other projects' transcripts), so main-thread calls per phase, compaction points and label-fix calls are assumptions anchored on plans 065, 069 and 073; every saving above is probable until a run audit replays it (EFF-29).
- `changes/036-lean-run-records/measure.mjs:24` still matches the old `-r<N>` run names (confirmed); fix it before the owner's audit, or proposal 1 to 6's effects will be misclassified.
- FD's phase table says Finish reads "none" while step 15 reads `shared/dod.md` (SKILL.md:78, :117, confirmed): `phase.mjs feature-development Finish` prints nothing, so the read is not counted by `budget.test.mjs`.
- TT's P5 cell reads example-final-sheet "when step 23 fills the sheet", which `phase.mjs` treats as always (confirmed); the intent (on demand?) is the owner's call.
- Whether subagents load the always-loaded rules (1,584 words per call) was not checked; if they do, that is about 2k tokens x every subagent call, outside these playbooks' text.
- The eval's +15 to 30 % per phase (`evals/feature-development/RESULTS.md`, 2026-12-09) is subagent tokens per trial with the whole folder; it does not separate the Plan phase's extra reads from the map's new record, so proposal 6's FD share cannot be checked against it without a new arm.
