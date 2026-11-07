# ADR-0011 — The existing kit is version 0: keep what is used, retire what is not

> Load this when you decide whether to migrate, rewrite or retire an existing skill, agent or kit asset.

**Status:** accepted with the plan (2026-11-06); superseded in part by ADR-0012 R2-D13 (note below) · **Date:** 2026-11-06 · **Principles:** P2, P8, P10

**Context.** The owner already runs a substantial kit: the global CLAUDE.md, the ai-starter-kit (constitution, docs system, PRD/TRD/ADR skills, gates script, doctor), personal skills and agents, eval tooling and ~313 memory files (Vault os-plan/research/current-kit-inventory.md). Usage is very uneven (Vault os-plan/research/historical-pattern-analysis.md §8). Thin mechanical or domain-critical assets are used daily: `create-pr` in 22 of 210 sessions, `new-ticket-worktree` in 18, the PR reviewer agent in 24, the domain-safety reviewer in 15. The `my-*` and `speckit-*` families and the pipeline agents were used in about 0–1 sessions. Heavy pipelines were measured as slow and frozen.

**Decision.**
- Assets with real usage are migrated under the new standards and start at `experimental`, with their usage as evidence.
- Unused assets are retired reversibly: tagged and removed from every listing. They are not migrated.
- The ai-kit installer becomes `eos init`.
- Nothing is rewritten from scratch unless its evals show the migrated version is worse.

**Alternatives.**
- Greenfield: loses proven behaviour.
- Migrate everything: carries dead weight into the listing budget.
- Leave as is: keeps the drift and the ~19k-token baseline.

**Superseded in part (2026-11-06):** migrated assets start at `draft`, not `experimental` ([ADR-0012](ADR-0012-plan-decisions.md) R2-D13).

**Consequences.** The listing shrinks early (slice 0.7). Consolidation (Phase 6) is a short decision-and-delete exercise, not a long migration.
