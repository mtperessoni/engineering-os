# ADR-0005 — Harness files are generated adapters

> Load this when someone wants to edit a harness file by hand or keep per-harness content.

**Status:** accepted with the plan (2026-11-06); only the Claude Code adapter is in use, other harnesses are archived (`changes/001-phase-0/c0-audit-8.md`) · **Date:** 2026-11-06 · **Principles:** P1, P2, P9

**Context.** The inventory found the same rules restated in up to six places (global CLAUDE.md, project CLAUDE.md and AGENTS.md, kit templates, constitutions) and copied kit skills that drifted between projects (Vault os-plan/research/current-kit-inventory.md). Spec Kit generates per-harness command files from one template with a manifest.

**Decision.** `eos sync` generates every harness entrypoint, skill install, agent file and path-scoped rule from canonical sources, writes a hash header and a manifest of written files, and `eos doctor` detects hand edits and staleness. AGENTS.md is the portable always-on file; Claude Code receives a stub `CLAUDE.md` importing it. Copies by default; links where verified ([../architecture/adapters.md](../architecture/adapters.md)).

**Alternatives.** Hand-maintained per-harness files (the current drift); symlinks everywhere (undocumented on Windows for most harnesses).

**Superseded in part (2026-11-06):** the global Claude bootstrap is an `@`-import file, listed in the manifest without a hash header, not a generated file with one ([ADR-0012](ADR-0012-plan-decisions.md) R2-D2). AGENTS.md with a `@AGENTS.md` stub applies to solo project repos created by `eos init`.

**Consequences.** Editing a harness file directly is a defect; a new harness costs one adapter, not a migration.
