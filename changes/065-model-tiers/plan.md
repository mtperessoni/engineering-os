# Plan 065: model tiers, a lighter main thread, and the session's own worktree

Status: approved 2026-11-24, size L (design review below, one phase per session, [R-DEL-05], [R-CTX-01]). The owner asked for an audit of the day's runs ("auditar e entender o que foi bom, o que não foi... etapas dos playbooks que usaram modelos mais fortes do que deveria"), then for a plan ("baseado em todas suas falas, cria um plano"), then answered the decision sheet with "Perfeito, anote tudo isso", taken as yes to the sheet with Q1 to Q4 as recommended (recorded here as the owner's answers; any of them can still be reopened before its slice starts), and added the worktree topic (W below). The design review narrowed Q3 (see Decisions); that narrowing goes back to the owner at the hand-back.

## Why

An audit of the four bug-resolution and feature-development runs of 2026-11-24 (one client project; its evidence and scripts are in that project's Vault, `metrics/model-tiers-065/`):

| Fact | Value | Label |
|---|---|---|
| Cost of the four runs | $145.53 (median per bug run $35.94) | confirmed, `collect.mjs` |
| Main thread share | $62.90, 43 %; Opus at 200k to 367k context, about 250 calls per run | confirmed |
| Dispatches that passed `model: opus` | 36 of 36, none with a reason on its `step` line, including from a Sonnet main thread | confirmed |
| Balanced-tier phases run on Opus (fix, build, e2e, API proof) | $48.82, about $24 above Sonnet; one run's fix went through `general-purpose`, so the override is not only on `eos-*` types | confirmed |
| Reproduction on Opus | $20.22, about $10 above Sonnet | confirmed |
| A two-file bug: reproduction vs diagnosis | 108 min (three investigators) vs 1 min (code reading on the main thread) | confirmed |
| Its estimate vs elapsed | 60 min vs 188 min; hyper paused at the budget stop (1.5x) | confirmed |
| Owner waits in that run | 76 min (pre-flight 35, fidelity 23, go-ahead 12) | confirmed |
| Worktrees | every session ran inside a ticket worktree the owner made in Orca; every run made one to three more beside the main checkout and left the session's tree unused | confirmed |
| Main thread on Opus although `settings.json` holds `sonnet` | the launch (probably Orca's) sets it; not yet found | probable |

Sonnet 5.5 costs half of Opus 5.5 on every rate (`tools/cockpit/prices.mjs`). R-AGT-03 already puts the executor on the balanced tier and EFF-34 says where the deep tier belongs; the field runs ignored both because a dispatch's `model` parameter overrides the agent type.

## Decisions (owner, 2026-11-24)

- **Q1** The main thread runs Sonnet in `bug-resolution` and `feature-development` first; other playbooks follow only after the pilot holds.
- **Q2** A guard refuses a dispatch whose model differs from its tier: the tier lives in the agent type, and a `general-purpose` fallback carries it in its brief. Wiring the guard into `settings.json` is a safety-net change ([R-SAFE-01]): its slice's sheet asks for that yes by name.
- **Q3** (narrowed by the design review) G1 still needs the ticket's own steps red at the base, by e2e where the bug is in the UI. What changes: the fidelity judge asks for variants and controls only for items the ticket quotes, so a red record of the reported steps is not reopened for variants the ticket never asked for (the audited run: 41 minutes for a filter variant and controls on two other screens). The component or unit test written after the diagnosis is the regression test, never G1's evidence (a test of a suspected cause "tests the suspicion", p1). Plan 056's fidelity rule changes only in that scope.
- **Q4** The main thread's model is set where the skill runs (`model:` in the playbook's frontmatter) only when slice 0 proves it holds across an owner turn and a compaction; else at the session's launch, once slice 0 has found what sets Opus today. Either way `collect.mjs` reports the main thread's model per turn.

## What changes

### T1 Tiers live in agent types (a defect fix: [R-DEL-03])

1. **Types.** `agents/eos-investigator.md` (new, deep, the executor's tools): diagnosis with its checks in a tree, ticket-tester's fix reasoning, feature-development's plan drafting. Read-only deep roles (pr-review's reader, feature-development's map, the fidelity judge, run-audit's judges) use `eos-reviewer`'s tool set; the main thread saves their returns. Slice 1 lists each role with its type and tools; a role that needs writes and deep reasoning and fits neither is named there, not guessed. `eos-executor` stays balanced.
2. **Texts.** Phase texts name a type, never a `model`: bug-resolution p1 to p4, feature-development Map, Plan, Build, e2e, run-audit p2, and every other `model: claude-…` the playbooks hold. Every dispatch prompt itself, not only the rendered brief file it names, opens with `tier: deep|balanced`. R-AGT-03 is reworded (a different tier is a different type), R-AGT-01 lists feature-development's plan drafting among its subagent phases, and the `rules/index.md` row for R-AGT-03 changes to the new trigger; each shown today against proposed.
3. **Guard** (`tools/hooks/`, PreToolUse on `Agent`, failing tests first): refuses `model` or `effort` on an `eos-*` dispatch, and a `general-purpose` dispatch whose `model` differs from the `tier:` line of its prompt (`deep` = Opus, `balanced` = Sonnet). A dispatch with no `tier:` line passes (not a playbook dispatch). It is built in slice A and wired only after slice 1 has landed and plan 064's slice 4 trials are done, because before that the playbooks still pass `model:` and 064's pinned arms carry that text.
4. **Audit.** `collect.mjs` gains the R-AGT-03 contract check (a dispatch whose model differs from its type's or its prompt's tier is a `fail`, and so is a `general-purpose` dispatch with no `tier:` line inside a playbook run), cost per model and per agent type and description, the main thread's model per turn, and the count of ceiling hand-overs per phase.

### T2 The main thread orchestrates on Sonnet and judges only what records settle

1. **Diagnosis leaves the main thread.** In bug-resolution the diagnosis is always an `eos-investigator` dispatch after G1, also when the reproducer returned at its ceiling (the audited run diagnosed on the main thread). In feature-development an `eos-investigator` drafts the plan sheet's options, risks and slice cut from the map; the main thread prints and records it.
2. **Reproduction on the balanced tier.** An `eos-executor` writes the symptom path's context map and the reproduction spec, and runs it; the `eos-investigator` starts after G1 from the red record, the context map and the reproducer's attempt notes, and writes the callers and edit points with the diagnosis. This is the ownership plan 064 T2.1 must match (see Coordination).
3. **What judges stays visible.** Slice 0 lists every main-thread step that judges, with the tier that owns it after this plan: today's list includes step 7's context map (moves to the reproducer), the pre-flight's high-risk defaults under hyper, G1's "for the reported reason" and independent-input check, review-round triage ([R-REV-01]), the environment-or-code call on a failing control (`workspace.md` §3.7) and environment repair. A step stays on the Sonnet main thread only when a record or a tool settles it; else it moves to a dispatch or becomes an owner question under hyper.
4. **Model per Q4.** Each playbook's SKILL.md says in one line what the main thread holds (intake, sheets, gates, ledger, dispatches, returns, owner messages).
5. **Context.** Slice 0 measures the setup load (the audited run: 74k to 170k in four minutes). Plan 064's T1 and T2 own records and exploration, so this plan acts on context only if its cost target is missed.

### T3 Time: estimates from history, fidelity in the ticket's scope

1. `shared/estimating.md` takes the route's median elapsed time from the project's run-log history (at least five runs; else today's default), so hyper's budget stop marks a real overrun.
2. Q3 in `bug-resolution` p1, `references/reproduction.md` and `assets/fidelity-judge-brief.md`.

### W The session's own worktree is the ticket's tree

At the workspace step (`shared/workspace.md` §2a; bug-resolution's reproduction and fix trees, feature-development's base and build trees):

1. **Detect.** The session's folder is a linked worktree of the target repository (`git rev-parse --git-common-dir` equals the main checkout's) whose branch or folder name holds the ticket key as a whole token, case-insensitive.
2. **Reuse only when clean and empty.** No uncommitted change and zero commits of its own beyond its merge base with the base branch. Then: put it on the project's branch name and the base branch's tip, by the way slice W proves Orca keeps its link (a `git branch -m` plus `git merge --ff-only origin/<base>`, or a new branch in the same tree), rerun §2a.3 Prepare after the move (the lockfile may change), and record `reused: session tree` on the `step` line. Orca's naming (the project's adapter) still runs.
3. **Else create**, as today: no key match, a dirty tree, any commit of its own, or a key that differs from the ticket's (an Orca folder named with a typo); the scope line names the mismatch so the owner can fix the Orca name.
4. **No junction into a tree Orca may delete** until slice W proves how Orca removes a tree with a `node_modules` junction: a reused tree gets the project's own install or setup instead. Why: on 2026-11-09 a forced remove deleted the shared `node_modules` through a junction (`workspace.md` §2a.5).
5. **One tree per ticket where the base allows.** The reproduction runs in the ticket tree at the base before its first commit (its spec untracked or git-ignored, copied to the run folder, then deleted, §2b), and the related checks of §3.4 run there at the base before the first edit. A detached tree is made only for the full-suite failures' rerun at the base (§3.4), which needs the base while the ticket tree holds edits.
6. The project's workspace adapter (Vault) gets the case row "the session's tree is the ticket's".

