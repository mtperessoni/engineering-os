# Decisions (ADRs)

> Load the one ADR whose decision you are questioning; this index is enough to know which.

| ADR | Decision in one line | Status |
|---|---|---|
| [ADR-0001](ADR-0001-markdown-git-canonical.md) | Markdown + git are canonical; no database until a measured trigger fires. | accepted; superseded in part (T1 only) |
| [ADR-0002](ADR-0002-three-stores.md) | Three stores split by owner and sharing boundary: Core, Vault, Project repos. | accepted |
| [ADR-0003](ADR-0003-six-component-types.md) | Six canonical types (Rule, Skill, Playbook, Agent, Knowledge, Eval); Workflow and Memory folded. | accepted; superseded in part |
| [ADR-0004](ADR-0004-playbooks-as-agent-skills.md) | Skills and playbooks use spec-only Agent Skills frontmatter; custom data under `metadata`. | accepted; superseded in part |
| [ADR-0005](ADR-0005-generated-adapters.md) | Harness files are generated adapters with hash headers and a manifest. | accepted; Claude Code only |
| [ADR-0006](ADR-0006-tiered-loading-budgets.md) | Tiered loading with lint-enforced budgets, profiles, routing table, step-scoped loads. | accepted |
| [ADR-0007](ADR-0007-project-local-promotion.md) | Learnings are project-local; promotion is explicit, sanitised and traceable. | accepted |
| [ADR-0008](ADR-0008-single-agent-default.md) | One agent by default; two subagent roles to start (reviewer, researcher); no orchestrator in the MVP. | accepted |
| [ADR-0009](ADR-0009-change-classes.md) | Change classes C0–C3 with layered enforcement and weekly audit. | accepted |
| [ADR-0010](ADR-0010-evidence-gated-maturity.md) | One maturity scale for all components, gated by evals and field use. | accepted |
| [ADR-0011](ADR-0011-kit-is-v0.md) | The existing kit is v0: migrate what is used, retire what is not, never rewrite from scratch. | accepted; superseded in part (R2-D13) |
| [ADR-0012](ADR-0012-plan-decisions.md) | Plan decisions from the evaluation rounds and the plan audit (R1-D1…D17, R2-D1…D17, R3-D1…D8, R4-D1…D14, A-D1…D5), canonical. | accepted; per-row status |
| [ADR-0013](ADR-0013-packaging-option-note.md) | Option note: package skills with the scripts and hooks they call (A plugin, B scripts in the skill, C as is). | proposed |
| [ADR-0014](ADR-0014-autonomous-bug-runs.md) | Bug runs may be autonomous on request: the request passes the go-ahead under stated conditions; loops stop on lack of progress, not counts, and the reproduction loop also has a ceiling since 2026-11-09. | accepted; superseded in part; its mode superseded by ADR-0015 |
| [ADR-0015](ADR-0015-hyper-mode.md) | `--hyper` runs one delivery end to end: every non-outward gate item passes on the recommended option, real choices logged as assumed, owner-only decisions still stop; push and PR only outward; blockers, budget and slice end still stop. | accepted |
