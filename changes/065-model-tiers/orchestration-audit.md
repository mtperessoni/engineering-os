# Orchestration audit: where each unit of work runs, on which tier, and where it should (plan 065 T1, T2)

Read-only audit of `playbooks/` at `f034f7c` (2026-11-24). Policy judged against: `changes/065-model-tiers/plan.md` T1, T2, Decisions; the caller's brief (deep = investigation, diagnosis, planning, maps every later phase rests on, review, judges; balanced = reproduction specs, building from an approved sheet, e2e, checks, proofs, records; main thread on Sonnet only orchestrates).

Conventions:
- **Model now**: what the text says. "none (type)" = the agent type's frontmatter decides (`eos-executor` = `claude-sonnet-5-5`, `agents/eos-executor.md:5`; `eos-reviewer` = `claude-opus-5-5`, `agents/eos-reviewer.md:5`). "inherits" = a `general-purpose` dispatch with no `model`, so it runs on whatever the main thread runs (Opus today, Sonnet after Q1).
- **Change needed**: `TEXT` = a phase/brief text must change; `NAME` = no text change, but the step judges and goes on the T2.3 list (slice 0 `baseline.md`); `Q1-LATER` = needed only when that playbook's main thread moves to Sonnet (Q1: bug-resolution and feature-development first).
- Every dispatch prompt still needs its `tier:` line (T1.2). No brief template in `playbooks/` has one today (`grep -rn "tier: deep\|tier: balanced\|^tier:" playbooks` finds nothing), so "+ tier line" is written once per dispatch row and not repeated in the counts.
- All `file:line` are relative to `C:/Projects/engineering-os/`.

## 1. Tables per playbook

### bug-resolution

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| S0 steps 1-6: project, run state, bindings, intake, footing, scope line (`references/phases/p0-start.md:25-30`) | main | main's | No: resolver, tracker read, estimate from `shared/estimating.md` | main Sonnet | none |
| Research subagent, only for >300 log lines or >2 repos (`p0-start.md:32`) | type not named | inherits | No: reading and summarizing | eos-executor | TEXT: name the type, `tier: balanced` |
| Step 7 context map (`references/phases/p1-reproduce.md:9`; `SKILL.md:73`) | main | main's | Yes, partly: which components and layers the symptom path crosses, across repos | eos-executor (the reproducer writes the symptom-path map, plan T2.2) | TEXT: move into the reproduction brief; `p1-reproduce.md:7` ("Steps 7 and 8 run in the main thread") changes |
| Step 8 environment map + health probe (`p1-reproduce.md:10`) | main | main's | No: map entries and a probe settle it | main Sonnet | none |
| Step 8 pre-flight question: known/default/missing, recommended value per item, high-risk defaults under hyper (`p1-reproduce.md:11`) | main | main's | Partly: the recommended value and "high-risk" are choices | main Sonnet, every recommended value taken from a record (map, binding, ticket) | NAME (T2.3: "pre-flight high-risk defaults") |
| Steps 9-10 reproduction test + G1 record (`p1-reproduce.md:16`, `:25-32`; `assets/investigate-brief.md:5`) | eos-executor (general-purpose fallback) | `model: claude-opus-5-5` (`p1-reproduce.md:16`) | No: spec writing and running; "Causes are not named in this phase" (`p1-reproduce.md:5`) | eos-executor | TEXT: drop `model:`; split `investigate-brief.md` into a reproduction brief (`tier: balanced`) and a diagnosis brief; the fallback `general-purpose` names `model: claude-sonnet-5-5` |
| Ceiling rule "A second investigator would spend the deep tier again" (`p1-reproduce.md:20`) | main | n/a | No | main Sonnet | TEXT: reword for a balanced reproducer (the reason no longer holds; the rule "G1 fails to step 11, no second reproducer" can stay on its time argument) |
| Fidelity judge (`p1-reproduce.md:33`; `assets/fidelity-judge-brief.md:3`) | eos-reviewer; general-purpose where not installed | none (type); fallback inherits | Yes | eos-reviewer | TEXT: fallback names `model: claude-opus-5-5`; brief opens `tier: deep` |
| G1 evaluation: "for the reported reason", independent input (`p1-reproduce.md:23`, `:31`, `:34`) | main | main's | Partly: `checks.mjs g1` settles fields; "reported reason" and circularity are judged | main Sonnet on records: the fidelity judge returns a line for "reported reason" and one for independent input | TEXT: add both verdicts to `fidelity-judge-brief.md`; G1 reads them |
| Step 11 reproduction sheet, "the cheapest next check" (`p1-reproduce.md:35`, `:20`) | main | main's | Partly: picking the next check | main Sonnet, copying the reproducer's `attempts.md` / state file | TEXT (small): say the sheet takes it from the reproducer's report |
| Steps 12-14 candidates, discriminating checks, attribution (`references/phases/p2-diagnose.md:5-9`; `p1-reproduce.md:16`, `:23`; `SKILL.md:26`, `:71`, `:81`) | same investigation subagent, continued after G1 | `claude-opus-5-5` (inherited from `p1-reproduce.md:16`) | Yes | eos-investigator, a new dispatch after G1 (also after a reproducer ceiling, T2.1), from the red record, context map and attempts; writes callers and edit points (T2.2) | TEXT: new dispatch and brief; `SKILL.md:20,25,26,71,81` "same subagent" rewording |
| Step 14 handoff sheet (`p2-diagnose.md:11`) | main | main's | No: renders `work/diagnosis/handoff.md` | main Sonnet | none |
| Step 15 weigh options, "Callers before risks" (`references/phases/p3-go-ahead.md:5-6`) | main | main's | Yes: does each option turn the repro green, what it regresses, a smaller change; caller flows | eos-investigator (same diagnosis dispatch writes `work/diagnosis/options.md` with callers, risks, recommended option) | TEXT |
| Step 15 sheet render, hyper stops (`p3-go-ahead.md:7-8`) | main | main's | Mostly no; "the recommended option is a partial fix" (`:8`) is a judgment | main Sonnet, reading a `partial: yes/no` field the investigator writes per option | TEXT (small) |
| G2 answer mapping (`p3-go-ahead.md:9-10`) | main | main's | No | main Sonnet | none |
| Steps 16-18 fix branch, regression test, fix, related checks (`references/phases/p4-fix.md:7`, `:13-15`; `assets/fix-brief.md:5`) | eos-executor | none (type); general-purpose fallback `model: claude-sonnet-5-5` (`p4-fix.md:7`) | No: the go-ahead settles it | eos-executor | TEXT: `tier: balanced` line in `fix-brief.md` only |
| Fix return handling (`p4-fix.md:9`) | main | main's | No | main Sonnet | none |
| Step 19 review dispatch (`references/phases/p5-review.md:5`; `shared/review-brief.md:7`) | eos-reviewer | none (type); fallback inherits | Yes | eos-reviewer | see `_shared` |
| Step 19 triage: "Findings stay probable until this session checks each one", Medium/Low "when cheap", recheck rule (`_shared/review-brief.md:11-12`; `p5-review.md:8`) | main | main's | Yes: whether a finding holds | not the main thread: the reviewer quotes the line and scenario; a finding the fix executor cannot reproduce comes back `does not hold: <evidence>` and a fresh eos-reviewer refuter decides (pr-review's pattern); the main thread applies only severity and round rules | TEXT (shared `review-brief.md` §1) + NAME |
| Step 19 warm the stack (`p5-review.md:7`) | main | main's | No | main Sonnet | none |
| Step 20 final verification (`references/phases/p6-verify.md:5-12`) | same fix subagent, continued | none (type) | No | eos-executor | none |
| Full suite + base rerun (`p6-verify.md:5`, `:11`; `_shared/workspace.md:36-37`) | main | main's | No: the base rerun settles it | main Sonnet | none |
| G4 (`p6-verify.md:13`) | main | main's | No: records and `checks.mjs g4` | main Sonnet | none |
| Steps 21-22 ship sheet, outward (`references/phases/p7-ship.md:5-6`) | main | main's | Light: "a changed behaviour or criterion reopens the go-ahead" | main Sonnet | none |
| Finish (`references/phases/finish.md:5-7`) | main | main's | No | main Sonnet | none |

