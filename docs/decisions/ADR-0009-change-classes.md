# ADR-0009 — Change classes C0–C3 with layered enforcement

> Load this when you question who may change what, or how silent rule changes are prevented.

**Status:** accepted with the plan (2026-11-06) · **Date:** 2026-11-06 · **Principles:** P7

**Context.** Agents must be able to propose improvements and record learnings, but must not silently change fundamental rules. Prompt-only rules are not enforcement; harnesses differ in hook support.

**Decision.** Four classes:
- C0 constitution: owner approval of a *today vs proposed* change note.
- C1 production components: evals green + owner merge.
- C2 working content: agent-writable, curated.
- C3 ephemeral.

ADRs only for new types, stores, triggers and principle exceptions. Enforcement layers: harness permission denies, PreToolUse hooks, git (no agent commits to `main`), and a weekly `eos audit` ([../architecture/governance.md](../architecture/governance.md)).

**Alternatives.** Trust-based prose rules (silent drift); read-only Core for agents (blocks legitimate proposals).

**Consequences.** Silent changes become visible within a week in every harness; a determined bypass on a single-user machine remains possible and is accepted.
