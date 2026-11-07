# Engineering OS — overview

> Load this first if you have never seen the system. One page: what it is, the parts, how a task flows, what it deliberately does not do. Everything else is linked, not repeated.

**Own the context. Share the knowledge. Rent the intelligence.**
The Engineering OS is a set of plain-text repositories and a small CLI (`eos`) that hold your rules, skills, playbooks, agent roles and knowledge **once**, and generate the thin files an AI harness needs to use them. Claude Code is the one harness in use; others are archived until a trigger fires (`changes/001-phase-0/c0-audit-8.md`). Models and harnesses are interchangeable executors; the context is yours.

## The parts

```
          Claude Code     (other harnesses: archived, on trigger)               ← rented intelligence
               ▲               ▲               ▲                ▲
               └──── generated adapters: bootstrap · skill installs · agent files · rules · hooks ────┘
                                         ▲
                     eos CLI (one small command per real need; list in stores-and-layout.md)
                                         ▲
   ┌──────────────────────────┐  ┌─────────────────────────────┐  ┌──────────────────────────┐
   │ CORE  engineering-os     │  │ VAULT  eos-vault (private)   │  │ PROJECT REPOS (team)     │
   │ rules · skills · playbooks│  │ second brain                 │  │ AGENTS.md / CLAUDE.md    │
   │ agents · knowledge · evals│  │ projects/<id>: overlay,      │  │ team rules and skills    │
   │ standards · adapters      │  │   learnings, evals, memory   │  │ docs, ADRs               │
   │ shareable, no client data │  │ runs · metrics · promotions  │  │ owned by the team        │
   └──────────────────────────┘  └─────────────────────────────┘  └──────────────────────────┘
```

| Part | One line | Details |
|---|---|---|
| Principles | Ten rules every design choice follows | [principles.md](principles.md) |
| Component types | Rule, Skill, Playbook, Agent, Knowledge, Eval — and where each goes | [taxonomy.md](taxonomy.md) |
| Stores | Core, Vault, Project repos — split by owner and sharing boundary | [stores-and-layout.md](stores-and-layout.md) |
| SSOT | One canonical file per fact; everything else references or is generated | [ssot.md](ssot.md) |
| Loading | L0 bootstrap → L1 discovery → L2 activation → L3 step resources → L4 retrieval | [context-loading.md](context-loading.md) |
| Adapters | What each harness receives and how | [adapters.md](adapters.md) |
| Isolation | Project-scoped knowledge; explicit cross-project access | [project-isolation.md](project-isolation.md) |
| Lifecycle | Learning gate, consolidation, promotion, health | [knowledge-lifecycle.md](knowledge-lifecycle.md) |
| Agents | One agent by default; two subagent roles to start (reviewer, researcher), others when a step needs them; handoff rules | [agents-and-orchestration.md](agents-and-orchestration.md) |
| Governance | Change classes C0–C3, approvals, audit | [governance.md](governance.md) |
| Security | Data classes, scans, untrusted input | [security-and-privacy.md](security-and-privacy.md) |

## How a task flows
1. The harness starts and loads the generated **bootstrap** (≤1.2k tokens) and the OS-installed **skill listing** (≤2.5k tokens); a hook prints the active project and its scope directories.
2. The agent **classifies** the task; the routing table points a bug to `bug-resolution`, a feature to `feature-development`, a review to `code-review`.
3. The playbook core loads; each **phase** loads its own detail and the **skills its steps name**, nothing earlier.
4. Questions are answered by **searching** the active scopes (project overlay, personal, global), never by browsing.
5. Gates require **evidence**; the run state on disk survives compaction and new sessions.
6. The **learning gate** keeps at most three lessons, in the project scope by default; generic ones queue for promotion.
7. Run metrics feed **evals and reviews**; components earn maturity by results, not by text.

## What it deliberately does not do (yet)
No database, vector search or graph store until a measured trigger fires (a generated link file, `dist/graph.json`, is all there is) ([knowledge-lifecycle.md §6](knowledge-lifecycle.md#6-upgrade-triggers-no-database-until-one-fires)). No multi-agent orchestrator in the MVP ([agents-and-orchestration.md §7](agents-and-orchestration.md#7-orchestrators-and-executable-workflows)). No per-harness content. No client data in Core.

## What changes for you, measurably
| Today (measured) | Target |
|---|---|
| ~13–21k tokens always loaded across the three main projects (estimate), up to ~67k when the wrong workspace is open | ≤ 6k OS-controlled tokens per project ([context-loading.md §1](context-loading.md#1-loading-tiers-and-budgets)), team assets reported separately |
| The same rule restated in up to 6 files; drifted copies of kit skills | One source per rule; generated adapters; drift detected by `eos doctor` |
| Learnings in per-harness memory files, ~4.8k tokens loaded every session | Scoped, searchable learnings; memory index ≤ 800 tokens |
| Skills judged by reading them | Skills and playbooks gated by evals and field metrics |
