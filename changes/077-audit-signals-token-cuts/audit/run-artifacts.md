# Run artifacts audit: feature-development, bug-resolution, ticket-tester

Date: 2026-12-09. Read-only; nothing in the repository changed. Core at `6793aa3`.

Purpose: each artifact these three playbooks write must serve (a) a tool that refuses a gate, (b) the owner at a decision stop, or (c) a later audit (run-audit and eval-driven development). Agreed principle: keep what audits need (what happened, the proof, what to improve); cut what restates the ledger or a check anyone can rerun.

Labels: **confirmed** = read in the cited file and line; **probable** = inferred from templates or from code paths not run.

Abbreviations: FD feature-development, BR bug-resolution, TT ticket-tester. RC = `playbooks/_shared/run-contract.md`. Size class: S at most about 15 lines (template-bounded), M 15 to 80, L over 80 or unbounded, B binary.

**Size classes are probable throughout.** They come from the templates' own bounds, not from real runs. The only real runs of these playbooks are in other Vault projects (three), which I did not open ([R-PROJ-01]). The `engineering-os` Vault project holds none.

---

## 0. What readers exist today (the basis for every "read later by")

| Reader | Reads from a run | Source |
|---|---|---|
| `ledger.mjs append` (gate refusals) | `intake.md`, `evidence/G1.md`, `evidence/repro/`, `evidence/final.md`, `verification/ac-matrix.md`, `verification/design-parity.md`, `evidence/F<n>.md`, `work/layout/d-rows.md`, `work/test-plan.md`, `subagents/fidelity-judge.md`, the ledger | ledger.mjs:446, 451-472; proof.mjs:4-12, 74, 128-131, 169, 285, 304; checks.mjs:398-414, 455 (confirmed) |
| `verify.mjs` | `approved-files.txt` (related tests), `evidence/G1.md` (failing assertion), `baseline` lines, `evidence/baseline-*.txt`; it writes `evidence/final.md` | verify.mjs:4, 600-612, 720-730 (confirmed) |
| `checks.mjs files` | `approved-files.txt` | checks.mjs:4; workspace.md:29 (confirmed) |
| `checks.mjs outward` / validate H-2 | `answer` and `side_effect` lines | checks.mjs:8; dod.md:23 (confirmed) |
| label/render check on append | `sheets/`, `report.md`, `final-message.md` only (records under `evidence/`, `verification/` and `work/` get no labels) | ledger.mjs:539-558; RC:64 (confirmed) |
| `collect.mjs` (run-audit P1) | `state.yaml`, the ledger, digests, transcripts, `final-message.md`, `approved-files.txt`, `evidence/*changed*.txt` | collect.mjs:1-5, 1179, 1232 (confirmed) |
| run-audit judges | `state.yaml`, `intake.md`, `sheets/`, `report.md`, `final-message.md`; the ledger by grep; the transcript by search; other files only by following a citation (J3) | judge-rubric.md:15-18, 29 (confirmed) |
| `outcomes.mjs` | `state.yaml`, the ledger, digests | outcomes.mjs:1-14 (confirmed) |
| cockpit | `intake.md` (Summary), `report.md` (Outcome, Not done, Next), `verification/ac-matrix.md`, `evidence/F<n>.md`, `sheets/<kind>.md`, the gate `ask` | cockpit/sources/runs.mjs:38, 59, 103-114, 146-156, 262-270 (confirmed) |
| `log.mjs brief` / `story.mjs` | `logs/notes.yaml`, digests, `verification/ac-matrix.md`, `report.md`, `evidence/<F>.md` | story.mjs:113-126, 241, 301, 445-455 (confirmed) |
| housekeeping prune C9 (after merge) | keeps only the core files, `verification/ac-matrix.md`, `sheets/`, `ship/`, `evidence/G1.md`, `evidence/repro/` and pinned files; deletes everything else | prune.mjs:32-33, 133-134 (confirmed) |

---

## 1. Inventory and verdicts

Verdict key:
- **keep**
- **merge → X**: fold the content into X and stop writing the file
- **cut**: stop writing it (the reason is given)
- **derive**: a tool already computes it, or could

### 1.1 Core files (all three playbooks)

