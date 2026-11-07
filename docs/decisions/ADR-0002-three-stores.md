# ADR-0002 — Three stores split by owner and sharing boundary

> Load this when you question where content lives or propose merging or splitting stores.

**Status:** accepted with the plan (2026-11-06) · **Date:** 2026-11-06 · **Principles:** P2, P5

**Context.** The brief proposed Engineering OS / Second Brain / Projects. The owner works across several clients (some handling regulated personal data) and already keeps personal per-project memory outside the team repos; project repos have team-owned instructions.

**Decision.** Core (`engineering-os`, shareable, no client data), Vault (`eos-vault`, private: second brain, per-project overlays, run state, metrics) and Project repos (team-owned). Ownership and sharing boundary decide the store; topic decides the folder within it ([../architecture/stores-and-layout.md](../architecture/stores-and-layout.md)).

**Alternatives.** One repo with a private folder (one wrong commit leaks client data); one vault per client (overhead now; becomes the plan when a contract requires it); storing personal project knowledge in team repos (forks the team's truth or exposes personal notes).

**Consequences.** Two repos to back up; provenance across stores uses opaque references; the promotion scan becomes the only path from Vault to Core.
