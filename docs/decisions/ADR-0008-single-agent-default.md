# ADR-0008 — One agent by default; subagents only for independence, isolation, parallelism or permissions

> Load this when someone proposes a new agent role, an orchestrator, or parallel agents.

**Status:** accepted with the plan (2026-11-06) · **Date:** 2026-11-06 · **Principles:** P3, P8

**Context.** Multi-agent research systems use roughly 15× the tokens of a chat. Cognition and Anthropic both report coding as a poor fit for splitting shared-context work ([archived research](../archive/research/context-engineering-and-orchestration.md)). The owner already uses subagents for review and heavy reading, with a ≤15-line return contract. Heavy orchestrated pipelines were built, measured as slow and abandoned (Vault os-plan/research/historical-pattern-analysis.md §8).

**Decision.**
- A playbook running in the main session is the orchestrator.
- The MVP starts with two roles, `reviewer` and `researcher`. The built-in read-only explorer stands in for `researcher` until it is needed. `verifier` and `security-reviewer` are added when a playbook step needs them.
- Called playbooks run in the main session. Subagents are depth 1.
- The owner's handoff rules (R-AGT-01…03) are the contract.
- Executable multi-agent workflows are allowed only inside validated playbooks, after a measured trigger ([../architecture/agents-and-orchestration.md](../architecture/agents-and-orchestration.md)).

**Alternatives.**
- An orchestrator framework from day one.
- One agent per playbook phase.

**Consequences.** Lower cost and fewer coordination failures. Some parallel speed-ups wait until they are measured.
