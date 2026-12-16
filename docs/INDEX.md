# Engineering OS plan — router

> This is the only file you need to open first. Find your question, open one file, and follow its links only if needed. Every document starts with a "Load this when…" line so you can stop reading early.

## Find your question
| I want to… | Open |
|---|---|
| get the ideas first: the harness, the artifacts, self-improvement and the methodology | [concepts/INDEX.md](concepts/INDEX.md) |
| understand the whole idea in one page | [architecture/overview.md](architecture/overview.md) |
| look up a term or an ID prefix (R-, R1-D, OD-, EP-, G-, LL-) | [glossary.md](glossary.md) |
| know what was asked | [brief/requirements.md](brief/requirements.md) |
| know what the work really is (kinds, cost, playbook per kind) | [research/use-case-scan.md](research/use-case-scan.md) |
| know how I actually use agents today | Vault os-plan/research/historical-pattern-analysis.md (not in Core) |
| know what my current kit is and costs | Vault os-plan/research/current-kit-inventory.md (not in Core) |
| find the evidence behind a decision | [research/INDEX.md](research/INDEX.md) |
| decide where something goes | [architecture/taxonomy.md](architecture/taxonomy.md) |
| set up a project on a machine: its repositories, account context and credentials | [guides/configure-projects.md](guides/configure-projects.md) |
| make a rule or skill behave differently in one project | [architecture/project-isolation.md §5](architecture/project-isolation.md#5-when-projects-differ--the-variance-model) |
| know how the Vault is backed up and what may leave the machine | [architecture/stores-and-layout.md](architecture/stores-and-layout.md#vault-remote-and-the-project-boundary) |
| know how an agent finds knowledge cheaply | [architecture/context-loading.md §3](architecture/context-loading.md#3-selection-protocol-part-of-the-l0-bootstrap) |
| know how sessions turn into new rules, skills and playbooks | [architecture/knowledge-lifecycle.md §7](architecture/knowledge-lifecycle.md#7-session-scan--counting-patterns-across-sessions) |
| browse the architecture | [architecture/INDEX.md](architecture/INDEX.md) |
| check why a decision was made | [decisions/INDEX.md](decisions/INDEX.md) |
| write a skill, playbook, eval or knowledge entry | [standards/INDEX.md](standards/INDEX.md) |
| see the first playbooks (bug, feature, review, security) | [designs/INDEX.md](designs/INDEX.md) |
| know what to build first and how long it takes | [roadmap/INDEX.md](roadmap/INDEX.md) |
| see the decisions the plan's evaluation rounds produced | [decisions/ADR-0012-plan-decisions.md](decisions/ADR-0012-plan-decisions.md) (the round records are archived in Vault `os-plan/evals/`) |
| see the current Phase 0 plan, its slice log and the plan audit | [../changes/001-phase-0/plan.md](../changes/001-phase-0/plan.md) · [audit](../changes/001-phase-0/audit.md) |

Every document starts with "Load this when…", answers one question, and is its own canonical source; other documents link to it and never restate it. Maintenance is by change class, defined once in [architecture/governance.md](architecture/governance.md). Indexes are regenerated, not edited, once the `eos` CLI exists.
