# Per-path responsibility table

> Load this when you need, for one path of Core, the Vault or a project, who edits it, whether it is canonical, how it loads and how it is referenced; where each store lives is in [stores-and-layout.md](stores-and-layout.md).

## Per-path responsibility table

| Path | Responsibility | Canonical? | Who edits (class) | Load tier | Referenced as |
|---|---|---|---|---|---|
| `rules/core.md` | Essential always-on rules | Canonical | Owner only (C0) | L0 via generated bootstrap | `R-<AREA>-NN` |
| `rules/<area>.md` | Scoped rules | Canonical | Owner approves (C0) | `bootstrap.md`, `core.md` and `delivery.md` imported by the owner's global instructions in every session; a rule loaded on its trigger read from `index.md` at its step (`playbook-runtime` was never built); path-scoped rules through the harness's path rules | `R-<AREA>-NN` |
| `skills/<n>/SKILL.md` | Capability | Canonical | Agent drafts; owner approves from `validated` (C1) | L1 description, L2 body | skill name |
| `skills/<n>/references/*` | Detail | Canonical | as above | L3 on demand | relative path |
| `playbooks/<n>/SKILL.md` | Process core | Canonical | C1 | L1/L2 | playbook name |
| `playbooks/<n>/references/*` | Know-how by topic | Canonical | C1 | L3 when its Know-how condition holds | relative path |
| `agents/<n>.md` | Role profile | Canonical | C1 | Harness agent listing (L1) | agent name |
| `profiles/*.yaml` | Install bundles | Canonical | C1 | Not loaded; drives adapters | profile name |
| `knowledge/**` (Core) | Generic knowledge | Canonical | Agent proposes, owner merges (C1) | L4 search | path |
| `docs/decisions/ADR-*` | Decisions | Canonical, append-only | Owner (C0) | L4 | `ADR-NNNN` |
| `docs/architecture/**`, `docs/standards/**` | Architecture and standards | Canonical | Owner (C0) | L3/L4 when authoring | path |
| `docs/designs/**`, `docs/roadmap/**` | Playbook designs and the plan | Canonical | Agent drafts; owner approves (C1) | L3/L4 when building | path |
| `evals/**`, `*/evals/` | Verification definitions; aggregate summaries | Canonical | Agent + owner (C1) | Never in task context | path |
| `adapters/<h>/` | Templates | Canonical | C1 | Not loaded | — |
| `dist/**` | Catalogs and indexes | **Derived** | `eos index` only | L1 polyfill / L4 | — |
| Harness files (`~/.claude/CLAUDE.md`, agent files, skill links) | Entrypoints | **Derived** | `eos sync` only | L0/L1 | — |
| Vault `inbox/` | Raw captures (machine-local, git-ignored) | Canonical until triaged | Agent (C3) | Never auto-loaded | path |
| Vault `knowledge/**` | Second brain | Canonical | Agent + owner (C2) | L4 search | path |
| Vault `projects/<id>/context.md` | Project overlay | Canonical | Agent proposes, owner curates (C2) | L1-project (≤ 1,500 tokens) | path |
| Vault `projects/<id>/learnings/**` | Lessons | Canonical | Agent writes `observed`; owner confirms (C2) | L4 search, project-scoped | path |
| Vault `projects/<id>/environment.md`, `conventions.md` | Operational maps | Canonical | Agent proposes, owner curates (C2) | Loaded by the playbook steps that need them | path |
| Vault `projects/<id>/evals/` | Client-derived eval cases | Canonical | Agent + owner (C2) | Never in task context | path |
| Vault `projects/<id>/project.yaml` | Registry: scope, sensitivity, remote policy, bindings, overrides | Canonical | Owner. The safety fields (`remote`, `sensitivity`, `confidential_terms`, `egress`, `related`) and `overrides:` are C0 and need the owner's yes ([R-SAFE-01](../../rules/core.md)); `bindings` are C2 | Read by the resolver (`tools/which-lite.mjs`, later `eos which`) and by the steps that read a binding | path |
| Vault `projects/<id>/review-lenses/`, `extensions/` | Method deltas at extension points | Canonical | Agent proposes, owner curates (C2) | Loaded at the extension point's step | path |
| Vault `projects/<id>/candidates/` | Session-scan cards | Inbox, triaged | `eos scan` (C3) | Never auto-loaded | path |
| Vault `projects/<id>/e2e-kit/` | Reusable e2e kit: logins, page objects, API helpers, regression specs by area, catalog (plan 067) | Canonical for kit code and the catalog; identities and environments stay in `environment.md` | `/e2e-kit` (C2); runs add only `specs/tickets/<KEY>/` | Run by playbook steps when `e2e_kit` is bound; its `node_modules`, saved logins and output never in git, search or backup | path from `project.yaml` |
| Personal e2e folder (git-ignored, in the project worktree) | Reproduction harness and specs (EP-repro-suite default, R2-D5) | Canonical for specs; copies are evidence in run state | Agent (C2) | Run by playbook steps; specs indexed by subject key in run state | path from `environment.md` |
| Harness auto-memory (machine-local: the harness's own folder, or the one `autoMemoryDirectory` that slice 2.7 sets if it is built; never in the Vault) | Harness auto-memory | Inbox, triaged weekly into learnings | Harness + agent (C3) | Index loaded by the harness (L0-memory) | path |
| Vault `projects/<id>/metrics/evals/`, `metrics/evals/core/` | Eval results | Append-only, canonical | `eos eval` only | Never in task context | — |
| Vault `promotions/` | Promotion queue | Run-like | Agent proposes (C3), owner decides | Never auto-loaded | path |
| Vault `projects/<id>/tickets/<subject>/runs/**` | Run state | Ephemeral | Agent (C3) | Loaded only by its own run | path |
| Vault `projects/<id>/tickets/<subject>/logs/` | Session digests and notes of one subject | Append-only | `tools/run-log` | Read by G-LEARN of the same subject | path |
| Vault `projects/<id>/metrics/runs/`, `projects/<id>/metrics/patterns/` | Field data, scan counts | Append-only | `eos` tooling | Never in task context | — |
| Vault `projects/<id>/archive/memory/` | Archived harness memory | Archive | `tools/diet/memory-archive.mjs` | Never auto-loaded | path |

Depth rule: documentation and knowledge folders form a tree of indexes with free depth, where a folder splits when its index passes about 30 lines ([../standards/knowledge-entry.md](../standards/knowledge-entry.md) §1 and §5). Run records keep their fixed layout: a run folder is five levels below `projects/` (project, `tickets`, subject, `runs`, run) and may hold two more.