Text changes: 10 (research type, context map, reproducer split, ceiling wording, fidelity fallback, G1 verdicts, repro sheet source, diagnosis dispatch, step 15 options, partial-fix field), plus the fix-brief tier line and the shared review triage.

### feature-development

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| Read 1-3: resolve, run state, ticket intake (`SKILL.md:58-60`) | main | main's | No | main Sonnet | none |
| Read 4: bug or feature, done/merged, test-only (`SKILL.md:61`) | main | main's | Light; every branch is an owner question | main Sonnet | NAME |
| Verify first: design-spec-only Map dispatch, then e2e at the PR head (`SKILL.md:61`) | Map's type (general-purpose with a design), then eos-executor | `model: claude-opus-5-5` via `SKILL.md:65` | No: reading a frame into item 6 is measuring | general-purpose (connector) `model: claude-sonnet-5-5`, `tier: balanced` (probable: no field evidence on design-spec quality at Sonnet) | TEXT |
| Map (`SKILL.md:65`; `assets/map-brief.md`) | eos-executor, read-only by brief; general-purpose when a design is linked | `model: claude-opus-5-5` (`SKILL.md:65`) | Yes: every later phase rests on it | eos-investigator, read-only by brief (it writes `work/impact-map.txt`, `map-brief.md:15`, longer than a 15-line return, so `eos-reviewer`'s tools do not fit, against plan T1.1's wording); with a design: general-purpose `model: claude-opus-5-5` + `tier: deep` | TEXT; gap for slice 1: T1.1 says eos-reviewer's tool set |
| Map "Do it yourself only when the ticket names at most 3 files" (`SKILL.md:65`) | main | main's | Yes | eos-investigator always, or keep for tiny tickets with the risk named | TEXT (decision) |
| Plan: fill `assets/plan.md`, "Critique it once" (`SKILL.md:69`) | main | main's | Yes: options, risks, slice cut, open questions | eos-investigator drafts from the map; main prints and records (T2.1); R-AGT-01 lists it | TEXT |
| Plan answer: record, stop_at_min, one read-only fact check (`SKILL.md:71`) | main | main's | No | main Sonnet | none |
| Build tree (`SKILL.md:75`) | main | main's | No | main Sonnet | none |
| Build (`SKILL.md:76`; `assets/build-brief.md`) | eos-executor | none (type); fallback `model: sonnet` (`SKILL.md:76`) | No | eos-executor | TEXT: `tier: balanced` in `build-brief.md`; optionally pin the fallback to `claude-sonnet-5-5` (plan 056 exact IDs) |
| Build returns, base rerun of a pre-existing failure (`SKILL.md:77-78`) | main | main's | No: base run settles; AC-meaning changes are asked | main Sonnet | none |
| Review dispatch (`SKILL.md:82`) | eos-reviewer | none (type); fallback inherits | Yes | eos-reviewer | TEXT: fallback names `model: claude-opus-5-5`; brief `tier: deep` (shared §2) |
| Review triage: "Check each finding in the code; drop what does not hold", Medium/Low "when cheap" (`SKILL.md:84`) | main | main's | Yes | as bug-resolution step 19 | TEXT + NAME |
| Validate (`SKILL.md:88-90`) | main | main's | No: open choices come from records | main Sonnet | none |
| Tests §1 unit (`references/tests.md:9`) | main | main's | No | main Sonnet | none |
| Tests §2 e2e (`tests.md:13-43`) | eos-executor | none (type); fallback inherits | No: the subagent classifies product/spec/environment (`tests.md:36`) | eos-executor | TEXT: inline brief opens `tier: balanced`; fallback names `claude-sonnet-5-5` |
| Tests §3 full suite (`tests.md:49-51`) | main | main's | No | main Sonnet | none |
| Tests §4 fix routing (`tests.md:55-59`) | main, to build/e2e subagents | main's | No: routes on the subagent's classification | main Sonnet | none |
| Tests §5 AC matrix, G3.4 (`tests.md:63`) | main | main's | No | main Sonnet | none |
| Ship, Finish (`SKILL.md:98-111`) | main | main's | No | main Sonnet | none |