| # | Artifact | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|
| 1 | `state.yaml` | `ledger.mjs new`/`append`; main thread for `repos` and `handoff` | S | every tool, resume, cockpit | **keep** | RC:46-50 (confirmed) |
| 2 | `ledger.jsonl` | main thread through `ledger.mjs`; subagents through `*-lines.txt`; `process` lines by the starter | M-L | every tool, run-audit, outcomes | **keep** | RC:62-76 (confirmed) |
| 3 | `intake.md` | FD main S0 (steps.md:8); BR main P0 (p0-start.md:29); TT plan subagent (p1-plan.md:7) | M | `checks.mjs g1`, `ac` and `proof` (criteria), `hyperShip` design-link check, cockpit title, judges | **keep** | proof.mjs:73-74; checks.mjs:357-414 (confirmed) |
| 3a | BR `## Bindings` list in `intake.md` | main | S | only its defaults matter, and those are on the go-ahead sheet | **merge → Defaults taken on the sheet** | p0-start.md:28 (confirmed); the bindings are rerunnable from `project.yaml` (probable) |
| 4 | `report.md` | main at Finish | M | owner (from the final-message pointer), cockpit (Outcome, Not done, Next), story, judges, validate H-5 | **keep, trimmed** (rows 4a to 4d) | dod.md:38-47; runs.mjs:146-156 (confirmed) |
| 4a | report "Timeline and rework" phase rows | main, copied from the tool | S | audit | **derive**: `log.mjs phases <run>` already prints them from gate times | dod.md:42; log.mjs:954-961; story.mjs:190-202 (confirmed) |
| 4b | report "Deviations" section | main | S | audit | **derive**: grep the `deviation: true` lines; the gate snap carries their count | dod.md:45; RC:62, 101 (confirmed) |
| 4c | report DoD rows H-1, H-2, H-3, H-5 | main, "copied as printed" from validate | S | audit | **derive**: validate prints them | dod.md:28 (confirmed) |
| 4d | BR closing sections Problem, Affected components and Reproduction | main | M | judges | **merge → pointers** to `intake.md`, `work/context-map.md` and `evidence/G1.md`; they restate those files | closing.md:7-14 (confirmed) |
| 5 | `final-message.md` | main | S-M | owner, `collect` R-EVID-01, validate's uncited-evidence warning, artifacts sync | **keep** | collect.mjs:1232; ledger.mjs:570-585 (confirmed) |

### 1.2 Sheets (owner at a stop)

| # | Artifact | Playbook | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|---|
| 6 | `sheets/plan.md` | FD | investigator drafts it, or main for a small change | M | owner G1.9; build brief, QA brief and review brief as "what the change must do"; judges J5 | **keep** | steps.md:18; build-brief.md:9; tests.md:13 (confirmed) |
| 7 | `sheets/validate.md` | FD (only on a choice) | main | S | owner G-VALIDATE | **keep** | steps.md:29 (confirmed) |
| 8 | `sheets/ship.md` | FD, BR | main | M | owner G4.4 / G5; cockpit | **keep** | steps.md:33; p7-ship.md:5 (confirmed) |
| 9 | `sheets/go-ahead.md` | BR | main, printing `options.md` | M | owner G2; fix brief | **keep** | p3-go-ahead.md:5 (confirmed) |
| 10 | `sheets/repro.md`, `sheets/handoff.md` | BR | main | S-M | owner G-REPRO / G-HANDOFF | **keep** | p1-reproduce.md:32; p2-diagnose.md:14 (confirmed) |
| 11 | pre-flight and fidelity questions (`sheet: preflight` / `fidelity`) | BR | main | S | owner | **keep** (RC:53: every answered sheet is written as printed) | p1-reproduce.md:11-15, 30 (confirmed) |
| 12 | `sheets/plan.md`, `sheets/final.md`, `sheets/fix.md` | TT | main | M | owner G-ASK / G-REPORT / G-FIX | **keep** | p1-plan.md:17; p5-verdict.md:7; p6-fix.md:5 (confirmed) |
| 13 | `sheets/message-G-REPORT.md` | TT | main | S | owner (what was printed) | **keep** (small; it is the stop as the owner saw it) | p5-verdict.md:7; final-message.md:5-7 (confirmed) |

### 1.3 `ship/` (what left the machine)

| # | Artifact | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|
| 14 | `ship/pr-<repo>.md`, `ship/ticket-comment.md` (FD, BR, TT) | main | S-M | render check; owner; R-OUT-01 audit; kept by prune | **keep** | RC:54; steps.md:33; prune.mjs:32 (confirmed) |

### 1.4 `verification/` (read by the gate tools)

| # | Artifact | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|
| 15 | `verification/ac-matrix.md` | FD main (tests.md:48); BR fix subagent or main (p6-verify.md:12); TT proof subagent (p2-p4-prove.md:24) | M | `checks.mjs ac`, `proof` and `verdict`; `hyperShip`; cockpit; story; next re-test (test-plan.md:104); kept by prune | **keep** | proof.mjs:128-131; checks.mjs:357 (confirmed) |
| 16 | `verification/design-parity.md` | FD map investigator, then main; BR diagnose investigator; TT plan subagent, then the proof subagent | S-M | `checks.mjs design`, `proof` and `verdict` | **keep** (C9 deletes it after merge; see §3 M11) | proof.mjs:4-8, 169; design-parity.md:65-80 (confirmed) |

