# ADR-0007 — Learnings are project-local; promotion is explicit, sanitised and traceable

> Load this when you want to make a project lesson global or question the promotion pipeline.

**Status:** accepted with the plan (2026-11-06) · **Date:** 2026-11-06 · **Principles:** P5, P6

**Context.** Most lessons in the existing memory files are bound to one codebase; several clients are confidential and some handle regulated personal data.

**Decision.** Learnings default to the Vault project overlay. Promotion to Core follows the pipeline in [../architecture/knowledge-lifecycle.md §4](../architecture/knowledge-lifecycle.md#4-promotion-project--global): rewritten generic claim, `not_applies_when`, automated confidentiality scan, owner approval, opaque provenance (`vault-ref:<hash>`). Promotion to a Rule needs ≥3 observations or a costly incident plus a C0 change.

**Alternatives.** Automatic generalisation by the agent (leaks and universalises local workarounds); no promotion (lessons relearned per project).

**Consequences.** Global knowledge grows slowly and stays clean; the weekly triage is the bottleneck by design.
