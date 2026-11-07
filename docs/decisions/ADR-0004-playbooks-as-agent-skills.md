# ADR-0004 — Skills and playbooks use the Agent Skills format, spec-only frontmatter

> Load this when you question the skill or playbook file format or add frontmatter keys.

**Status:** accepted with the plan (2026-11-06); superseded in part (note below) · **Date:** 2026-11-06 · **Principles:** P1, P9

**Context.** The Agent Skills spec (agentskills.io, now an LF Projects series) is read natively by Claude Code, Codex, Cursor, Gemini CLI, Copilot and OpenCode. Some endpoints hard-error on unknown top-level keys. The spec has no dependency or registry model ([archived research](../archive/research/agent-skills-and-harnesses.md)).

**Decision.** Every skill and playbook is a spec-compliant folder. Custom data (`eos-kind`, `eos-version`, `eos-maturity`, `eos-origin`, `eos-owner`, `eos-requires`, `eos-profiles`, `eos-review-by`, and `eos-deprecated` only at deprecation) lives under `metadata` as strings. Dependencies, versions and profiles are resolved by the `eos` tooling from that metadata.

**Alternatives.** A custom playbook format with its own loader (no native discovery, more tokens); per-harness formats (violates SSOT).

**Consequences.** Native lazy loading everywhere the spec is supported; the generator must validate the schema and strip to spec fields for strict endpoints.

**Superseded in part (2026-11-06).** R4-D3 ([ADR-0012](ADR-0012-plan-decisions.md)) adds `eos-bindings` to the key list: the project parameters a component reads. The one current key list is LC-01 in [../standards/evaluation/eval-types.md](../standards/evaluation/eval-types.md#1-static-checks-layer-1-eos-lint).