### 1.5 `evidence/`

| # | Artifact | Playbook | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|---|
| 17 | `evidence/final.md`: the verify block | all | `verify.mjs` (tool) | M | `checks.mjs g4`, `proof` and `verdict`; G4/G3.4/G-AC refusals | **keep** | verify.mjs:4; proof.mjs:269, 304 (confirmed) |
| 17a | `final.md` lines written by hand: "Last review round read … Same as HEAD", the "QA layer" row, the "AC matrix n/m" row | BR | main | S | the review line is what `checks.mjs review` reads; the matrix and `subagents/qa.txt` hold the rest | **cut**: they restate the `review` line (which `checks.mjs review` already compares with HEAD), the matrix counts and the judge's return | evidence-records.md:59, 70-71; proof.mjs:10 (confirmed) |
| 18 | `evidence/baseline-<repo>-<sha>-<n>.txt` | all | `verify.mjs` | S | `verify.mjs` (reuse), the `baseline` line | **keep** | verify.mjs:720-730; workspace.md:40 (confirmed) |
| 19 | `evidence/red-<ac>.txt` | FD | build executor | S | no tool. `collect` R-TEST-01 uses the digests, whose check list is capped. Change-mode verify has no regression row, so nothing reruns the red later. | **keep**: the only durable red-first proof for FD | build-brief.md:19, 27; collect.mjs:75-86 (R-TEST-01 block); verify.mjs:13-16 (confirmed) |
| 20 | `evidence/G1.md` | BR | reproducer | M | `checks.mjs g1`, `verify.mjs` (failing assertion), calibrate, kept by prune | **keep** | evidence-records.md:5-35; checks.mjs:398-414 (confirmed) |
| 21 | `evidence/repro/` (spec, output, `attempts.md`, `exploration.md`) | BR | reproducer | M | `checks.mjs g1`, fidelity judge, the main thread on a ceiling, kept by prune | **keep** (`attempts.md` is also an effort signal) | p1-reproduce.md:23, 28; prune.mjs:32 (confirmed) |
| 22 | `evidence/E-S8.md` (environment and probe) | BR | main | S | G-PRE; audit (environment failures, "not the agent's fault") | **merge → `evidence/E-S8-preflight.md`**: one record for step 8 | p1-reproduce.md:8-13 (confirmed); merge value probable |
| 23 | `evidence/E-S8-preflight.md` | BR | main | S-M | G-PRE gate; the reproducer brief's settled inputs | **keep** | p1-reproduce.md:9-15, 19 (confirmed) |
| 24 | `evidence/E-S15-hyper.md` | BR, hyper only | main | S | owner. The stops are already printed on the sheet "above the Facts". | **merge → the G2 gate `summary`** | p3-go-ahead.md:8 (confirmed) |
| 25 | `evidence/E-S17.md` (promotion, red at base, green at HEAD) | BR | fix executor | S | review brief input; closing DOD-5 | **derive**: `verify.mjs checks` reruns the regression red at base and N/N green at the shipping HEAD, and takes G1's red when the file is byte-identical. Keep only "Promoted: path, form changed?" as an `evidence` line claim (RC:92). | evidence-records.md:43-53; verify.mjs:9-12; p5-review.md:5 (confirmed) |
| 26 | `evidence/F<n>.md` (FD, TT), `evidence/Q<n>.md` (BR) | all | QA subagent; the judge's `judged:` line added by main | S each | `checks.mjs verdict` and cockpit (F only); owner via the ship or final sheet; input to the next bug run | **keep** (gap: `Q<n>` is invisible to cockpit and verdict) | qa.md:13, 51; p6-verify.md:10; proof.mjs (the `F\d+\.md` loop near :271); runs.mjs:103 (confirmed) |
| 27 | `evidence/frame-<id>.png`, per-frame captures (FD); `work/layout/frames`, `captures/` (TT) | FD, TT | map investigator / QA | B | owner (structure); `artifact` pins | **keep** | map-brief.md:23; tests.md:20; layout.md:9-17 (confirmed) |
| 28 | `evidence/checks.md` (one row per check and per failure, classified) | TT | proof subagent | M | G-BUILD record | **merge → `evidence/final.md`**: the verify block already classes each failure against the baseline by ID. Add `flaky k/N` there if missing. | p2-p4-prove.md:14-15; prove-brief.md:18; verify.mjs:8-9 (confirmed); merge probable |
| 29 | `evidence/api/<row>.md` | TT | proof subagent | S each | owner; the matrix cites it | **keep** | checks-and-proofs.md:40 (confirmed) |
| 30 | `evidence/e2e/<row>-console.txt` | TT | proof subagent | S each | the finding source when it holds an unexpected error | **merge → the matrix row note when clean**; keep the file only when it backs a finding | checks-and-proofs.md:33 (confirmed); RC:92 rule (confirmed) |
| 31 | `evidence/fix/F<n>.md`, `F<n>-red.txt` | TT P6 | fix subagent | S | G-GREEN; R-TEST-01 proof | **keep** | fix-to-green.md:38, 41 (confirmed) |
| 32 | `evidence/fix/` related-checks output; `evidence/fix/round-<n>/checks.md` | TT P6 | fix and proof subagents | M | G-GREEN | **merge → `evidence/final.md`** (verify at the fix HEAD supersedes it, as in row 28) | fix-to-green.md:43, 50; prove-brief.md:23 (confirmed); merge probable |
| 33 | `evidence/fix/round-<n>/green.md` | TT P6 | proof subagent | S | owner at the re-shown final sheet | **keep** | fix-to-green.md:53 (confirmed) |
| 34 | `evidence/E-S0.3.md` (resolved bindings) | TT | main | S | nobody after the plan sheet lists the defaults | **cut**: rerunnable from `project.yaml`; the defaults are on `sheets/plan.md` | s0-start.md:8; s0-start.md:8 "each listed on the plan sheet" (confirmed) |