## Targets and acceptance

- **Arms.** `prev` = Core at the start of this plan's slice 1, after plan 064's slice 4 has landed, so 064's gains are in both arms; `new` = that commit plus this plan's commits; Vault pinned for both. The `prev` trials run then, not in slice 0. Cost and time are judged on `evals/fixtures/shelf-app`'s three cases, three trials per arm, with a hyper trial among them; a noise band from the `prev` spread, and two more trials per arm for a case inside it (plan 064's method).
- **Cost:** median cost per case at least 35 % below `prev`, attributed per part from `collect.mjs`'s cost per model and type (main thread, executor phases, reproduction, the new deep dispatches: diagnosis always, plan drafting). A part whose own cost does not fall is reworked once or reverted (EFF-29).
- **Time:** active minutes per case not above `prev` beyond the noise band; reproduction plus diagnosis lower.
- **Estimates:** on the field pilot, each run's history-based estimate within 30 % of its elapsed time, or the miss named on its run note.
- **Worktrees:** a run started in a matching, clean, empty tree makes no ticket tree of its own and at most one detached tree.
- **Quality guards, every trial and the field pilot:** graders as on `prev`; review rounds and High findings not above `prev`; no new contract `fail`; `ledger.mjs validate` passes; reproduction red for the reported reason; ceiling hand-overs per reproduction not above `prev`; no Opus turn on the main thread (a run with one is excluded from the measures and reported).
- **Field pilot:** the next three bug-resolution runs and one feature-development run on the project, for the guards and the worktree target only; cost there is reported, not judged, because plan 064's changes may be live in the same runs.
- Results go to `evals/bug-resolution/RESULTS.md` and `evals/feature-development/RESULTS.md`; EFF rows only after.