Text changes: 8 (design-spec dispatch, Map type, small-map rule, plan drafting, build tier line, review fallback, review triage, e2e brief).

### ticket-tester

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| S0 0-3 (`references/phases/s0-start.md:5-8`) | main | main's | No | main Sonnet | none |
| Plan subagent, steps 4-6 intake, commits, surface (`references/phases/p1-plan.md:7`, `:15-17`) | general-purpose (always: connectors) | inherits (no `model`) | No | balanced work, but one dispatch with the rows below | see next row |
| Same subagent, steps 8-10 rows, derived rows, traceability; step 11-12 design, environment, readiness (`p1-plan.md:19-23`) | same | inherits | Yes for 8-10: readings of vague criteria, disagreeing sources (`references/test-plan.md` §0), derived edges | general-purpose `model: claude-opus-5-5` + `tier: deep` (a test plan is planning); alternative: split 4-6, 11-12 balanced from 8-10 deep | TEXT: name the model and tier (today it silently follows the main thread) |
| Step 7 scope line (`p1-plan.md:18`) | main | main's | No | main Sonnet | none |
| Step 13 G-PLAN, plan sheet questions (`p1-plan.md:24-27`) | main | main's | No: defaults come from the subagent's records | main Sonnet | none |
| P2-P4 proof subagent, steps 14-20 (`references/phases/p2-p4-prove.md:7`, `:20-37`) | eos-executor; general-purpose for a team `ac_verify` skill | none (type); fallback inherits | No: failure classes follow `references/checks-and-proofs.md` | eos-executor | TEXT: `tier: balanced` in `prove-brief.md`; fallback names `claude-sonnet-5-5` |
| G-BUILD, G-AC (`p2-p4-prove.md:11`) | main | main's | No | main Sonnet | none |
| P5 steps 21-24 re-read, verdict, final sheet, answers (`references/phases/p5-verdict.md:5-8`) | main | main's | No: "compute it ... never by judgment" (`:6`) | main Sonnet | none |
| Step 25 part A, causes and options (`references/phases/p6-fix.md:7`, `:12`; `assets/fix-brief.md:5`, `:17`) | eos-executor | `model: opus` (`p6-fix.md:12`) | Yes | eos-investigator | TEXT: drop `model:`; part A brief `tier: deep` |
| Step 25 fix sheet (`p6-fix.md:14`) | main, from `work/fix/options.md` | main's | No | main Sonnet | none |
| Steps 26-28 part B, fix from the approved sheet (`p6-fix.md:8`, `:12`, `:15-17`) | the part-A subagent, continued | `opus` (inherited via `p6-fix.md:12`) | No | eos-executor, a new dispatch from `work/fix/options.md`, `sheets/fix.md` and the answer (the text already does this after a part-A ceiling, `p6-fix.md:12`) | TEXT: split `fix-brief.md` part B into its own `tier: balanced` brief |
| Step 29 review (`p6-fix.md:18`) | eos-reviewer via `shared/review-brief.md`; triage main | none (type) | Yes (triage) | as `_shared` | see `_shared` |
| Step 30 re-test (`p6-fix.md:19`) | new proof subagent | step 14's | No | eos-executor | none beyond the proof row |
| Finish (`references/phases/finish.md:5`) | main | main's | No | main Sonnet | none |

Text changes: 4 (plan subagent model and tier, proof tier and fallback, part A type, part B split).

### pr-review

Today every judging step runs on the main thread unless the owner asks for parallel work. Q1 keeps this playbook's main thread where it is until the pilot holds, so the moves below are `Q1-LATER`; the reader's `model:` is T1.2 now.

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| S0 0-4, 6 (`references/phases/s0-start.md:7-15`) | main | main's | No: not-open route is a fixed default (`:12`) | main Sonnet | none |
| Step 5 team reviewer agent (`s0-start.md:14`) | the project's adapter | the adapter's | Yes | the adapter's own type | NAME (no `tier:` line, so the guard passes it) |
| Steps 7, 9, 10 round, fetch and pin, drift, range, diff (`references/phases/p1-p3-find-refute.md:9`, `:17-21`) | main | main's | No: drift severity and range are rules (`:18`, `:20`) | main Sonnet | none |
| Step 8 existing review state: "fixed at head", a thread's Critical/High, "A wrong stated cause" (`p1-p3-find-refute.md:10-16`) | main | main's | Yes | deep reader | Q1-LATER |
| Step 11 read at head, "Run only what can change a finding" (`p1-p3-find-refute.md:22-25`) | main (reader when parallel) | main's | Partly | deep reader | Q1-LATER |
| Step 12 intent, criterion states (`p1-p3-find-refute.md:26`) | main | main's | Yes | deep reader | Q1-LATER |
| Steps 13-15 change map, lens passes, records (`p1-p3-find-refute.md:32-34`) | main; reader when parallel | main's | Yes | deep reader | Q1-LATER: the reader becomes the default, not only for parallel PRs |
| Reader dispatch (`SKILL.md:38`; `assets/reader-brief.md:20-27`) | eos-executor, read-only by brief | `model: opus` (`SKILL.md:38`) | Yes | eos-investigator, read-only by brief: the reader writes `evidence/` files and may make a detached worktree for checks (`reader-brief.md:20`, `:23`), which `eos-reviewer` (Read, Grep, Glob, read-only Bash) cannot; plan T1.1 names eos-reviewer's tool set | TEXT now; gap for slice 1 |
| Step 16 self-refutation (`p1-p3-find-refute.md:40`) | main; reader when parallel | main's | Yes | deep reader (same dispatch) | Q1-LATER |
| Step 16 fresh refuter (`p1-p3-find-refute.md:40`; `assets/refuter-brief.md:3`) | eos-reviewer | none (type); fallback inherits | Yes | eos-reviewer | TEXT: fallback names `claude-opus-5-5`; brief `tier: deep` |
| Step 17 verdict proposal (`references/phases/p3-sheet.md:5`) | main | main's | Mostly rules; "a blocking question (one whose answer could raise a finding to High)" is judged | main Sonnet, reading a `blocking:` mark the reader writes on each question | Q1-LATER |
| Step 18 review sheet, counts, render (`p3-sheet.md:6-11`) | main | main's | No | main Sonnet | none |
| Steps 19-21 post, several PRs, finish (`references/phases/p4-finish.md:9-15`) | main | main's | No | main Sonnet | none |

