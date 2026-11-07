# ADR-0006 — Tiered loading with enforced budgets and step-scoped dependencies

> Load this when you question a loading budget, the routing table or step-scoped dependency loading.

**Status:** accepted with the plan (2026-11-06) · **Date:** 2026-11-06 · **Principles:** P3, P9

**Context.** Estimated always-loaded context before the user types: ~13–21k tokens across the owner's three main projects. Skill and agent listings make up 51–56% of it. One workspace layout pushes the first turn to ~67k (Vault os-plan/research/current-kit-inventory.md, Vault os-plan/research/historical-pattern-analysis.md). Superpowers' "use a skill if there is a 1% chance" rule caused over-triggering and needed later exemptions ([archived research](../archive/research/playbooks-and-workflows.md)).

**Decision.**
- Loading uses tiers L0–L4. Only the spec limits and the per-session budgets fail the lint.
- OS-controlled always-loaded context is ≤ 6,000 tokens (L0 1,200 + OS listing 2,500 + memory index 800 + `context.md` 1,500). Team and harness assets are measured and reported separately.
- Profiles limit the OS listing.
- A task-kind routing table in the bootstrap selects at most one playbook.
- Playbook steps load their dependencies through `Load:` lines.
- Search stays inside the active scope directories.
- Heavy reading is isolated in subagents ([../architecture/context-loading.md](../architecture/context-loading.md)).

**Alternatives.**
- Load everything relevant up front: the current state.
- Aggressive skill-check enforcement: over-triggering.
- A custom retrieval CLI: the owner measured one, and it saved nothing over native search.

**Consequences.** Budgets need tooling and an attribution-based LL suite. Descriptions must be trigger-precise.
