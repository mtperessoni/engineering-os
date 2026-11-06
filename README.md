# Engineering OS

**Own the context. Share the knowledge. Rent the intelligence.**

A personal system that keeps rules, skills, playbooks, agent roles and knowledge in one canonical place. It generates the thin files Claude Code needs to use them, and loads only what each task requires.

**Status (2026-11-06):** Phase 0 is under way; [changes/001-phase-0/plan.md](changes/001-phase-0/plan.md) holds the slice log and every decision.
- **Done:** slices 0.0, 0.1a, 0.2, 0.3, 0.5a and 0.5b.
- **0.6a:** bug v0 is installed by name only (`/bug-resolution <ticket>`), with its permissions and the OD-10 line applied.
- **Plan audit:** all 8 notes are applied ([audit](changes/001-phase-0/audit.md)). The reading path keeps only our use cases, processes, decisions and evidence; generic teaching and history are archived.

## Next step
1. **Restart VS Code**, so that gitleaks is on the PATH; every commit is refused until then. In a fresh session, run the 0.6a prompt test of [the settings proposal](changes/001-phase-0/0.6a-settings-proposal.md) (§1, "Test after applying").
2. **Give the inputs only you have:**
   - a closed bug of A with its fix commit, for 0.6b's dry run;
   - an encrypted backup (tool, target, schedule) and the Vault's private repository, for 0.1c;
   - real bug tickets, for the field runs 0.8a and 0.8b.
3. **Answer the two decisions still open:** OD-13 (which projects may go to the Vault's remote) and OD-14 (the 1.9 guard on `project.yaml` safety fields). The rest are answered ([roadmap](docs/roadmap/INDEX.md#open-decisions-for-the-owner)).

## Cost and stop points
| Scope | Effort (with reviews) | Run tokens | Stop point |
|---|---|---|---|
| Phase 0, walking skeleton | ≈ 24–25 h | ≈ 1.6M | After field runs 2–3 (OD-7): continue only if they beat your recorded baseline |
| MVP (Phase 0 + MVP foundations + bug playbook v1) | ≈ 59–75 h | ≈ 22M (≤ 43M) | MVP exit: go or stop for code review |
| Committed plan | ≈ 138–152 h | ≈ 74M (≤ 98M) | Each phase exit |

[docs/roadmap/INDEX.md §Totals](docs/roadmap/INDEX.md#totals) is canonical; when the figures differ, the roadmap wins. Estimated payback: Phase 0 in about 12–17 weeks, the committed plan in about 1.3–2 years ([§Payback](docs/roadmap/INDEX.md#payback-estimate)).

## Read in this order (stop whenever you have what you need)
1. [docs/architecture/overview.md](docs/architecture/overview.md): the whole idea on one page.
2. [docs/research/use-case-scan.md](docs/research/use-case-scan.md): what the work really is, and which playbook covers each kind.
3. [docs/INDEX.md](docs/INDEX.md): the router. Find your question there and open one file. Terms are in [docs/glossary.md](docs/glossary.md).

## In sixty seconds
- **Three stores:**
  - *Core* (this repo): shareable, never holds client data, and becomes public only after its publishing checks.
  - *Vault* (private): per-project maps, run state and metrics. Client data lives only under project folders, and restricted projects never leave the machine.
  - *Project repos*: owned by their teams.

  See [ADR-0002](docs/decisions/ADR-0002-three-stores.md) and [stores and layout](docs/architecture/stores-and-layout.md#vault-remote-and-the-project-boundary).
- **Projects differ through data, not forks.** Facts go in the project maps, parameters in `project.yaml` bindings, and method changes at extension points. A rule is either invariant or a default a project may replace ([project isolation §5](docs/architecture/project-isolation.md#5-when-projects-differ--the-variance-model)).
- **Skills and playbooks live in Core** (`skills/`, `playbooks/`). Installed copies under `~/.claude/skills/` are generated, and the Vault holds only per-project extensions ([skill standard](docs/standards/skill-authoring/README.md#where-a-skill-lives)).
- **No component without a measured gap.** A skill or playbook exists only when a baseline without it fails, and it earns trust through replays and field runs ([ADR-0010](docs/decisions/ADR-0010-evidence-gated-maturity.md)).
- **Lazy loading with budgets.** The target is ≤ 6k OS-controlled always-loaded tokens. Slice 0.2 measured a median first turn of ≈ 80.8k tokens, of which ≈ 14.3k come from files the OS can shape ([ADR-0006](docs/decisions/ADR-0006-tiered-loading-budgets.md)).
- **Decisions in one place:** [ADR-0012](docs/decisions/ADR-0012-plan-decisions.md) holds the evaluation-round and audit decisions.

## Confidentiality of this plan
Client and project names never appear in Core. Four kinds of content named them, and roadmap slice 0.1b moved them to the Vault, under `os-plan/`:
- the history analysis (`research/`);
- the kit inventory (`research/`);
- the designs' `bindings.md` files (`designs/<design>/`);
- the roadmap items marked "(Vault-bound)" (`roadmap-vault-bound.md`).

The evaluation rounds, which also named clients, are in Vault `os-plan/evals/`. Core cites these files as plain-text Vault references, never as links.

## Language
Every document is in English.
