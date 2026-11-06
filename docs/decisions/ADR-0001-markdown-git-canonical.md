# ADR-0001 — Markdown + git are canonical; no database in the MVP

> Load this when someone proposes a database, a vector store, a graph or a SaaS as a source of truth.

**Status:** proposed (plan phase) · **Date:** 2026-11-06 · **Principles:** P1, P8

**Context.** The OS must outlive models and harnesses, be auditable and versioned, and stay cheap to run for one person. Research found that an index file plus ripgrep serves corpora of a few hundred pages well, and that RAG/graph systems carry indexing and maintenance costs ([archived research](../archive/research/knowledge-systems-and-memory.md)).

**Decision.** All canonical content is Markdown with YAML frontmatter in git. Indexes, catalogs and any future search index are derived artifacts. Databases, vector stores and graphs are added only when an upgrade trigger (T1–T5) fires.

**Alternatives.** Notion or Obsidian Sync as the source (vendor lock, weak diffs); Mem0/Graphiti from day one (operational cost without a measured need); a SQLite index as source (opaque history).

**Consequences.** Full git history and diffs for free; every harness can read the files; search quality is bounded until T1 fires; tooling (`eos index`, `eos lint`) is required to keep derived artifacts fresh.
