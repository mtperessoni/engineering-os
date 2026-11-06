# Roadmap — implementation plan

> Load this to know what to build, in which order, how long it takes and how you know a phase is done. Open only the phase file you are executing. Decisions R1-D1…D17, R2-D1…D17, R3-D1…D8 and R4-Dn are defined in [ADR-0012](../decisions/ADR-0012-plan-decisions.md); the open decisions OD-1…OD-14 are defined at the end of this file; terms are in the [glossary](../glossary.md).

## Why this order (evidence)
The order follows the evidence in Vault os-plan/research/historical-pattern-analysis.md §8–§9, not the brief's listing order.
- **Walking skeleton first, value first inside it.** Heavy orchestrated pipelines were built, measured as slow and abandoned; the assets that survive are thin. The field-run clock starts in Phase 0: the first field run comes after ≈ 6.4 h of slices, ≈ 8.5 h with reviews, usually two working days (R1-D1, R2-D7; the canonical figure is the [Phase 0](phase-0-walking-skeleton.md) order line).
- **The bug reproduce-and-fix loop** is the most retyped procedure (backlog #1): a single-skill v0 ships in Phase 0. The v1 of Phase 3 earns `experimental` field-first, from a diagnosis-only replay on the real repositories plus field runs, not from a synthetic harness (R2-D1).
- **Project operational knowledge** cost the most when missing (28 prompts in 6 sessions; backlog #2): maps for the main project and its BFF ship in Phase 0.
- **The plan-validate-go-ahead gate** is the most repeated instruction (34 prompts in 16 sessions; backlog #3 and #6): its rule and decision sheet ship in Phase 0 (R1-D17).
- **Listings and the memory index, not instructions, are the largest always-on cost** (about half of the 13–21k first-turn baseline in projects A/B/C): the listing, MCP and memory-index diet ships in Phase 0 (R2-D16).
- **Tooling follows need.** CLI pieces, schemas and evals are built when a field run or a later phase needs them; each Phase 1 slice names what needs it. The synthetic eval harness waits for the first `validated` milestone, which is trigger-gated (R2-D1, [Phase 9](phase-9-operate.md)); the security build and the kit successor wait for their triggers (R2-D3). The owner rejected a custom query CLI on measured evidence, so there is no `eos find` (R1-D9).
- **Memory is per folder and duplicated**: Phase 0 archives the per-ticket notes; the knowledge layer is triage-first, and the workspace change waits for the migration (R1-D13).
- **No Codex or Cursor workload was observed**: multi-harness work is trigger-gated; portability is a format constraint from day one.

## Conventions
- **Owner rules** ([rules-seed.md](rules-seed.md)). Every slice: R-SCOPE-01, R-DEL-01, R-DEL-02, R-DEL-03, R-TEST-01, R-TEST-02, R-REV-01, R-OUT-01, R-PROG-01. Size-L phases: R-DEL-05, R-CTX-01. Rule and safety-net changes: R-DEL-06, R-SAFE-01.
- **Slice tables.** Columns: slice, what, minutes, run tokens, acceptance items (each one a check), done when (a predicate that is true or false at slice end). Every slice is ≤ 120 min. A row marked (overhead) is the design review and plan of a size-L phase: it is counted in the overhead, not in the slice totals.
- **Run tokens** are tokens spent by the eval or field runs a slice launches: planned trials × the per-kind trial cap of [formats-and-runner §5](../standards/evaluation/formats-and-runner.md#5-cost-control) at its starting values. Gate cases count 3 trials (R2-D10). A baseline arm that may run live is shown apart, since it costs 0 when the arm is a recorded session. "—" means the working session only. Slice 0.8b recomputes every figure from the calibrated caps.
- **(on evidence)** marks a slice built only when a field run, a replay case or an eval shows the failure it fixes, or, for 3.8–3.12, when a later phase's design requires the skill (Phase 3 rule); otherwise it is struck. Totals show both bounds.
- **(trigger-gated)** marks a slice or phase built only when its trigger fires; the trigger is defined once, in its phase file. It is outside the committed total (R2-D3).
- **(Vault-bound)** marks an acceptance item that names an owner project; slice 0.1b moves it to Vault `os-plan/` and leaves the neutral form in Core.
- **Project letters.** A = the main product, registered as one project with two repositories, its front end and its BFF (A-BFF, repository key `bff`); B = a second front end; C = the restricted project. The binding to real projects is written in slice 0.1a and lives in the Vault.
- **Size.** Phases 0, 2 and 6 cross a store boundary: they are size L and get a design review and a short plan ([R-DEL-05](rules-seed.md)). Phase 0's are slice 0.0, with the plan at `changes/001-phase-0/plan.md` in this planning folder until 0.1b imports it into Core. The others are size M and write no plan files. Slice 3.1 freezes the run-state format and gets a field-level design review without a phase plan.

## Phases
| # | Phase | Goal (one line) | Size | Slices | Estimate | Run tokens (upper) | Depends on |
|---|---|---|---|---|---|---|---|
| 0 | [Walking skeleton](phase-0-walking-skeleton.md) | Maps for A, bug v0 and the first field run after ≈ 6.4 h of slices (≈ 8.5 h with reviews, usually two working days); then the per-ticket baseline, rule pack, native `@` bootstrap, listing and memory-index diet, A-BFF map, calibration, the store split and the Vault remote | L | 13 (+ 0.0 in overhead, done) | 18 h | ≈ 1.6M | — |
| 1 | [Foundations built on evidence](phase-1-foundations.md) | `eos` CLI pieces in the order field runs and later phases need them; isolation (1.8) and the LL suite in Claude Code (1.13) in the MVP; duplicate-text check; hooks with owner yes; spend line; eval driver | M | 13 (MVP subset 8) | 19.7 h (MVP subset 12.5 h) | ≈ 2.4M | 0 |
| 2 | [Knowledge layer](phase-2-knowledge-layer.md) | Triage of the memory left after 0.7 in batches ≤ 30, knowledge links and indexes, harness memory kept machine-local (2.7 on evidence), workspace decision, retrieval eval, weekly session scan | L | 13 (2 on evidence) | 16.25–19 h | ≤ 5.5M | 1 (1.2–1.8, 1.10, 1.11) |
| 3 | [Bug playbook v1](phase-3-bug-resolution.md) | Runtime, diagnosis-only replay on the real repositories, v1 at `experimental` with ≥ 3 field runs; skills extracted on evidence | M | 14 (5 on evidence) | 13–22.75 h | ≤ 17.6M (+ ≤ 9M live baseline, + ≤ 12.1M on evidence) | 0, 1* |
| 4 | [Code review](phase-4-code-review.md) | `review-findings`, `code-review` (execution model b), host adapters, replay round on real PRs, field runs | M | 6 | 10.75 h | ≤ 23.2M | 3 (3.8 by trigger b), 1.7 |
| 5 | [Feature development](phase-5-feature-development.md) | `figma-analysis`, slicing, feature playbook at `experimental` from a plan-only replay and field runs | M | 5 | 9 h | ≤ 17.4M (+ ≤ 9M live baseline) | 3 (3.11, 3.12 by trigger b), 4 |
| 6 | [Consolidation and promotion](phase-6-consolidation.md) | Retire unused assets, migrate used ones at `draft`, promotion pipeline, `eos metrics` and the monthly report; `eos init` and the kit update on trigger | L | 8 (2 trigger-gated) | 9.5 h (+ 3.5 h on trigger) | — | 2, 1.5 |
| 7, 8 | Security; multi-harness | On trigger (archived): security skills, audit and remediation playbooks and lenses (R2-D3); Codex and Cursor adapters and cross-model review. Not planned; re-plan from [docs/archive/roadmap/](../archive/roadmap/) when a trigger fires (triggers in [Phase 9](phase-9-operate.md)) | — | — | not committed | — | 4 + trigger |
| 9 | [Operate](phase-9-operate.md) | Weekly triage and monthly report (committed cadence); the `validated` milestones are one-line triggers, their old plan archived | — | cadence only | ~1.6 h/month, not in the totals | — | 3 |

1* = the MVP subset of Phase 1: slices 1.1, 1.2, 1.3, 1.6, 1.8, 1.10, 1.11 and 1.13.

## Totals
Overhead of **35–40 %** on top of slice minutes covers the design review and short plan of the size-L phases (Phase 0's is slice 0.0), one review per delivery with up to 5 rounds ([R-REV-01](rules-seed.md)) and the owner's review time. Sessions = one per slice plus a design and a docs session per size-L phase ([R-CTX-01](rules-seed.md); Phase 0's are 0.0). Ranges run from the committed figure (35 % overhead) to the figure with every on-evidence slice (40 %). Phases 7, 8 and the Phase 9 milestones are archived triggers and have no row.

| Scope | Slices | Slice hours | With overhead | Sessions | Run tokens (upper, at the starting caps) |
|---|---|---|---|---|---|
| MVP (0 + 1* + 3) | 30–35 | 43.5–53.3 h | ≈ 59–75 h | 32–37 | ≈ 21.6M; ≤ 30.6M with a live baseline arm; ≤ 42.7M with the on-evidence slices |
| Committed plan (every phase except the trigger-gated work) | 66–70 | 102.0–108.7 h | ≈ 138–152 h | 72–76 | ≈ 74M; ≤ 98M with live baseline arms and the on-evidence slices |
| Trigger-gated (6.3a/b only) | 2 | 3.5 h | ≈ 4.7–4.9 h | 2 | — |
| Maximum (committed plan + 6.3a/b) | 72 | 112.2 h | ≈ 151–157 h | 78 | ≈ 74M; ≤ 98M with live baseline arms and the on-evidence slices |

The MVP strikes every on-evidence slice (3.8–3.12: 585 min). The committed plan counts 3.8, 3.11 and 3.12 (345 min), which trigger (b) builds before Phases 4 and 5, and strikes 2.7, 2.9, 3.9 and 3.10 (405 min). Phase 9's cadence (~15 min weekly, 30 min monthly) is committed and not in the totals. **Changed 2026-11-06:** the audit archived Phases 7 and 8 and the Phase 9 milestones (9.0a–9.3b), so the trigger-gated row keeps only 6.3a/b and the maximum row drops by 39.7 h of slices (151.9 → 112.2 h) and ≤ 318M run tokens; committed and MVP figures do not change ([c0-audit-7.md](../../changes/001-phase-0/c0-audit-7.md)). The owner's ≈ 2 h slice cap forces splits that real effort would not; this plan splits (OD-5 default). Raising the cap for doc-only slices merges sessions, not minutes.

## Payback (estimate)
Rough, with the assumptions stated, so OD-7 has an economic frame; slices 0.8b and 3.15b replace these figures with measurements against the 0.2 per-ticket baseline (R2-D6).

| Source of saving | Assumption | Per week |
|---|---|---|
| Operational maps | About 1 re-ask fewer per session where facts were missing (28 prompts in 6 of 30 sessions in the history) | ≈ 0.5 h |
| Bug v0 | 5–15 owner-minutes fewer per bug (3–5 owner turns against about 8–15) | ≈ 0.5–1 h |
| Progress line | About 3 "what is left?" pings fewer per long run | ≈ 0.5 h |
| **Total** | | **≈ 1.5–2 h** |

Phase 0 (≈ 24–25 h with overhead) pays back in about 12–17 weeks. At the same saving the committed plan (≈ 138–152 h with overhead) pays back in ≈ 69–101 weeks, about 1.3–2 years: continue past Phase 0 only if 0.8b measures more than this table assumes, and past the MVP only if v1 beats v0 by the margin 3.15b measures. Calendar at an assumed 8 h of OS time a week (the owner's real figure replaces it): Phase 0 ≈ 3 weeks, the MVP ≈ 7–9 weeks, the committed plan ≈ 17–19 weeks.

## Critical path and MVP
```
0 ──► 1* ──► 3 ──► 4 ──► 5
│            │     └──► 7, 8 (on trigger, archived)
│            └──► 9 (cadence; `validated` milestones on trigger, archived)
└──► 1 (rest) ──► 2 ──► 6 (6.3a/b on trigger)
```
- **First value:** the first field run after ≈ 6.4 h of slices, ≈ 8.5 h with reviews, usually two working days (0.8a runs from 340 to 385 min of slices; canonical in the Phase 0 order line, R2-D7); the end of Phase 0 at 1,080 min of slices (18 h; ≈ 24–25 h with overhead, which includes 0.0) with maps for A and A-BFF, bug v0 in field use, one rule source imported natively, a smaller listing and memory index, a per-ticket baseline, and the Vault on its private remote.
- **MVP = Phase 0 + 1* + Phase 3** (43.5–53.3 h of slices; ≈ 59–75 h with overhead). Phase 2 is off the critical path; it runs after the rest of Phase 1, alongside Phase 3. Slice 1.8 is in 1*, so isolation is enforced and tested (LL-09) while the restricted project is in daily use; slice 1.13 runs the rest of the LL suite that the primary harness can run before v1 (LL-01, LL-06, LL-07, LL-08).
- **MVP exit (R2-D1):** `bug-resolution` v1 at `experimental` per the maturity row of [../standards/evaluation.md](../standards/evaluation.md#maturity-levels) and [playbook DoD §4](../standards/playbook-authoring/definition-of-done.md): the diagnosis-only replay of 3.15a/b (three historical bugs on the real repositories at their pre-fix commits, run to the go-ahead sheet, graded against the fix commit and the recorded baseline, gate cases pass^3, LL-02 and LL-05 among them) plus ≥ 3 archived v1 field runs compared with the 0.2 per-ticket baseline (R2-D6). The owner records go or stop for Phase 4. The synthetic harness and the scenario evals come with the first `validated` milestone when its trigger fires ([Phase 9](phase-9-operate.md); old plan archived), or earlier on evidence.
- From 0.4 to 3.1 the bootstrap imports the delivery rules as a logged budget exception (R2-D4). Until Phase 4 exits, the bug playbook's review step uses EP-review: a local-diff review prompt that never posts.

## CLI commands and the slice that builds them
| Command | Slice | Command | Slice |
|---|---|---|---|
| `eos lint` (duplicate-text check in 1.12) | 1.3 | `eos which` | 1.8 |
| `eos index` (links, root index and graph in 2.2b) | 1.4 | `eos audit` | 1.9 |
| `eos scan` | 2.11a | | |
| `eos doctor` (with `--quick`) | 1.5 | `eos spend` | 1.10 |
| `eos sync` (`--harness`, `--rollback`, `--project`) | 1.6, 1.7 | `eos eval` (`loading` in 1.13; multi-turn on trigger, archived 9.0a) | 1.11 |
| `eos sync --mode constitution` | 1.9 | `eos init` (trigger-gated) | 6.3a |
| `eos promote --check`, `eos trace` | 6.4a | `eos metrics` (monthly report) | 6.5 |

Struck: `eos find` (R1-D9; returns only behind trigger T1), `eos mv`, `eos report` (folded into `eos metrics`), `eos doctor --all` and `eos sync --clean` (no acceptance item needs them). Phase 0 builds no CLI: the 0.2 parser is folded into `eos spend` (1.10), and `eos sync` (1.6) takes over the native `@` bootstrap of 0.4 and the install copy script of 0.6a (R2-D2).

## Success criteria for the Engineering OS
| # | Criterion | Checked by | First checked |
|---|---|---|---|
| S1 | OS-controlled always-loaded context ≤ 6,000 tokens in every registered project, the sum defined in [context-loading §1](../architecture/context-loading.md) (R1-D7); the delivery rules are a logged exception until 3.1 (R2-D4). Team and harness assets are reported separately (baseline 13–21k in total) | Per-source attribution (0.2, then 1.10) and LL-07 | Phase 2 exit |
| S2 | No rule stated in two canonical places; no hand-edited generated file | `eos lint` with the duplicate-text check (1.12), `eos doctor` (1.5) | Phase 1 exit |
| S3 | `bug-resolution`, `code-review` and `feature-development` reach `experimental` per the maturity row: a replay report (target ≥ +10 points over the baseline arm; wall time within the guard of the evaluation standard §5) plus archived field runs (R2-D1); each reaches `validated` only when the Phase 9 trigger fires for it (it is to be installed in a team repository or shared) | `eos eval` records in Vault `metrics/evals/` | 3.15b, 4.3b, 5.5b; `validated` on trigger |
| S4 | Zero prompts spent re-establishing environment facts that exist in the project layer | Field-run records against the 0.2 per-ticket baseline, then `eos metrics` | 0.8a (table in 0.8b) |
| S5 | Zero confidential-term hits in Core: a `git grep` of the registered terms over Core returns 0 at every commit; gitleaks clean | Pre-commit with the normalised list and its self-test term (0.1a), `eos lint` (1.3), `eos promote --check` (6.4a) | 0.1a |
| S6 | Weekly triage ≤ 20 min median over a month (plan: 15, session-scan cards included); inbox ≤ 30 items | `eos metrics` | 6.5 |
| S7 | Fewer "what is left?" pings per run, and a downward trend in Critical/High review findings and rework per delivery over three months | Progress line with `eos spend`; `eos metrics` | 6.5 |
| S8 | The LL suite ([../architecture/context-loading.md](../architecture/context-loading.md) §7, LL-09 as redefined by R1-D8) passes on every harness in daily use | `eos eval loading` | 1.13 (LL-09 in 1.8; LL-02 and LL-05 in 3.15a); a second harness on trigger (archived Phase 8) |

## Risk register
| Risk | Mitigation |
|---|---|
| The owner stops before any playbook exists | Value-first order: first field run after ≈ 6.4 h of slices, ≈ 8.5 h with reviews, usually two working days (R2-D7); the go or stop is measured against the per-ticket baseline (R2-D6); stop points per slice ([R-DEL-02](rules-seed.md)) |
| Process weight, which the owner already rejected | Standards v0 (R1-D2); field-first MVP without a synthetic harness (R2-D1); (on evidence) slices; security, kit successor and `validated` milestones on trigger (R2-D3, Phase 9); efficiency eval (6.5); wall-time guard (R1-D10); OD-5 merge alternative |
| Eval cost in tokens and wall time | Per-kind trial caps calibrated in 0.8b, then every run-token figure and OD-7 recomputed; diagnosis-only replay with a recorded baseline arm; background runs at parallelism ≤ 2; `eos spend`; each `validated` milestone (up to ≈ 45–90M at the starting caps) is trigger-gated and the owner's go |
| Reproduction stalls at the first field run | EP-repro-suite bound to the project's personal e2e folder, git-ignored through `.git/info/exclude`, with a generic harness template, made outside every worktree, copied into each one (0.5a, R2-D5) |
| Worktree cleanup empties the main checkout's `node_modules` through the junction | The 0.5a removal recipe: unlink the junction first, never `git worktree remove --force`; tried on a scratch worktree in 0.5a and used in 0.7 |
| The term hook passes silently after an edit of the list (CRLF, blank lines), or misses a compound identifier | 0.1a normalises the list before the grep, fails closed when its self-test term is missing, and adds a substring pass for long terms |
| The owner's delivery rules stop loading when the bootstrap shrinks | The bootstrap imports `rules/delivery.md` until `playbook-runtime` loads it (R2-D4); 3.1's change note lists the sessions without a playbook that lose it, and the owner may keep the import, as a logged exception, until 4.3b and 5.5b |
| Isolation untested while the restricted project is in daily use | 1.8 (SessionStart, `eos which`, LL-09 pass^3) is in the MVP subset |
| Slice cap vs real effort | Split plan; OD-5 |
| Windows surprises (paths, shims, CRLF, missing `rg`, no `pwsh`) | Windows checklist in 1.1; 10-min `@` import spike in 0.4; term-list normalisation in 0.1a |
| Two writers of the global bootstrap | 0.4 freezes every kit writer and inverts the kit doctor's check; 1.6 owns the `@` import file; 1.8's SessionStart reports a missing `@` target, a missing canary or a returned kit block; 1.5 doctor reports a re-inserted kit block |
| Over-building the CLI | One command → slice table; others struck |
| Friction with team-owned repos | Never write team files; listing budget counts OS-installed entries only; EP-tests lets the project's own skill win; "no repository edit" means no commit and no tracked-file change (R2-D5) |
| Worktree pruning loses personal specs | 0.7 removes a worktree only when merged, clean and with its git-ignored files archived, on the owner's yes |
| Memory regresses on a workspace change | R1-D13: decision after the migration (2.8); harness memory stays machine-local and is triaged weekly (R4-D12); 2.7 sets `autoMemoryDirectory` only if 0.7 finds per-worktree memory folders |
| Hooks slow every tool call or block the owner | Owner yes; ≤ 150 ms p95; constitution mode (1.9) |
| Client data pushed to a host it may not be on | One private Vault remote; the project-boundary hook from the Vault's first push (0.1c); per-project remote policy, every project local-only until OD-13 clears it, C always local-only |
| Confidential or regulated personal data leaking | Secret hooks and the term grep from Core's first commit (0.1a); client content moved before the plan enters Core (0.1b); C registered `restricted`; client-derived evals and results only in the Vault (R1-D5) |
| Brief truncated after §17.5 | Inferred requirements are marked `INF` in [../brief/requirements.md](../brief/requirements.md); OD-1 |

## Open decisions for the owner
**Owner's answer, 2026-11-06:** defaults for OD-1, OD-3…OD-9 and OD-11; **OD-10: yes**; **OD-12: yes**. OD-2 is decided at the end of 0.3; OD-13 (per contract) and OD-14 are still open. The rule texts of OD-10 and OD-12 take effect when slice 0.3 writes them into `rules/` and 0.4 imports them; until then the owner's global instructions apply as written.

This table is the canonical home of the open decisions; the plan runs on the default until the owner answers. One reply can settle all fourteen, for example "OD-1…14: defaults; OD-10: yes; OD-12: yes; OD-13: A; OD-14: yes" or "defaults, except OD-5 = merge". OD-2, OD-10 and OD-12 change owner rules (C0), and OD-14 changes a safety net ([R-SAFE-01](rules-seed.md)), so no default stands in for the owner's yes ([R-DEL-06](rules-seed.md)): "defaults" leaves OD-2 to the end of 0.3, on its today-vs-proposed table, keeps today's R-SCOPE-01 and R-OUT-01 until the reply says "OD-10: yes" or "OD-12: yes", and adds no guard for OD-14. OD-13 is a fact about your contracts, so its default clears no project.

| ID | Question | Needed before | Default the plan assumes | If you choose otherwise |
|---|---|---|---|---|
| OD-1 | Confirm the inferred requirements (brief truncated after §17.5) | 0.0 | REQ-INF1–4 as written | The changed REQ-INF rows, and the slices that cite them, are rewritten before the 0.0 plan |
| OD-2 | Approve the rule pack seed (slice 0.3, C0), including each rule's override class, invariant or default ([rules-seed.md](rules-seed.md#override-class-proposed-approved-with-od-2)), and whether R-PROJ-01 lets a session read a `related` project without asking, as the registry assumes | End of 0.3 | None: decided at the end of 0.3 on its today-vs-proposed table | A rejected or reworded row is changed in 0.3 before the yes; 0.4 imports only an approved pack |
| OD-3 | Stop opening ~31 worktrees in one multi-root workspace? (affects LL-09 and token cost) | 2.8 | No change until after the memory migration; 0.7 prunes only merged-ticket worktrees (R2-D16) | The switch to one session per worktree runs in 0.7. Worktree sessions share their repository's one machine-local memory folder (R4-D12); only if 0.7 finds per-worktree folders does memory written there stay apart until 2.7 sets `autoMemoryDirectory` (R1-D13) |
| OD-4 | May read-only investigation dispatch the built-in Explore agent before the go-ahead sheet? | 0.6a | Allowed when the request asks to investigate (OD-10 says which request counts) | EP-research runs inline in the main session until the go-ahead; large log or multi-repository reads cost main-session context |
| OD-5 | Slice cap vs real effort: split as planned, or merge doc-only slices into deliveries of ≈ 2–2.5 h? | Phase 0 | Split plan | Merge: Phase 0 runs as 8 deliveries (0.1a+0.5a, 0.6a+0.6b+0.8a, 0.1c, 0.2, 0.3+0.4, 0.7, 0.5b+0.8b, 0.1b) in 10 sessions instead of 15; minutes are unchanged |
| OD-6 | May a `draft` component be loaded by explicit name for field runs (bug v0 runs before evals exist)? | 0.6a | Allowed: installed user-invocable only, model invocation disabled, never listed or routed (R2-D9) | No field run before evals exist: 0.8a/b move after the 1* slices (≈ 12 h of slices later), and the per-ticket comparison moves with them |
| OD-7 | Effort and token budget: the MVP is ≈ 59–75 h with overhead and up to ≈ 43M run tokens at the starting caps; the committed plan ≈ 138–152 h and ≈ 74M (≤ 98M) | Phase 3 | Proceed through Phase 0, then decide on the 0.8a/b field runs against the 0.2 per-ticket baseline (R2-D6), with the run-token figures recomputed from the 0.8b caps | Stop after Phase 0 (the maps, v0 and the rule pack stay in use), or approve the MVP now and skip the decision point after 0.8b |
| OD-8 | After slice 3.1 moves the delivery rules out of the bootstrap, sessions that run no playbook stop seeing them | 3.1 | The routing table loads `rules:delivery` for the *small change* kind too, so every session that edits code still sees them | Keep the bootstrap import as a logged budget exception until 4.3b and 5.5b (risk register) |
| OD-9 | Feature development's replay is plan-only (it stops at the go-ahead sheet), as R2-D1 does for bugs | 5.5a | Accept plan-only; a full replay waits for the `validated` milestone (trigger-gated) | A full replay needs the multi-turn harness first: re-plan it from the [archived Phase 9](../archive/roadmap/phase-9-operate.md) (9.0a–d, 345 min, ≈ 0.5M) before 5.5a, into the committed plan |
| OD-10 | Does `/bug-resolution <ticket>` count as your request to investigate, so that read-only investigation (a read-only Explore dispatch included) runs before your yes and your answer to the go-ahead sheet is the scope yes? "Edit" means a commit or a change to a tracked file (R2-D5). Text: R-SCOPE-01 today vs proposed in [rules-seed.md](rules-seed.md) (C0) | 0.6a | None for the rule (C0): until "OD-10: yes", v0 follows today's R-SCOPE-01. Recommended: yes | v0 prints the scope line and waits for your yes before it reproduces: one more owner turn per run, counted in the 0.8b comparison. A single-turn replay would then end at that scope line, so the MVP replay (3.15a) runs through the driver's two-turn mode, which 3.15a adds and which sends one scripted yes |
| OD-11 | Where do Core and the Vault live, and where are their remotes? | 0.1a | Core = `git init` in `C:\Projects\engineering-os` (this folder), every planning file untracked until 0.1b and guarded by the term hook, with a private remote on your account from the 0.1b import commit (public only after [Publishing Core](../architecture/stores-and-layout.md#publishing-core)); Vault = `C:\Projects\eos-vault` with one private remote on your account, host of your choice, added in 0.1c ([stores-and-layout](../architecture/stores-and-layout.md#vault-remote-and-the-project-boundary)); local-only projects (C always) are covered by your encrypted personal backup | Other paths are written in `eos.yaml` in 0.1a and every slice reads them from there; with no remote, 0.1c adds only the boundary hook and the Vault depends on your personal backup |
| OD-12 | May the Vault's sync step push to its private remote without asking once its hooks pass, and Core push to its private remote while Core is private? Text: R-OUT-01 today vs proposed in [rules-seed.md](rules-seed.md) (C0) | 0.1c | None for the rule (C0): until "OD-12: yes", every Vault push waits for your request in the session. Recommended: yes, because a backup that waits for a reminder lapses | Pushes stay manual: the end of a run asks before pushing |
| OD-13 | Which projects may have a copy on the Vault's private remote? Answer per project, from each contract | 0.1c | None cleared: every project stays local-only until you clear it, and C stays local-only regardless (`restricted`) | Each cleared project gets `remote: allowed` in its `project.yaml` in 0.1c, and its paths are committed from then on |
| OD-14 | Should the C0 guard of slice 1.9 also protect the safety fields of the Vault's `project.yaml` files (`sensitivity`, `remote`, `confidential_terms`, `overrides`)? A safety-net change ([R-SAFE-01](rules-seed.md)) | 1.9 | None (safety net): until your yes, those fields are C0 by classification only. `eos audit` shows their changes weekly only for cleared projects: a local-only project's `project.yaml` is git-ignored and has no history (0.0 F8). Phase 0 still treats `sensitivity: restricted` as local-only whatever `remote:` says (0.0 D8) | 1.9's PreToolUse guard and deny rules cover them, and an agent can no longer edit them outside constitution mode |
