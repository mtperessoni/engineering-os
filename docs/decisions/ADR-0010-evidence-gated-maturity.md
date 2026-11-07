# ADR-0010 — Maturity is gated by evals and field use

> Load this when you question how a component earns or loses a maturity level.

**Status:** accepted with the plan (2026-11-06) · **Date:** 2026-11-06 · **Principles:** P6, P10

**Context.** The brief requires that a skill or playbook is never "production" because its text is complete. No public maturity model for agent components was found; eval practice favours deterministic graders, baselines with vs without the component, near-miss trigger cases and repeated runs ([archived research](../archive/research/evaluation-practices.md)).

**Decision.** One maturity scale for all components — draft → experimental → validated → production → deprecated → retired — with measurable entry criteria defined once in [../standards/evaluation.md](../standards/evaluation.md#maturity-levels); authoring standards add only type-specific criteria.

**Alternatives.** The brief's five-level scale without a retired state (no end of life); per-type scales (duplicated definitions).

**Consequences.** Every component needs an `evals/` folder before leaving `draft`; field metrics must be collected for `production`.