### 1.6 `work/` (reasoning and tool inputs)

| # | Artifact | Playbook | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|---|
| 35 | `work/impact-map.txt` (item 6 is the design spec) | FD | map investigator | L | build, plan-draft and QA briefs; main by range; judges J1 | **keep** | steps.md:14; build-brief.md:10 (confirmed) |
| 36 | `work/readiness.txt` | FD | map investigator | S | the plan's open questions | **merge → an `evidence` line** (a point-in-time probe; RC:92) | map-brief.md:24 (confirmed); verdict probable |
| 37 | `work/specs.txt`, `work/e2e.txt` | FD | main / QA | S | `verify.mjs --specs` / `--e2e` | **keep** (tool input) | tests.md:9, 19, 30 (confirmed) |
| 38 | `work/kit-card.md` | first spec-writing agent | S | later agents of the run | **keep** | ac-verify.md:48; qa-brief.md:21 (confirmed) |
| 39 | `work/context-map.md` | BR | reproducer | M | diagnose brief, the closing report, judges | **keep** | p1-reproduce.md:7 (confirmed) |
| 40 | `work/diagnosis/hypotheses.md`, `options.md`, `handoff.md` | BR | diagnose investigator | M | go-ahead (printed from `options.md`), judges J1 | **keep** | p2-diagnose.md:7-14 (confirmed) |
| 41 | `work/design-spec.md` (BR), `work/layout/design-spec.md` (TT) | BR, TT | investigator / plan subagent | M | fix and parity-spec writers | **keep** | p2-diagnose.md:11; p1-plan.md:14 (confirmed) |
| 42 | `work/test-plan.md` | TT | plan subagent | L | G-PLAN record; `proof.mjs` criteria fallback; re-test input | **keep** | proof.mjs:74; test-plan.md:104 (confirmed) |
| 43 | `work/layout/d-rows.md` | TT | proof subagent; owner answers by main | S | `checks.mjs verdict` | **keep** | proof.mjs:285; p5-verdict.md:8 (confirmed) |
| 44 | `work/fix/options.md` | TT P6 | fix reader | M | fix sheet | **keep** | p6-fix.md:5 (confirmed) |
| 45 | `work/specs/` (the run's specs with base and subject outputs) | TT | main at Finish / proof subagent | M | re-test input; Kit retro; Next delivery | **keep** | finish.md:5; checks-and-proofs.md:34 (confirmed) |
| 46 | `work/sync-message.txt` | all | main | S | `vault-sync.mjs` once | **cut after use**: vault-sync could build the message from the run name | dod.md:14 (confirmed); alternative probable |

### 1.7 `subagents/`

| # | Artifact | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|
| 47 | Every `*-brief.md`. FD: build, plan-draft, tests, tests-judge, review-r<n>. BR: investigate, diagnose, fidelity-judge, fix, qa, review-r<n>. TT: plan, prove, fix-r<n>, fix-r<n>-b, review-r<n>. | main | M | The subagent itself: the Task prompt only points to the file, so this is the **only** record of what it was told. `checks.mjs brief` (BR investigate brief). Audit. | **keep** (C9 deletes them; see M11) | RC:64; review-brief.md:8; p1-reproduce.md:19 (confirmed) |
| 48 | Returns: `map.txt`, `plan-draft.txt`, `build-report*.md`, `tests.txt`, `tests-judge.txt`, `review-r<n>.txt`, `investigate-report.md`, `diagnose-report.md`, `fix-report*.md`, `fidelity-judge.md`, `qa.txt`, `plan-report.md`, `fix-r<n>-report-a/b.md` | the subagent or main | S (at most 15 lines) | main thread; `checks.mjs g1` (fidelity); calibrate.mjs; audit (claims against evidence) | **keep** | subagents.md:8-11; checks.mjs:455; calibrate.mjs:100 (confirmed) |
| 49 | `*-lines.txt` | subagent | S | `ledger.mjs append --batch`, which deletes the file | **keep** (self-deleting) | subagents.md:8 (confirmed) |
| 50 | `*-progress.txt` | subagent | S | Monitor during the run; a successor without a state file | **cut at close**: no reader after the run. Prune's raw and scratch classes scan only `evidence/` and `work/`, so the file stays until C9. | subagents.md:9-10; prune.mjs:145 (confirmed) |
| 51 | `*-state-<k>.md` | subagent at its ceiling | S | the successor; audit (ceiling count) | **keep** | subagents.md:10 (confirmed) |
| 52 | `*-id.txt` (build-id, fix-id) | main | S | continuation and resume | **cut at close**: the agent IDs are in the transcript and the digest's agents list | subagents.md:11; log.mjs:557 (confirmed) |

### 1.8 Other run-root files

| # | Artifact | Writer | Size | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|---|
| 53 | `approved-files.txt` (BR at G2; TT after G-FIX) | main | S | `checks.mjs files`; `verify.mjs` related tests; `collect` R-SCOPE-03 | **keep**. FD writes none, so R-SCOPE-03 has no list for FD. | p4-fix.md:13; verify.mjs:612; collect.mjs:1232, 69-73 (confirmed) |
| 54 | `learning-inbox.md` | main, under an evaluation override only | S | eval graders | n/a for real runs (no change) | dod.md:53 (confirmed) |

### 1.9 Ledger lines

| # | Kind | Writer | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|
| 55 | `step` (+`progress`, `summary`, `back`, `late`, `loop`, `deviation`) | main; subagents through lines files | cockpit, resume (`do_not_redo`), collect first failure, phaseMinutes | **keep** | RC:68 (confirmed) |
| 56 | `gate` (+`summary`, `snap`, `ask`, `open`, `verdict`) | main | the refusals, collect, outcomes (approval per gate, rework), cockpit | **keep** | RC:69; outcomes.mjs:9-13 (confirmed) |
| 57 | `answer` (`verbatim`, checked against the transcript) | main | `checks.mjs outward`, validate H-2, `proof` manual checks, collect `owner.corrections` | **keep**: the strongest owner signal | RC:70; collect.mjs:719 (confirmed) |
| 58 | `side_effect` | main / build executor (commits) | `ledger.mjs has`, validate, collect R-OUT-01, outcomes "shipped" | **keep** | RC:71 (confirmed) |
| 59 | `evidence` lines that are cited | main | the label check (citations), judges J3 | **keep** | RC:72 (confirmed) |
| 59a | `evidence` lines that nobody cites | main | nobody | **cut**: validate already warns and collect counts them (`record_waste.uncited`) | ledger.mjs:570-585; collect.mjs:578-585 (confirmed) |
| 59b | FD: one `evidence` line per `AC-<n>`, artifact `ac-matrix.md` | main | sheet labels cite `AC-n` | **merge → cite `E-G3.4`** (a gate line is citable, RC:78). They restate the matrix rows, which `checks.mjs ac` grades. | tests.md:50; RC:78 (confirmed); merge probable |
| 59c | `E-Finish-snap` evidence line | main | the report and final-message labels | **derive**: let append stamp `snap` on the G-DOD line, as it does for waiting gates | dod.md:11; RC:101 (confirmed) |
| 59d | `E-S5` / `E-S5-<n>` (main-checkout footing and rechecks) | main | DOD-9 | **keep** (point in time; cannot be rerun later) | p0-start.md:30 (confirmed) |
| 59e | Estimate lines (`E-S6`, `E-<scope>-estimate`) | main | sheets; estimate accuracy | **keep** | RC:104 (confirmed) |
| 60 | `process` | the starter, a subagent included | validate H-1, `verify.mjs suite` refusal, collect R-OPS-01 | **keep** | RC:73 (confirmed) |
| 61 | `review` (with `head`) | main | `checks.mjs review` | **keep** | review-brief.md:15 (confirmed) |
| 62 | `baseline` | `verify.mjs` / main | verify, g4 | **keep** | workspace.md §3 item 5 (confirmed) |
| 63 | `artifact` (sha256 pins) | main | validate, prune (pins survive) | **keep** | RC:76; prune.mjs:16 (confirmed) |

### 1.10 Outside the run folder

| # | Artifact | Writer | Read later by | Verdict | Evidence |
|---|---|---|---|---|---|
| 64 | Run note `logs/notes.yaml` (`--did`, `--left`, `--wrong`, `--candidate`) | main via `log.mjs note` | the next session's brief, cockpit, story, run-audit P3 (candidates as leads) | **keep** | knowledge-lifecycle.md:9; p3-sheet.md:11 (confirmed) |
| 65 | Session digests `logs/<date>-<session8>.yaml` | `log.mjs` hook (tool) | collect, outcomes, story; they outlive the transcripts | **keep** | log.mjs:1-20, 540-576; eval-driven-development.md:144 (confirmed) |
| 66 | Derived line `metrics/runs/<yyyy-mm>.jsonl` | `collect.mjs derive` (tool) | analytics, baselines | **keep** | collect.mjs:7-10, 669-762 (confirmed) |
| 67 | Raw output `<tmp>/eos/<run>/` | the tools / agents | nobody after hand-back (gone) | n/a: already outside the run | RC:91; qa.md:38 (confirmed) |

### 1.11 Counts

67 rows plus 11 sub-rows = 78 entries, each counted once by its main verdict.

| Verdict | Count | Entries |
|---|---|---|
| keep | 56 | 1-21 (4 trimmed by 4a-4d), 23, 26, 27, 29, 31, 33, 35, 37-45, 47-49, 51, 53, 55-59, 59d, 59e, 60-66 |
| merge | 9 | 3a, 4d, 22, 24, 28, 30, 32, 36, 59b |
| cut | 6 | 17a, 34, 46, 50, 52, 59a |
| derive | 5 | 4a, 4b, 4c, 25 (only the promoted path stays, as an evidence line), 59c |
| n/a | 2 | 54, 67 |

Most of the trimming is in records that **restate** something a tool already holds: the report's timeline, deviations and H rows; `final.md`'s hand-written rows; `E-S17.md`; `checks.md`; per-AC evidence lines. Proof records are not trimmed: the gate tools read every one of them, and the owner reads the sheets.

---

## 2. Top cuts, merges and derivations (by audit value per token)

1. **report.md restatements** (4a to 4d). These are the "Timeline and rework" rows, the Deviations section, the H-rows of the DoD table, and BR's Problem, Affected components and Reproduction sections. All restate the ledger, the validate output or other run files (dod.md:28, 42, 45; closing.md:7-14) (confirmed). `log.mjs phases` already prints the timeline (log.mjs:954-961) (confirmed). Keep in `report.md` only what no tool holds: Outcome, the DOD-n rows with evidence, Not done, Next, the rework narrative, and the Kit retro line.
   - **Template gap.** BR's `assets/closing.md` and TT's `assets/report.md` have no "Timeline and rework" and no "Deviations" sections at all, although dod.md:42 calls the timeline "what an audit reads first" (closing.md:1-53; report.md:1-30) (confirmed).
   - **So:** derive both sections with the tool rather than adding them to the templates.
2. **The hand-written rows of `evidence/final.md` in BR** (evidence-records.md:59, 70-71) (confirmed): the "Last review round read" line, the QA row and the AC-matrix row. `checks.mjs review` reads the `review` line directly (proof.mjs:10) (confirmed).
3. **`evidence/E-S17.md`**: `verify.mjs checks` already proves red at base and N/N green at the shipping SHA (verify.mjs:9-12) (confirmed). Only the promoted path needs to stay.
4. **TT `evidence/checks.md` and `evidence/fix/round-<n>/checks.md`**: both duplicate the verify block's per-failure classification against the baseline (prove-brief.md:18; verify.mjs:8-9) (probable: confirm that `verify.mjs` writes `flaky k/N`).
5. **FD per-AC evidence lines** (tests.md:50): one ledger line per criterion, each restating a matrix row. Cite `E-G3.4` and the matrix instead (probable: the label check accepts a gate ID, RC:78).
6. **`E-S0.3.md`, the BR Bindings list, `*-progress.txt` and `*-id.txt` after close, `work/sync-message.txt` after use, `E-S15-hyper.md`**: small, but each is a write call. Per RC:86, a record-only call costs as much as a working call (confirmed).

---

## 3. What is missing for eval-driven development

Each signal below has: what the audit needs, what exists today, and the cheapest way to get it. The order follows the owner's list, then the gaps the code shows.

| # | Signal | Exists today | Cheapest way to get it |
|---|---|---|---|
| M1 | **Owner corrections and overrides outside a sheet answer** ("no, use X", an interrupt, a rejected tool call) | **Transcript only**, deleted after 30 days. The digest keeps counts only: `owner_turns`, `interrupts`, `denials` (log.mjs:555-569) (confirmed). The derived `owner.corrections` counts only **answer lines** whose `taken_as` is not the recommendation or whose verbatim matches a reject pattern (collect.mjs:719) (confirmed), so mid-run corrections are invisible to code. eval-driven-development.md:151 says runs with an owner correction are always judged, but code cannot select them (confirmed). | **Derive in `collect.mjs derive`**: owner turns in the run's window that no `answer` line quotes become `owner.unprompted: [{ts, step active at ts}]`. The machinery to match verbatim against owner turns already exists (ledger.mjs:530-536) (confirmed). Keep no text; the judge reads the turn from the transcript. This needs run-audit within 30 days (the default period is 14 days, p1-collect.md:7 / SKILL.md:38) (confirmed). No agent writing. |
| M2 | **Gate refusals and their cause** | **Nowhere durable.** A refused `append` writes nothing (RC:64; ledger.mjs:446, 472) (confirmed). The digest counts errors by tool name only (`tool_errors[Bash]`, log.mjs:390) (confirmed). So "G3.4 refused 3 times: AC-2 not stamped at HEAD" is lost after 30 days. | **Tool-side record**: on a refusal, `ledger.mjs` appends one tool-written line (kind `refusal`: `gate`, `check`, the first problem with paths masked), or writes a sidecar `refusals.jsonl` under the run. Zero agent cost, exact cause, survives transcript cleanup. The fallback is a digest signature for `ledger.mjs`/`checks.mjs` calls with a non-zero exit (log.mjs could reuse the scan's error signature, knowledge-lifecycle.md:60). |
| M3 | **Defects found after "done"** | Partial. `outcomes.mjs` "failure after merge" counts only a later **bug-resolution** run on the same subject, as a proxy; the ledger records no merge (outcomes.mjs:10-12, 23) (confirmed). | **Derive in `outcomes.mjs`**, all from run folders already written: (a) a later run of the same playbook with `previous:` = a `done` run (FD SKILL.md:119 makes every post-done request a new run) (confirmed); (b) a later TT run with gate `verdict` FAIL or BLOCKED on a subject an FD or BR run closed `done`; (c) a `pr-feedback` run whose PR matches a `side_effect` `pr` `host_id` of a done run (teammates' review findings); (d) an owner manual-check `answer` with an option other than A (proof.mjs:131-133) (confirmed). Report an "escaped defects per done run" metric. |
| M4 | **Tokens and time per phase** | Minutes per gate are derivable (`log.mjs phases`; story.mjs:190-202) (confirmed). `collect.mjs` `phaseMinutes` names phases only for BR; FD and TT get one bucket `work`, plus `owner_wait` and `idle` (collect.mjs:117, 125-134) (confirmed). Tokens exist per run only (main and agents; collect.mjs:752-759) (confirmed). | **Derive in `collect.mjs derive`**: slice transcript usage at the ledger's gate timestamps (it already windows shared sessions by time, p1-collect.md:17) and attribute each Task dispatch's tokens to its ledger `step` (`agent`, `brief`). Add phase maps for FD (G1.9, G-VALIDATE, G3.4, G4.4) and TT (G-PLAN/G-ASK, G-BUILD, G-AC, G-REPORT, G-FIX, G-GREEN). It must run while the transcript exists. `log.mjs` re-derives on session end only when a line already exists (log.mjs:905-913) (confirmed), so the run note should trigger the first derive (probable: check `note`). |
| M5 | **Deviations from the playbook** | Only self-declared `deviation: true` lines (RC:62) (confirmed). Undeclared ones need judge J6 and the transcript (judge-rubric.md:32) (confirmed). | **Derive in `collect.mjs`**: expected step IDs per playbook (the SKILL step lists; `phase.mjs` already parses the phases) against the ledger's `step` IDs gives steps skipped and out of order, plus counts of `back`, `late` and `loop` (all already on lines, RC:68) (confirmed fields). No agent writing. |
| M5b | **R-SCOPE-03 (out-of-scope files)** for these three playbooks | Code check is **n/a for all three**. It needs `approved-files.txt` and `evidence/*changed*.txt` (collect.mjs:69-73, 1179) (confirmed). Only doc-audit writes a changed list (doc-audit finish.md:10) (confirmed), and FD writes no approved list at all (grep: none in `playbooks/feature-development`) (confirmed). | **Derive the changed list from git** in `collect.mjs` (`state.yaml repos.<key>.base` to `branch`/`fix_branch`) (probable). For FD, the approved list could be derived from the map items the plan cites, or judged by J4 only, as today. |
| M6 | **Questions asked and their answers** | Answers: yes, verbatim (RC:70) (confirmed). Questions: the sheet files hold them, but an **exception stop** (X-INFO, X-BLOCKED, X-SCOPE) has no file and keeps its questions in `state.yaml handoff.open`, which is rewritten in place, so the question is lost once answered (RC:69; state.yaml:37-41) (confirmed). `ask` on a waiting gate is optional (RC:69) (confirmed). | **Make `ask` required** by `ledger.mjs` on a `waiting` gate whose `sheet` is an `X-…` exception. The agent writes it in the same line anyway; the cockpit already reads `ask` (runs.mjs:267) (confirmed). |
| M7 | **Subagent outcomes** (ceiling, cut-off return, continuations, re-dispatches) | Partial. Digest flags `agent_error` and `agent_unfinished` (log.mjs:62) (confirmed); `*-state-<k>.md` files; the reports' first word `ceiling`. | **Derive** per dispatch: result (done, ceiling, no closing line), continuation count, and tokens, into the derived line. |
| M8 | **Estimate accuracy** | Estimate evidence lines, `estimate_min` and `elapsed_min` exist (RC:104-106) (confirmed). Not computed anywhere I read. | **Derive** in outcomes or the derived line: go-ahead estimate against minutes since the go-ahead answer (the like-with-like rule, RC:101). |
| M9 | **Did the PR merge, or was it reverted?** | Not recorded (outcomes.mjs:11-12) (confirmed). | **Derive** through the PR host for each `side_effect` `pr` `host_id`. `tools/pr-sync` already keeps `_open-prs.yaml` (probable: not read in depth). |
| M10 | **The agent's own account vs the outcome** | The run note `--wrong` (self-report) and `--candidate` (knowledge-lifecycle.md:9) (confirmed). | Keep as is; the audit compares it with M1 to M3. |
| M11 | **Retention of what an audit reads** (a gap, not a signal) | Prune C9 deletes, after merge, everything but the core files, matrix, sheets, ship, G1 and repro. That includes `subagents/` (briefs, review rounds, QA and judge returns), `evidence/F|Q<n>.md`, `evidence/final.md`, `verification/design-parity.md` and `work/` (prune.mjs:32-33, 133-134) (confirmed). This contradicts its own header, "never touched: reasoning …, findings" (prune.mjs:16) (confirmed). C9 is manual (prune.mjs:3) (confirmed). | Add `subagents/*-brief.md`, `subagents/review-r*.txt`, `evidence/[FQ]\d+.md`, `evidence/final.md` and `verification/design-parity.md` to `keptAfterMerge`, or run the audit before C9. Small text files. |
| M12 | **Transcript-bound criteria** | Judge criteria that need a transcript become `unknown` once it is gone (run-audit SKILL.md:94; judge-rubric.md:18) (confirmed). | Run the audit within 30 days; M1, M2 and M4 move the essentials into tool-written records so a late audit keeps them. |

Recommended order (signal per effort): **M2** (a tool change; refusals are the clearest "the agent was wrong about done" signal), **M1**, **M3**, **M11**, then **M4**, **M5**. All of these are derived or tool-written; none asks the agent to write a new record.

---

## 4. Other observations (not fixed; R-SCOPE-03)

- BR findings are named `Q<n>` (p6-verify.md:10), while the cockpit and `checks.mjs verdict` read only `F\d+.md` (runs.mjs:103; proof.mjs verdict loop) (confirmed). BR findings therefore do not show on the cockpit's findings list (probable: no BR-specific reader elsewhere).
- `report.md` templates of BR and TT lack the dod.md §3 sections Timeline and Deviations (closing.md; report.md) (confirmed).
- Untracked `debug.log` files sit in `playbooks/bug-resolution/` (three), `playbooks/_shared/`, `tools/run-state/` and `tools/run-log/`. They are not in `git ls-files` and the tree is clean, so they are ignored (confirmed). They are harness logs, not run artifacts.

## 5. Gaps of this investigation

- Sizes are template-bound estimates, not measured. Every real run of these playbooks is in another project's Vault folder, not opened ([R-PROJ-01]).
- Read whole: the three SKILL.md files, every phase file, every FD asset, BR `closing.md`, TT `report.md`, `run-contract.md`, `dod.md`, `final-message.md`, `subagents.md`, `qa*.md`, and run-audit's SKILL.md and judge rubric.
- Read in part, by search: `hyper.md`, `outward.md`, `watch.md`, `resume.md`, `exceptions.md`, TT `layout.md` and `test-plan.md`, and the other BR and TT assets. Hyper-only and outward-only records may be missing from the inventory.
- Tool readers were found by searching string literals. A path built dynamically could be missed (probable: low).