Text changes: 2 now (reader type, refuter fallback), 2 Q1-LATER (reader as default for steps 8-16, verdict `blocking:` mark).

### pr-feedback

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| §1 Read 1-5 (`SKILL.md:31-37`) | main | main's | No | main Sonnet | none |
| §2 Decide: fix / already fixed / answer / out of scope / owner question, false-positive refutation (`SKILL.md:39-55`) | main | main's | Yes | while its main thread stays Opus (Q1): main; on Sonnet: one eos-reviewer returns the verdict table read-only, main records | Q1-LATER |
| §3 fix and verify (`SKILL.md:57-73`) | main | main's | No | main Sonnet ("Stay light", `SKILL.md:23`) | none |
| §3 self-review "reread your own diff once" (`SKILL.md:74`) | main | main's | Yes | on Sonnet: the eos-reviewer of §3 always runs, or the §2 reviewer rereads the diff | Q1-LATER |
| §3 optional reviewer (`SKILL.md:74`) | `eos-reviewer` (or `general-purpose`) | none (type); fallback inherits | Yes | eos-reviewer | TEXT: fallback names `claude-opus-5-5`; prompt `tier: deep` |
| §4-5 ship, close (`SKILL.md:78-95`) | main | main's | No | main Sonnet | none |

Text changes: 1 now, 2 Q1-LATER.

### doc-audit

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| S0 0-4 (`references/phases/s0-start.md:7-21`) | main | main's | No: scope table | main Sonnet | none |
| Step 5 checker (`references/phases/p1-p2-passes.md:7-9`) | main (tool) | main's | No | main Sonnet | none |
| Step 6 triage true / false positive / intended (`p1-p2-passes.md:10`) | main | main's | Light, on the quoted line | main Sonnet | NAME |
| Step 7 choose documents (`p1-p2-passes.md:15`) | main | main's | No: rule | main Sonnet | none |
| Step 8 read and judge (`p1-p2-passes.md:16`) | main; optional "read-only subagents" | main's; subagents: type not named, inherit | Yes | eos-reviewer for the reading (deep, read-only, returns JSONL lines the main thread writes) | TEXT now: name `eos-reviewer` and `tier: deep` for the reading subagents; Q1-LATER: always dispatch when main is Sonnet |
| Pre-sheet confirm/refute of `error` failures (`p1-p2-passes.md:16`) | eos-reviewer | none (type) | Yes | eos-reviewer | TEXT: prompt `tier: deep` (folded in the row above) |
| Step 9 group findings, proposed smallest fix (`references/phases/p3-sheet.md:9-11`) | main | main's | Yes: wording a fix, "Never invent the missing part" | main while Opus (Q1); later an eos-investigator drafts items | Q1-LATER |
| Step 10 sheet (`p3-sheet.md:12-13`) | main | main's | No | main Sonnet | none |
| Step 11 fixes (`references/phases/p4-p5-fix-recheck.md:7-13`) | main | main's | No: answered items | main Sonnet (Markdown edited directly, R-EDIT-01) | none |
| Step 12 recheck, judgment check re-applied to changed lines (`p4-p5-fix-recheck.md:17`) | main | main's | Light | main Sonnet | NAME |
| Finish (`references/phases/finish.md:7-16`) | main | main's | No | main Sonnet | none |

Text changes: 1 now, 1 Q1-LATER.

### run-audit

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| S0, step 4 code pass (`references/phases/p1-collect.md:7`) | main (tool) | main's | No | main Sonnet | none |
| Step 5 choose runs (`references/phases/p2-judge.md:9`) | main | main's | No: rule and seed | main Sonnet | none |
| Step 6 judges (`p2-judge.md:10`) | eos-reviewer | "deep tier (model `opus`, reason: ...)" (`p2-judge.md:10`) | Yes | eos-reviewer | TEXT: drop the model mention (the type holds it); brief opens `tier: deep` |
| Step 7 first-read offer (`references/phases/p3-sheet.md:8`) | main | main's | No | main Sonnet | none |
| Step 7 label against taxonomy, add categories, findings, red case and smallest change (`p3-sheet.md:10`, `:13-19`) | main | main's | Yes: error analysis | eos-investigator writes `work/analysis.md` (counts stay by command, `:11`) | Q1-LATER |
| Step 8 sheet, calibration sample (`p3-sheet.md:21-31`) | main | main's | No: rules and commands | main Sonnet | none |
| Finish: case drafts, labels, taxonomy, report (`references/phases/finish.md:8-30`) | main | main's | No: from answered findings | main Sonnet | none |

Text changes: 1 now, 1 Q1-LATER.

