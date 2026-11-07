# ADR-0012 — Plan decisions from the evaluation rounds

> Load this when a document cites `R1-Dn` … `R4-Dn` or `A-Dn` and you need the decision, or when you want to know why the plan looks the way it does after evaluation.

**Status:** accepted (owner's answers of 2026-11-06; each row has its own status) · **Date:** 2026-11-06 · **Principles:** P2, P6, P8, P10

**Context.** Independent evaluators reviewed the plan in rounds (records archived unchanged in Vault `os-plan/evals/`, local-only, on 2026-11-06). Each round's resolution set cross-cutting decisions that override earlier text. They are canonical here. The evaluation folders keep only the findings and the per-area status logs.

## Round 1 decisions
| ID | Decision | Status |
|---|---|---|
| R1-D1 | Walking-skeleton first: value in ~14 h, then tooling only as field runs need it | accepted |
| R1-D2 | Standards v0: ≤ 10 lint-checkable + ≤ 3 judgement items enforced; the rest is candidate | accepted |
| R1-D3 | The owner's rules have one home (then the seed, `docs/roadmap/rules-seed.md`); documents cite IDs | accepted; the home is [`rules/`](../../rules/index.md) since slice 0.3 (A-D4), and the seed was deleted in 002 |
| R1-D4 | Core-bound text is client-neutral; client content is Vault-bound (slice 0.1b) | accepted |
| R1-D5 | Eval results have one home: Vault `metrics/evals/` | accepted |
| R1-D6 | Review execution model (b): the main session runs `code-review`; reviewer and refuter are separate depth-1 dispatches | accepted |
| R1-D7 | OS-controlled always-loaded budget = 1,200 + 2,500 + 800 + 1,500 = 6,000 tokens; team and harness reported separately | accepted |
| R1-D8 | LL-09: warn on workspace mismatch, edit nothing, ask to reopen | accepted |
| R1-D9 | No search CLI; native search over the printed scope directories (until trigger T1) | accepted |
| R1-D10 | Affordable validation: per-kind trial caps; `validated` only after ≥ 3 field runs; wall-time guard | accepted, refined by R2-D1 and R2-D10 |
| R1-D11 | Two human gates on the happy path: go-ahead and ship | accepted, refined by R2-D8 |
| R1-D12 | Stand-ins and extension points (EP-repro-suite, EP-review, EP-research, EP-tests, additional repositories) | accepted, refined by R2-D5 |
| R1-D13 | Workspace change is an owner decision after the memory migration | accepted |
| R1-D14 | Secret hooks and audit early; one CLI list | accepted |
| R1-D15 | Designs split into folders (README, trace, evals, gaps, bindings) | accepted |
| R1-D16 | Four change classes with a lighter procedure; weekly triage and a monthly generated report | accepted |
| R1-D17 | Later: generate site data and coverage from Markdown; decision-sheet rule in Phase 0; seed from the ai-kit | accepted |

## Round 2 decisions
| ID | Decision | Status |
|---|---|---|
| R2-D1 | Field-first MVP: a diagnosis-only replay on real repositories (to the go-ahead sheet) plus ≥ 3 field runs earn `experimental`. The synthetic harness is built on evidence or at `validated` | accepted |
| R2-D2 | Phase 0 bootstrap via native `@` imports and the listing diet via `skillOverrides`; the generator comes in Phase 1 | accepted |
| R2-D3 | The security build (Phase 7) and the kit successor (6.3a/b) are trigger-gated; their designs stay | accepted |
| R2-D4 | Delivery rules stay loaded until `playbook-runtime` loads them (logged budget exception) | accepted |
| R2-D5 | EP-repro-suite defaults to the project's git-ignored personal e2e folder; "no repository edit" means no commit and no tracked-file change | accepted |
| R2-D6 | Per-ticket baseline from recorded past sessions (slice 0.2) | accepted |
| R2-D7 | Phase 0 order puts the first field run early: ≈ 5.7 h of slices (≈ 8 h with reviews) after round 3 | accepted |
| R2-D8 | Outward approvals are valid only in the acting session; standing approvals cover only non-outward actions | accepted |
| R2-D9 | A draft is installed user-invocable only (model invocation disabled): invocable by name, never listed or routed | accepted |
| R2-D10 | Gate cases always run 3 trials (pass^3); run-token figures recomputed at the caps | accepted |
| R2-D11 | One lint-check table with a "built in slice" column; unbuilt checks are candidate; a duplicate-text check in Phase 1 | accepted |
| R2-D12 | Skills inline until evidence; `eos-requires` lists only what exists; `verifier` and `security-reviewer` optional until built | accepted |
| R2-D13 | Migrated assets start at `draft` with usage as `eos-origin` (supersedes the "start at experimental" sentence of ADR-0011) | accepted |
| R2-D14 | Standards cite owning slices, not "Phase 0" | accepted |
| R2-D15 | Advisory databases are refreshed outside audit runs; the audit checks the date | accepted |
| R2-D16 | Phase 0 archives the memory index and prunes merged-ticket worktree folders | accepted |
| R2-D17 | Decisions live in this ADR; non-bug designs are *candidate*; a glossary is added | accepted |

## Round 3 decisions
| ID | Decision | Status |
|---|---|---|
| R3-D1 | Phase 9's synthetic harness and `validated` milestones are trigger-gated: `validated` is needed only to install a playbook in a team repository or share it. Saves ≈ 134M committed run tokens and ≈ 20 h | accepted |
| R3-D2 | Phase 0 opens with slice 0.0: design review of every Core/Vault boundary field plus a short plan (R-DEL-05) | accepted |
| R3-D3 | A carve-out of R-SCOPE-01 for read-only investigation under `/bug-resolution` is **proposed** (OD-10). Until the owner says yes, v0 waits for a yes after its scope line | accepted by A-D5 (OD-10: yes) |
| R3-D4 | New MVP slice 1.13 runs the LL suite in Claude Code; LL-05 targets phase files of v1 | accepted |
| R3-D5 | Every build slice regenerates the design's `trace.md` against the built step IDs; every brief step and output maps to a step or to a Limitation the owner accepted | accepted; brief mapping superseded by A-D1 |
| R3-D6 | Bug v0 covers the brief's steps 21 (fix relevant findings) and 23 (check DoD). It is installed by a copy script that adds `disable-model-invocation`, specs live in a folder excluded through `.git/info/exclude`, and worktrees are removed junction-safely | accepted |
| R3-D7 | The Claude bootstrap is an `@`-import file, listed in the manifest with no hash header | accepted |
| R3-D8 | The site gains a Directory view; it shows bug v0 as what ships first and v1 as the candidate | superseded by A-D3 (site archived) |

## Round 4 decisions (owner-requested revision, 2026-11-06)
| ID | Decision | Status |
|---|---|---|
| R4-D1 | One Vault with one private remote on the owner's account. Client-bearing content lives only under project-keyed paths; every project starts local-only and is cleared per contract (OD-13); `restricted` projects never leave the machine; the pre-push hook checks every commit it pushes. A per-client split stays a trigger, kept cheap by the boundary ([stores-and-layout](../architecture/stores-and-layout.md#vault-remote-and-the-project-boundary)) | accepted |
| R4-D2 | Pushing the Vault without asking is **proposed** as a carve-out of R-OUT-01 (OD-12). Until the owner says yes, every Vault push waits for a request | accepted by A-D5 (OD-12: yes) |
| R4-D3 | Variance model: every project difference is a fact (maps), a parameter (`bindings:` in `project.yaml`, declared by `eos-bindings`), a method delta (an extension point) or an exclusive method (a project skill), never a copy ([project-isolation §5](../architecture/project-isolation.md#5-when-projects-differ--the-variance-model)) | accepted |
| R4-D4 | Rules carry an override class, invariant (`override: never`) or default (`override: project`). Precedence puts team rules and project overrides above defaults and below invariants. Each seed rule's class is approved with OD-2 | accepted; classes approved by A-D4 |
| R4-D5 | A failure in one project is fixed in its binding or extension; the same failure in two or more projects is fixed in Core | accepted |
| R4-D6 | A knowledge entry's `id` is its file name; links are `[[id]]`, written forward only; backlinks come from search and `dist/graph.json`; Core never links a Vault `id` (LC-21, slice 2.2b) | accepted |
| R4-D7 | Retrieval protocol with a budget: search the generated indexes, fall back to the root index with topic aliases, open ≤ 3 entries and follow ≤ 1 link; ≤ 4 file reads and ≈ 3k tokens per question; no embeddings until T2 fires (T1 adds only a lexical index) ([context-loading §3](../architecture/context-loading.md#3-selection-protocol-part-of-the-l0-bootstrap)) | accepted |
| R4-D8 | Weekly session scan (`eos scan`): script stages count patterns in the owner's prompts, tool names and errors; one card stage writes ≤ 10 cards per project; it never creates a component, and T5 stays gated (slices 2.11a/b, [knowledge-lifecycle §7](../architecture/knowledge-lifecycle.md#7-session-scan--counting-patterns-across-sessions)) | accepted |
| R4-D9 | New slices 0.1c (90 min), 2.2b (105), 2.11a and 2.11b; slices 0.4, 0.6a, 0.1b, 1.8 and 3.1 grow by 15 min and 3.15a by 30; slice 2.7 moves to on evidence: + 6.75 h of committed slices, ≈ + 9–11 h with overhead, ≈ + 0.1M run tokens; the first field run comes after ≈ 5.9 h of slices; the weekly triage grows to ~15 min | accepted |
| R4-D10 | The Vault boundary after review: store-level files (log, topics, root index, graph) exist per scope; unregistered repositories write only to git-ignored `inbox/unregistered/`; projects resolve by repository identity; the term list is machine-local and every hook fails closed without it; one sync script is the only git writer, with `merge=union` for JSONL; a `.ignore` file keeps git-ignored project paths searchable (Vault `os-plan/evals/` DG4-01/02/03/05, CS4-01/02/03) | accepted |
| R4-D11 | A project is a product with keyed repositories; bindings may be keyed per repository; A and its BFF are one registered project; agents edit only the active project's repositories (Vault `os-plan/evals/` DG4-06) | accepted |
| R4-D12 | Harness auto-memory stays machine-local and is triaged weekly; slice 2.7 is built only if 0.7 finds per-worktree memory folders, and then with `autoMemoryDirectory`, not junctions (Vault `os-plan/evals/` DG4-04) | accepted |
| R4-D13 | The rules that keep the owner in control (R-SCOPE-01/02, R-DEL-02, R-REV-01) are proposed invariant; every invariant names a non-prompt enforcement or is marked advisory; each rule carries a set, `generic` or `pack`, so Core can be published without the owner's pack (Vault `os-plan/evals/` CS4-07, DG4-07, DG4-09) | accepted; classes approved by A-D4 |
| R4-D14 | The session-scan extractor keeps typed owner prompts only, resolves the project per turn, stores signatures instead of text, runs the card stage per project and keeps counts per machine (Vault `os-plan/evals/` DG4-08/13/14/21, CS4-11) | accepted |

## Plan audit decisions (owner-approved, 2026-11-06)
Source: [changes/001-phase-0/audit.md](../../changes/001-phase-0/audit.md) and its change notes `c0-audit-1-3.md` … `c0-audit-8.md`.

| ID | Decision | Status |
|---|---|---|
| A-D1 | A design's trace keeps only the owner habits it encodes. The brief-coverage mapping is retired, which supersedes the brief-mapping part of R3-D5; build slices check each habit against the built step IDs | accepted |
| A-D2 | Generic authoring and evaluation theory leaves the reading path. Standards keep only what lint checks, the gates and our formats; the cut text is kept in Vault `os-plan/cut-2026-11-06/` | accepted; amended 2026-11-07 by [changes/005 D5](../../changes/005-skill-best-practices/plan.md#2-decisions-2026-11-07): a standard may hold a review checklist that links an external authoring guide, one line per item, without restating it |
| A-D3 | Evaluation-round records, public-tool research, the site and the coverage table are archived. Phases 7 and 8 and the Phase 9 milestones are archived plans, re-planned when their trigger fires (refines R2-D3 and R3-D1) | accepted |
| A-D4 | OD-2 is decided: the rule pack, the override classes and the drops as written in `changes/001-phase-0/c0-0.3-rule-pack.md`, with 11 invariants advisory until a hook exists (completes R4-D4 and R4-D13) | accepted |
| A-D5 | OD-10 and OD-12 are answered yes (roadmap "Owner's answer, 2026-11-06"); their texts are in force in `rules/core.md` R-SCOPE-01 and R-OUT-01 (closes R3-D3 and R4-D2) | accepted |

**Consequences.** Documents cite `R1-Dn` … `R4-Dn` and `A-Dn` and link here. Superseded sentences in earlier ADRs stay as written, because ADRs are append-only; this ADR names what supersedes them.