## Slices

| Slice | Size | What | Done when |
|---|---|---|---|
| A | S | T1.3 guard (built, not wired) and T1.4 `collect.mjs`, failing tests first | guard and `collect.mjs` tests pass; the check flags the 2026-11-24 dispatches, `general-purpose` ones included |
| 0 | S | baseline from the 2026-11-24 evidence (the `prev` trials wait for slice 1's start, see Arms); Q4's proof (owner turn, compaction) and the source of the Opus launch; the list of judging main-thread steps (T2.3); the price of the new deep dispatches; setup context | `baseline.md` beside this plan holds each, and the mechanism chosen for Q4 |
| 1 | M | the `prev` arm pinned and its trials run; then T1.1, T1.2, T2.1 to T2.4, after plan 064's slice 4 | playbook tests pass, `budget.test.mjs` included; no `model: claude-` left in phase texts; every brief template has its `tier:` line; then the guard is wired with the owner's [R-SAFE-01] yes |
| W | M | the worktree rule; how Orca keeps its link across a branch move and removes a tree with a junction, proved on a scratch tree | workspace and playbook tests pass; a fixture-repo dry run reuses a matching empty tree and refuses a mismatched key, a dirty tree and one with a commit |
| 2 | S | T3.1, T3.2 | playbook tests pass; the estimate on a fixture history reads the median |
| 3 | n/a | `new` arm trials, compare, then the field pilot | the acceptance rule applied and recorded per part |

Order: A, 0, then 1 after plan 064's slice 4, W, 2, 3. One review over the combined diff of slices 1, W and 2 ([R-REV-01]); slice A has its own.

## Coordination

- **Plan 064** (operational efficiency): its T2.1 has the investigation subagent write the context map, callers and edit points; this plan splits that agent at G1. The settled split (T2.2: symptom-path map and spec by the balanced reproducer, callers and edit points with the diagnosis by the deep investigator) needs plan 064's agreement before either plan's slice 1 touches p1: the owner decides, and 064's log records it. This plan's slice 1 lands after 064's slice 4, so 064's pinned arms and its review-recall conditions are measured on today's split.
- **Plan 060** (checks that hold) may touch the same phase files: read its status and the tree before slices 1, W and 2.

## Out of scope

Exploration, run records and e2e iteration (plan 064); environment and test data; several runs at once on one machine (a probable slowdown, not measured); other playbooks' main thread until the pilot holds (Q1).

## Log

- 2026-11-24: plan written from the day's audit and the owner's answers; evidence in the project's Vault, `metrics/model-tiers-065/audit-2026-11-24.md`.
- 2026-11-24: design review 1: 13 findings (8 High, 5 Medium), all applied: guard wired after slice 1 and 064's trials, and covering `general-purpose` through the brief's `tier:` line; Q3 narrowed to fidelity scope, G1 unchanged; judging main-thread steps listed with owners; Q4 proved across owner turns and compactions, the Opus launch source found, model per turn measured; no junction in a reused tree until Orca's removal is proved; cost and time judged on pinned arms with a noise band, the field pilot for guards; map ownership settled with 064 by the owner; reuse only for an empty tree, Prepare rerun; two deep tool sets; R-AGT-01 and the index row in scope; new deep dispatches and hand-overs priced; related base checks in the ticket tree.
- 2026-11-24: recheck 1: 10 closed, 2 partial, 1 open, 1 new High. Fixed: the `tier:` line goes in the dispatch prompt and `collect.mjs` fails a playbook `general-purpose` dispatch without one; `prev` pinned after plan 064's slice 4, its trials at slice 1's start. Left open, the owner's: the map-ownership split with plan 064 (Coordination), to record in 064's log. review: 1/5, no Critical or High open in this plan's own text.
- 2026-11-24: the owner: "siga em frente e execute esse plano... para as etapas de planejamento, etapas que exigem uma investigação... Opus... trabalho mais rotineiro como desenvolvimento... Sonnet... faça uma auditoria dessas orquestrações... atue de ponta a ponta". Taken as yes to the narrowed Q3 and the recommended map split (the reproducer writes the symptom-path map and spec, the deep investigator the callers and edit points with the diagnosis), and to run this plan before plan 064, which had not started a slice: the deviation from Order is that 065's slices land first, so 064's `prev` arm (its start commit) stays as pinned and 064 rebases its p1 changes on 065. The Arms rule here then pins `prev` at this plan's start commit. Assumed (recorded, not asked): feature-development's map and pr-review's reader take `eos-investigator`, read-only by brief, since both write files (the orchestration audit's gap 1); product's Haiku tier is dropped. Slice 0: `baseline.md`; the audit of every playbook's orchestration: `orchestration-audit.md`. Over 30 days, `collect.mjs` finds R-AGT-03 failed in 26 of 35 bug-resolution runs and a median of 96 active minutes against the 59 of `estimating.md`'s table.
- 2026-11-24: slices A (1e95d8e), W (f7a4a6b), 1 and 2 done. Slice 1's texts were written by one `eos-executor` from `orchestration-audit.md` (balanced, no override). Q3 needed only a sentence in the fidelity judge's brief: its items already come from the ticket's Items table, so the audited run's 41-minute rewrite was for items the ticket quoted, not variants. Final review over the combined diff: round 1, 1 High and 9 Medium and 4 Low, all fixed (R-AGT-01 names the new dispatches; `checks.mjs g1` reads the judge's `reason` line; session-tree counts pushed ticket work as its own; the same-name branch and the repro specs before the switch; feature-development's plan-draft brief; the estimate subtracts minutes spent); recheck round 2: 2 partial and 1 new Low, fixed. review: 2/5, no Critical or High open. Left: wiring the tier guard (the owner's R-SAFE-01 yes; it would also block plan 064's pinned `prev` arm, which passes `model:` to `eos-executor`), slice 3 (the `prev`/`new` trials and the field pilot), the Orca base ref of the client repository (the owner's setting), and two unrelated test failures (start-work's route table lacks product-ticket; product-ticket's `eos-kind`).
- 2026-12-02: field audit of the 24 runs of 2026-11-25 to 12-02 (`collect.mjs`): the main thread ran Opus in 20 of 22, 87 of 118 dispatches passed `model: opus` (37 executors on Opus, about $60 above Sonnet), 25 went to `general-purpose`, mostly because the executor could not run a repository skill; the 3 executors sent without `model` ran Sonnet. The owner: remove the guard, no hook that stops a run, alerts and clear records instead; the main thread's model is the owner's Orca setting. Done (1651875, d863fe7): tier guard deleted; `Skill` on the executor and the investigator; every installed-type fallback removed from the phases, `general-purpose` kept only for a connector with its model and `tier:` line; cockpit alert ALR-TIER (subagent off its type's tier, playbook main thread off its `eos-main-tier`), which fires on 16 of the 17 audited sessions. review: 1/5, no Critical or High. Left: slice 3, and the owner's Orca default model.