### product

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| S0 project, stage (`references/phases/s0-start.md:7-23`) | main | main's | No: stage table | main Sonnet | none |
| P1 tier statement "Run it on the deep tier" (`references/phases/p1-define.md:3`) | main | the text asks the main thread for deep, which no text can set | n/a | Q4: either `model:` in the playbook frontmatter, or move drafting to subagents | TEXT (decision) |
| P1 step 3 listen and take notes (`p1-define.md:7`) | main | main's | No | main (it talks to the owner) | none |
| P1 step 4 cluster, split, skeleton, decomposition sheet (`p1-define.md:8-13`) | main | main's ("deep tier", `:3`) | Yes | eos-investigator drafts the sheet from `intake.md`; main prints | Q1-LATER |
| P1 step 5 write PRDs (`p1-define.md:14`) | main | main's | Yes | eos-investigator | Q1-LATER |
| P1 step 6 gaps and questions (`p1-define.md:15`) | main | main's | Partly | main asks; the gap list comes from the drafter | Q1-LATER |
| P2 tier statement (`references/phases/p2-design.md:3`) | main | as P1 | n/a | as P1 | TEXT (decision, same as P1) |
| P2 step 7 gate, document set, design questions (`p2-design.md:7`) | main | main's | Yes | eos-investigator drafts; main asks | Q1-LATER |
| P2 step 8 TRD-000, ADRs, TRDs (`p2-design.md:8`) | main | main's | Yes | eos-investigator | Q1-LATER |
| P2 step 9 review (`p2-design.md:9`) | eos-reviewer, "deep tier" | none (type) | Yes | eos-reviewer; its Critical/High fixed by the drafter, continued | TEXT: prompt `tier: deep`; Q1-LATER for the fixes |
| P3 orchestrator statement (`references/phases/p3-build.md:3`) | main | "run on the balanced tier" | n/a | main Sonnet, set by Q4's mechanism | TEXT (point to Q4's mechanism) |
| P3 step 10 gate, size S done directly (`p3-build.md:7`) | main | main's | No: approved TRD | main Sonnet, or eos-executor | none |
| P3 step 11 planner (`p3-build.md:8`) | general-purpose | `model: opus` (`p3-build.md:8`) | Yes | eos-investigator (writes `PLAN-NNN.yaml`) | TEXT |
| P3 coverage check (`p3-build.md:8`; `references/orchestration.md:42`) | main | main's | No: mechanical | main Sonnet | none |
| Foundation executor (`p3-build.md:10`) | type not named | inherits | No | eos-executor | TEXT: name the type |
| Foundation reviewer "on the deep tier" (`p3-build.md:10`) | type not named | "deep tier" | Yes | eos-reviewer | TEXT: name the type |
| Wave executors "type `eos-executor` on the task's `model`" (`p3-build.md:11`; `assets/plan.yaml:15-16`; `orchestration.md:33-34`) | eos-executor | per task `model: sonnet`, `effort: medium` | No | tier field per task: `balanced` = eos-executor, `deep` (with reason) = eos-investigator; no `model` or `effort` on the dispatch (the guard refuses both) | TEXT |
| Acceptance by the orchestrator (`p3-build.md:12`) | main | main's | No | main Sonnet | none |
| Merge (`p3-build.md:13`) | main | main's | No: a conflict replans | main Sonnet | none |
| Wave review + "Check each finding against the code and drop what does not hold" (`p3-build.md:14`) | eos-reviewer; triage main | none (type) | Yes (triage) | as bug-resolution step 19 | TEXT + NAME |
| Escalate "rerun the task on the deep tier" (`p3-build.md:16`; `orchestration.md:65`) | unnamed | "deep tier" | Yes | eos-investigator | TEXT |
| Slice end: REQ drift reading, regenerate with the planner (`p3-build.md:17`) | main; planner | main's | Yes, drift reading | planner = eos-investigator; drift reading by the wave reviewer | NAME |
| Models table (`orchestration.md:54-63`) | n/a | Deep (Opus), Balanced (Sonnet), Fast (Haiku) | n/a | types per row; the Haiku row has no eos type: drop it or add a type (owner's call) | TEXT |

Text changes: 9 now (P1/P2 tier decision counted once, P2 review tier line, P3 orchestrator line, planner, foundation executor, foundation reviewer, wave tier field, escalate, models table; the wave review triage is the shared change), 5 Q1-LATER.

### product-ticket

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| 1 Intake, type (`SKILL.md:40`) | main | main's | Light | main Sonnet | none |
| 2 Dedup (`SKILL.md:44`) | main | main's | Light | main Sonnet | none |
| 3 Recon, bounded to about 8 reads (`SKILL.md:48`; `references/recon.md`) | main | main's | Partly | main | none |
| 4 Clarify: which questions block, recommended options (`SKILL.md:52`; `references/clarify.md`) | main | main's | Yes | main while Opus (Q1); later an eos-investigator drafts questions and the ticket | Q1-LATER |
| 5 Draft: Goal, ACs, hypotheses (`SKILL.md:56`) | main | main's | Yes | same | Q1-LATER |
| 6 Check: own items, then an independent reviewer (`references/quality-gate.md:3`) | main; eos-reviewer | none (type) | Yes (reviewer) | eos-reviewer | TEXT: prompt `tier: deep` |
| 7-8 Approve, publish (`SKILL.md:60-64`) | main | main's | No | main Sonnet | none |

Text changes: 1 now, 1 Q1-LATER.

### alert-resolution

| Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| P1 scan (`SKILL.md:40-42`) | main (tool) | main's | No | main Sonnet | none |
| P2 routes: processes, worktrees, stale runs, idle sessions (`SKILL.md:46-57`) | main | main's | No: each process file's proof | main Sonnet | none |
| Investigate: symptom, cause, fix class (`references/investigate.md:11-13`) | main | main's | Yes: diagnosis | main while Opus (Q1); later an eos-investigator per item | Q1-LATER |
| Heavy reading subagent (`investigate.md:30`) | type not named | inherits | No: finding the error in a long transcript or log | eos-executor | TEXT: name the type, `tier: balanced` |
| P3-P4 list, apply, report (`SKILL.md:61-66`) | main | main's | No | main Sonnet | none |

Text changes: 1 now, 1 Q1-LATER.

### housekeeping, cron, product-html, start-work

| Playbook | Step/phase | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|---|
| housekeeping | map, backup, sheet, clean, report (`housekeeping/SKILL.md:68-77`) | main (tools) | main's | No: every candidate has a proof column (`:49-60`) | main Sonnet | none |
| cron | manage, add, sheet (`cron/SKILL.md:33-56`) | main | main's | No | main Sonnet | none (a job's `run.agent`, `:50`, picks the agent of a scheduled run; no tier in Core text) |
| product-html | request, render, hand back (`product-html/SKILL.md:29-50`) | main (tool) | main's | No | main Sonnet | none |
| start-work | load, show, agree, choose, hand over (`start-work/SKILL.md:27-72`) | main | main's | Light: the recommended menu option, settled by the table at `:50-66` | main Sonnet | NAME |

