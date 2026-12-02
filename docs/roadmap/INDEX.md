# Roadmap — implementation plan

> Load this to know what to build, in which order, how long it takes and how you know a phase is done. Open only the phase file you are executing. Decisions R1-D1…D17, R2-D1…D17, R3-D1…D8, R4-Dn and A-Dn are defined in [ADR-0012](../decisions/ADR-0012-plan-decisions.md); the open decisions OD-1…OD-14 are defined at the end of this file; terms are in the [glossary](../glossary.md).

## Contents

[Why this order](#why-this-order-evidence) · [Conventions](#conventions) · [Phases](#phases) · [Totals](#totals) · [Payback](#payback-estimate) · [Critical path and MVP](#critical-path-and-mvp) · [CLI commands](#cli-commands-and-the-slice-that-builds-them) · [Success criteria](#success-criteria-for-the-engineering-os) · [Risks and open decisions](#risks-and-open-decisions) ([risk register](risks-and-decisions.md#risk-register), [open decisions](risks-and-decisions.md#open-decisions-for-the-owner))

## Why this order (evidence)
The order follows the evidence in Vault os-plan/research/historical-pattern-analysis.md §8–§9, not the brief's listing order.
- **Walking skeleton first, value first inside it.** Heavy orchestrated pipelines were built, measured as slow and abandoned; the assets that survive are thin. The field-run clock starts in Phase 0: the first field run comes after ≈ 6.4 h of slices, ≈ 8.5 h with reviews, usually two working days (R1-D1, R2-D7; the canonical figure is the [Phase 0](../archive/roadmap/phase-0-walking-skeleton.md) order line).
- **The bug reproduce-and-fix loop** is the most retyped procedure (backlog #1): a single-skill v0 ships in Phase 0. The v1 of Phase 3 earns `experimental` field-first, from a diagnosis-only replay on the real repositories plus field runs, not from a synthetic harness (R2-D1).
- **Project operational knowledge** cost the most when missing (28 prompts in 6 sessions; backlog #2): maps for the main project and its BFF ship in Phase 0.
- **The plan-validate-go-ahead gate** is the most repeated instruction (34 prompts in 16 sessions; backlog #3 and #6): its rule and decision sheet ship in Phase 0 (R1-D17).
- **Listings and the memory index, not instructions, are the largest always-on cost** (about half of the 13–21k first-turn baseline in projects A/B/C): the listing, MCP and memory-index diet ships in Phase 0 (R2-D16).
- **Tooling follows need.** CLI pieces, schemas and evals are built when a field run or a later phase needs them; each Phase 1 slice names what needs it. The synthetic eval harness waits for the first `validated` milestone, which is trigger-gated (R2-D1, [Phase 9](phase-9-operate.md)); the security build and the kit successor wait for their triggers (R2-D3). The owner rejected a custom query CLI on measured evidence, so there is no `eos find` (R1-D9).
- **Memory is per folder and duplicated**: Phase 0 archives the per-ticket notes; the knowledge layer is triage-first, and the workspace change waits for the migration (R1-D13).
- **No Codex or Cursor workload was observed**: multi-harness work is trigger-gated; portability is a format constraint from day one.

## Conventions
- **Owner rules** ([rules/index.md](../../rules/index.md)). Every slice: R-SCOPE-01, R-DEL-01, R-DEL-02, R-DEL-03, R-TEST-01, R-TEST-02, R-REV-01, R-OUT-01, R-PROG-01. Size-L phases: R-DEL-05, R-CTX-01. Rule and safety-net changes: R-DEL-06, R-SAFE-01.
- **Slice tables.** Columns: slice, what, minutes, run tokens, acceptance items (each one a check), done when (a predicate that is true or false at slice end). Every slice is ≤ 120 min. A row marked (overhead) is the design review and plan of a size-L phase: it is counted in the overhead, not in the slice totals.
- **Run tokens** are tokens spent by the eval or field runs a slice launches: planned trials × the per-kind trial cap of [formats-and-runner §5](../standards/evaluation/formats-and-runner.md#5-cost-control) at its starting values. Gate cases count 3 trials (R2-D10). A baseline arm that may run live is shown apart, since it costs 0 when the arm is a recorded session. "—" means the working session only. Slice 0.8b recomputes every figure from the calibrated caps.
- **(on evidence)** marks a slice built only when a field run, a replay case or an eval shows the failure it fixes, or, for 3.8–3.12, when a later phase's design requires the skill (Phase 3 rule); otherwise it is struck. Totals show both bounds.
- **(trigger-gated)** marks a slice or phase built only when its trigger fires; the trigger is defined once, in its phase file. It is outside the committed total (R2-D3).
- **(Vault-bound)** marks an acceptance item that names an owner project; slice 0.1b moves it to Vault `os-plan/` and leaves the neutral form in Core.
- **Project letters.** A = the main product, registered as one project with two repositories, its front end and its BFF (A-BFF, repository key `bff`); B = a second front end; C = the restricted project. The binding to real projects is written in slice 0.1a and lives in the Vault.
- **Size.** Phases 0, 2 and 6 cross a store boundary: they are size L and get a design review and a short plan ([R-DEL-05](../../rules/index.md)). Phase 0's are slice 0.0, with the plan at `changes/001-phase-0/plan.md`. The others are size M and write no plan files. Slice 3.1 freezes the run-state format and gets a field-level design review without a phase plan.

## Phases
| # | Phase | Goal (one line) | Size | Slices | Estimate | Run tokens (upper) | Depends on |
|---|---|---|---|---|---|---|---|
| 0 | [Walking skeleton](../archive/roadmap/phase-0-walking-skeleton.md) | Maps for A, bug v0 and the first field run early (figure in the Phase 0 order line); then the per-ticket baseline, rule pack, native `@` bootstrap, listing and memory-index diet, A-BFF map, calibration, the store split and the Vault remote | L | 13 (+ 0.0 in overhead, done) | 18 h | ≈ 1.6M | — |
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
Overhead of **35–40 %** on top of slice minutes covers the design review and short plan of the size-L phases (Phase 0's is slice 0.0), one review per delivery with up to 5 rounds ([R-REV-01](../../rules/index.md)) and the owner's review time. Sessions = one per slice plus a design and a docs session per size-L phase ([R-CTX-01](../../rules/index.md); Phase 0's are 0.0). Ranges run from the committed figure (35 % overhead) to the figure with every on-evidence slice (40 %). Phases 7, 8 and the Phase 9 milestones are archived triggers and have no row.

| Scope | Slices | Slice hours | With overhead | Sessions | Run tokens (upper, at the starting caps) |
|---|---|---|---|---|---|
| MVP (0 + 1* + 3) | 30–35 | 43.5–53.3 h | ≈ 59–75 h | 32–37 | ≈ 21.6M; ≤ 30.6M with a live baseline arm; ≤ 42.7M with the on-evidence slices |
| Committed plan (every phase except the trigger-gated work) | 66–70 | 102.0–108.7 h | ≈ 138–152 h | 72–76 | ≈ 74M; ≤ 98M with live baseline arms and the on-evidence slices |
| Trigger-gated (6.3a/b only) | 2 | 3.5 h | ≈ 4.7–4.9 h | 2 | — |
| Maximum (committed plan + 6.3a/b) | 72 | 112.2 h | ≈ 151–157 h | 78 | ≈ 74M; ≤ 98M with live baseline arms and the on-evidence slices |

The MVP strikes every on-evidence slice (3.8–3.12: 585 min). The committed plan counts 3.8, 3.11 and 3.12 (345 min), which trigger (b) builds before Phases 4 and 5, and strikes 2.7, 2.9, 3.9 and 3.10 (405 min). Phase 9's cadence (~15 min weekly, 30 min monthly) is committed and not in the totals. Phases 7 and 8 and the Phase 9 milestones are archived ([c0-audit-7.md](../../changes/001-phase-0/c0-audit-7.md)). The owner's ≈ 2 h slice cap forces splits that real effort would not; this plan splits (OD-5 default). Raising the cap for doc-only slices merges sessions, not minutes.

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
- **First value:** the first field run, at the point the [Phase 0](../archive/roadmap/phase-0-walking-skeleton.md) order line gives (R2-D7); the end of Phase 0 at 1,080 min of slices (18 h; ≈ 24–25 h with overhead, which includes 0.0) with maps for A and A-BFF, bug v0 in field use, one rule source imported natively, a smaller listing and memory index, a per-ticket baseline, and the Vault on its private remote.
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

## Risks and open decisions

The risk register and the owner's open decisions (OD-n) are in [risks-and-decisions.md](risks-and-decisions.md).