Text changes: 0.

### _shared (counted once, used by several playbooks)

| Unit | Where it runs now | Model now | Reasons from ambiguity? | Should be | Change needed |
|---|---|---|---|---|---|
| Review loop dispatch (`_shared/review-brief.md:7`), default brief (`:21-49`) | eos-reviewer | none (type); fallback inherits | Yes | eos-reviewer | TEXT: fallback names `claude-opus-5-5`; §2 brief opens `tier: deep` |
| Review triage by "this session" (`review-brief.md:11-12`) | main | main's | Yes | see bug-resolution step 19 | TEXT + NAME |
| Hand-over "dispatches a new subagent with the same brief" (`_shared/run-contract.md:94`) | main | n/a | No | the same type, so the tier holds across a ceiling | TEXT (small): "of the same type" |
| Control case that fails: environment or code (`_shared/workspace.md:39`) | whoever runs the check: subagents (reproducer, fix, e2e, proof); main only for the full suite | n/a | Yes | stays with the subagent that ran the check; the main thread acts only on a direct read it records | NAME |
| Hyper assumed decisions, recommended option (`_shared/hyper.md:16-20`) | main | main's | Only as much as the sheet's drafter | the recommendation is copied from the drafter's record (investigator) | none |

Text changes: 3.

### Counts of changes needed

| Playbook | Text now (T1/T2) | Q1-LATER | NAME only |
|---|---|---|---|
| bug-resolution | 10 (+ fix-brief tier line) | 0 | 2 |
| feature-development | 8 | 0 | 2 |
| ticket-tester | 4 | 0 | 0 |
| pr-review | 2 | 2 (covers steps 8-17) | 1 |
| pr-feedback | 1 | 2 | 0 |
| doc-audit | 1 | 1 | 2 |
| run-audit | 1 | 1 | 0 |
| product | 9 | 5 | 1 |
| product-ticket | 1 | 1 | 0 |
| alert-resolution | 1 | 1 | 0 |
| housekeeping, cron, product-html, start-work | 0 | 0 | 1 (start-work) |
| _shared | 3 | 0 | 2 |

## 2. Main-thread judgment steps (T2.3 list)

| # | Playbook | Step | file:line | Proposed owner |
|---|---|---|---|---|
| 1 | bug-resolution | Step 7 context map | `playbooks/bug-resolution/references/phases/p1-reproduce.md:9` | eos-executor (reproducer), plan T2.2 |
| 2 | bug-resolution | Pre-flight recommended values, high-risk defaults under hyper | `p1-reproduce.md:11` | main Sonnet, values from records only; an unsettled one is asked, never recommended by judgment |
| 3 | bug-resolution | G1 "for the reported reason" and independent-input check | `p1-reproduce.md:23`, `:31`, `:34` | eos-reviewer (fidelity judge returns both verdicts) |
| 4 | bug-resolution | Reproduction sheet's "cheapest next check" | `p1-reproduce.md:35` (rule at `:20`) | eos-executor (reproducer's report) |
| 5 | bug-resolution | Diagnosis after a reproducer ceiling (the audited run diagnosed on the main thread) | `p1-reproduce.md:20`, `:23` | eos-investigator, always a dispatch (T2.1) |
| 6 | bug-resolution | Step 15 option weighing, callers before risks | `references/phases/p3-go-ahead.md:5-6` | eos-investigator |
| 7 | bug-resolution | Hyper stop "the recommended option is a partial fix" | `p3-go-ahead.md:8` | eos-investigator marks it; main reads the mark |
| 8 | shared (bug-resolution, feature-development, ticket-tester) | Review triage: a finding holds or is dropped; Medium/Low "when cheap" | `playbooks/_shared/review-brief.md:11-12`; `feature-development/SKILL.md:84`; `bug-resolution/references/phases/p5-review.md:8` | eos-reviewer (a fresh refuter on a disputed finding); main applies severity and round rules |
| 9 | shared | Control case that fails: environment or code, environment repair | `playbooks/_shared/workspace.md:39`; `feature-development/references/tests.md:36` | the subagent that ran the check (already, except the full suite on the main thread, settled by the base rerun, `workspace.md:36-37`) |
| 10 | feature-development | Map "Do it yourself" for at most 3 files | `playbooks/feature-development/SKILL.md:65` | eos-investigator always, or kept with the risk named (owner's call) |
| 11 | feature-development | Plan drafting and critique: options, risks, slice cut | `feature-development/SKILL.md:69` | eos-investigator (T2.1) |
| 12 | feature-development | Read 4: bug, done, or test-only | `feature-development/SKILL.md:61` | main Sonnet as an owner question (no change) |
| 13 | ticket-tester | (none on the main thread: P1 judging runs in the plan subagent, whose model is not named) | `playbooks/ticket-tester/references/phases/p1-plan.md:7` | general-purpose `claude-opus-5-5` + `tier: deep` |
| 14 | pr-review | Existing review state: fixed at head, a thread's Critical/High, a wrong stated cause | `playbooks/pr-review/references/phases/p1-p3-find-refute.md:10-16` | deep reader (eos-investigator), Q1-LATER |
| 15 | pr-review | Intent: criterion states | `p1-p3-find-refute.md:26` | deep reader, Q1-LATER |
| 16 | pr-review | Change map, lens passes, records, self-refutation | `p1-p3-find-refute.md:32-34`, `:40` | deep reader, Q1-LATER |
| 17 | pr-review | Verdict proposal's "blocking question" | `playbooks/pr-review/references/phases/p3-sheet.md:5` | the reader marks `blocking:`; main applies the rules |
| 18 | pr-feedback | Decide each comment's verdict | `playbooks/pr-feedback/SKILL.md:41-55` | eos-reviewer returning the verdict table, Q1-LATER |
| 19 | pr-feedback | Self-review of its own diff | `pr-feedback/SKILL.md:74` | eos-reviewer, Q1-LATER |
| 20 | doc-audit | Triage of checker findings | `playbooks/doc-audit/references/phases/p1-p2-passes.md:10` | main Sonnet (quoted line settles it); NAME |
| 21 | doc-audit | Read and judge each document | `p1-p2-passes.md:16` | eos-reviewer readers, Q1-LATER |
| 22 | doc-audit | Group findings, propose smallest fix | `playbooks/doc-audit/references/phases/p3-sheet.md:9-11` | eos-investigator, Q1-LATER |
| 23 | run-audit | Error analysis: taxonomy labels, new categories, findings, red case, smallest change | `playbooks/run-audit/references/phases/p3-sheet.md:10`, `:13-19` | eos-investigator, Q1-LATER |
| 24 | product | Decomposition, skeleton cut | `playbooks/product/references/phases/p1-define.md:8-13` | eos-investigator drafter, or the main thread on deep by Q4's mechanism |
| 25 | product | PRD writing | `p1-define.md:14` | same |
| 26 | product | Design questions, TRD-000, TRDs, ADRs | `playbooks/product/references/phases/p2-design.md:7-8` | same |
| 27 | product | Wave review triage | `playbooks/product/references/phases/p3-build.md:14` | as row 8 |
| 28 | product | REQ drift reading at slice end | `p3-build.md:17` | wave reviewer (eos-reviewer) |
| 29 | product-ticket | Clarify: blocking questions, recommended options | `playbooks/product-ticket/SKILL.md:52` | eos-investigator, Q1-LATER |
| 30 | product-ticket | Draft: Goal, ACs | `product-ticket/SKILL.md:56` | eos-investigator, Q1-LATER |
| 31 | alert-resolution | Investigate: cause and fix class | `playbooks/alert-resolution/references/investigate.md:11-13` | eos-investigator, Q1-LATER |
| 32 | start-work | Recommended menu option | `playbooks/start-work/SKILL.md:41` (table `:50-66`) | main Sonnet; settled by the table |

## 3. Literal model and tier occurrences

Search: `model: claude-…`, `model: opus`, `model: sonnet`, `model \`opus\``, "deep tier", "balanced tier", "strongest model", across `playbooks/`, `agents/`, `rules/`, `docs/standards/playbook-authoring/efficiency.md`.

| # | file:line | Text | Must change? |
|---|---|---|---|
| 1 | `agents/eos-executor.md:5` | `model: claude-sonnet-5-5` | No: the tier lives in the type |
| 2 | `agents/eos-reviewer.md:5` | `model: claude-opus-5-5` | No |
| 3 | (new) `agents/eos-investigator.md` | none yet | Yes: create with `model: claude-opus-5-5`, the executor's tools (T1.1) |
| 4 | `playbooks/bug-resolution/references/phases/p1-reproduce.md:16` | `` `model: claude-opus-5-5` `` on the investigation dispatch | Yes (reproducer balanced, diagnosis to eos-investigator) |
| 5 | `playbooks/bug-resolution/references/phases/p1-reproduce.md:20` | "would spend the deep tier again" | Yes: wording, the reproducer is balanced |
| 6 | `playbooks/bug-resolution/references/phases/p4-fix.md:7` | "on the balanced tier"; `general-purpose` with `` `model: claude-sonnet-5-5` `` | No: a fallback naming its model is the policy; add the `tier:` line in the brief |
| 7 | `playbooks/bug-resolution/SKILL.md:10` | `eos-origin` history: "on the balanced tier", "on Opus" | No: history |
| 8 | `playbooks/feature-development/SKILL.md:65` | `` `model: claude-opus-5-5` `` on the Map dispatch | Yes: type `eos-investigator` (or eos-reviewer per T1.1, see the gap); the design fallback keeps a named model |
| 9 | `playbooks/feature-development/SKILL.md:76` | "on its balanced tier"; `general-purpose` with `` `model: sonnet` `` | No (optionally pin to `claude-sonnet-5-5`, plan 056's exact IDs) |
| 10 | `playbooks/pr-review/SKILL.md:38` | `` `model: opus` `` on the reader | Yes |
| 11 | `playbooks/ticket-tester/references/phases/p6-fix.md:12` | `` `model: opus` `` on the fix subagent | Yes |
| 12 | `playbooks/run-audit/references/phases/p2-judge.md:10` | "on the deep tier (model `opus`, reason: ...)" | Yes: drop the model; keep "deep" only as the type's tier |
| 13 | `playbooks/product/references/phases/p3-build.md:8` | "on the deep tier (`general-purpose` with `model: opus` ...)" | Yes: eos-investigator |
| 14 | `playbooks/product/references/phases/p3-build.md:3` | "run on the balanced tier ... deep-tier subagents" | Yes: point to Q4's mechanism for the main thread |
| 15 | `playbooks/product/references/phases/p3-build.md:10` | "One reviewer on the deep tier" (no type) | Yes: name `eos-reviewer` |
| 16 | `playbooks/product/references/phases/p3-build.md:11` | "type `eos-executor` on the task's `model`" | Yes: on the task's tier |
| 17 | `playbooks/product/references/phases/p3-build.md:14` | "One reviewer on the deep tier (`eos-reviewer`)" | No |
| 18 | `playbooks/product/references/phases/p3-build.md:16` | "rerun the task on the deep tier" | Yes: name `eos-investigator` |
| 19 | `playbooks/product/references/phases/p1-define.md:3` | "Run it on the deep tier" (the main thread) | Yes: Q4 decision (frontmatter `model:` or a drafter subagent) |
| 20 | `playbooks/product/references/phases/p2-design.md:3` | "Run it on the deep tier" (the main thread) | Yes: same as 19 |
| 21 | `playbooks/product/references/phases/p2-design.md:9` | "type `eos-reviewer` (deep tier, [R-AGT-03])" | No |
| 22 | `playbooks/product/references/orchestration.md:33` | `model: sonnet  # sonnet \| opus (reason) \| haiku` | Yes: `tier: balanced  # balanced \| deep (reason)` |
| 23 | `playbooks/product/references/orchestration.md:34` | `effort: medium` | Yes: the guard refuses `effort` on `eos-*` (T1.3) |
| 24 | `playbooks/product/references/orchestration.md:47` | "review them with the deep tier" | Optional: name `eos-reviewer` |
| 25 | `playbooks/product/references/orchestration.md:50` | "on a different tier from the executor" | No |
| 26 | `playbooks/product/references/orchestration.md:56-61` | tier table with Opus/Sonnet/Haiku and effort | Yes: map rows to types; the Fast (Haiku) row has no type |
| 27 | `playbooks/product/references/orchestration.md:63` | "a task's `model` is a default the evals can change" | Yes: a task's `tier` |
| 28 | `playbooks/product/references/orchestration.md:65` | "Escalate to the deep tier" | Yes (small): name `eos-investigator` |
| 29 | `playbooks/product/assets/plan.yaml:15-16` | `model: sonnet`, `effort: medium` | Yes: `tier: balanced`, no effort |
| 30 | `playbooks/product/references/product-docs.md:20` | "model tier" (plan column) | No |
| 31 | `rules/index.md:56` | R-AGT-03: "balanced for the executor, deep for the reviewer. A dispatch that overrides it says why" | Yes (T1.2): a different tier is a different type; add the investigator |
| 32 | `rules/index.md:63` | R-AGT-03 row: "step: subagent dispatch with a model or effort override" | Yes (T1.2): new trigger |
| 33 | `rules/delivery.md:7` | R-AGT-01: "on the model tier the plan names" | Yes: "on the agent type the plan's tier names"; add feature-development's plan drafting (T1.2) |
| 34 | `docs/standards/playbook-authoring/efficiency.md:23` | EFF-34: "a dispatch that reasons from ambiguity passes the deep tier (bug-resolution's investigation, feature-development's map, ticket-tester's fix, pr-review's reader)" | Yes: "uses a deep type"; bug-resolution's reproduction moves to balanced |
| 35 | `docs/standards/playbook-authoring/efficiency.md:3`, `:60`, `:64` | "loading tiers" (context loading) | No: unrelated |
| 36 | `playbooks/product-ticket/assets/ticket-story.md:23`; `playbooks/product-ticket/references/recon.md:36` | "model: <the existing code to copy>" (a pointer role) | No: unrelated |
| 37 | "strongest model" | none in scope | n/a (one hit outside scope: `evals/product/plan-from-approved-trds/graders/05-models-by-work.md:7`, which grades a plan's `model` field and changes with rows 22 and 29) |

Model-less `general-purpose` fallbacks (inherit the main thread's model; the policy says a fallback names its model): `bug-resolution/references/phases/p1-reproduce.md:33` (fidelity judge), `feature-development/SKILL.md:82` (review), `feature-development/references/tests.md:13` (e2e), `_shared/review-brief.md:7` (review), `pr-review/references/phases/p1-p3-find-refute.md:40` (refuter), `pr-feedback/SKILL.md:74` (reviewer), `ticket-tester/references/phases/p1-plan.md:7` (plan subagent, always general-purpose), `ticket-tester/references/phases/p2-p4-prove.md:7` (proof). Type not named at all: `bug-resolution/references/phases/p0-start.md:32`, `doc-audit/references/phases/p1-p2-passes.md:16`, `alert-resolution/references/investigate.md:30`, `product/references/phases/p3-build.md:10` (twice).

Tests that assert today's strings and will fail when slice 1 changes them (out of this audit's write scope): `tools/playbooks/bug-resolution-skill.test.mjs:236-238` (`model: claude-opus-5-5` in p1, `model: claude-sonnet-5-5` in p4, `model: opus` in ticket-tester p6 and pr-review SKILL), `tools/playbooks/feature-development-skill.test.mjs:177`, `:222` (Map's `model: claude-opus-5-5`).

## Gaps for slice 1

1. Plan T1.1 gives feature-development's Map and pr-review's reader `eos-reviewer`'s tool set, but both write files longer than a 15-line return (`feature-development/assets/map-brief.md:15`: `work/impact-map.txt`; `pr-review/assets/reader-brief.md:20`, `:23`: `evidence/` files and a detached worktree for checks), and `eos-reviewer`'s Bash "only reads" (`agents/eos-reviewer.md:12`). Recommended: `eos-investigator`, read-only by brief. Needs the owner's call, since it changes T1.1 (probable).
2. product's tier table has a Fast (Haiku) tier (`orchestration.md:60`) with no `eos-*` type. Recommended: drop it until an eval shows a need.
3. The texts for the balanced phases (bug-resolution fix, feature-development build and e2e, ticket-tester proof) already name the right type. The $48.82 measured on Opus came from dispatches that passed `model: opus` anyway, and from model-less fallbacks. Text alone does not fix that; the T1.3 guard does (confirmed from plan 065 "Why"; the text check here is confirmed by reading).
