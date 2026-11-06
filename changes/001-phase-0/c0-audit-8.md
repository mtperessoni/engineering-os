# C0 change note: plan audit note 8 (architecture trims)

**Date:** 2026-11-06 · **Class:** C0 (architecture documents) plus C1 (README, router) · **Approved by:** the owner on 2026-11-06 (notes 4–8 of [audit.md](audit.md)) · **Source:** audit note 8.

Test applied: keep what encodes our use cases, processes, decisions and evidence; cut what teaches a model what it already knows. No decision changed. Every cited anchor was kept (checked by grep over the docs tree).

## Today vs proposed (applied)
| File | Today | Proposed (applied) | What left |
|---|---|---|---|
| architecture/taxonomy.md | 132 lines | 63 | "Review of the proposed categories" (ADR-0003 holds it); generic Definition / Use when rows of Skill, Agent, Knowledge, Eval and Playbook. Kept: decision tree, store choice, locations, versioning, the ≤ 15-rule budget, supporting artifacts. Anchors `#decision-tree`, `#rule`, `#playbook`, `#supporting-artifacts-not-canonical-content` kept |
| architecture/principles.md | 70 | 33 | The "Why" and "Shows up as" lines and the objectives table. The ten rule lines and the `#p2-…` and `#p4-…` anchors stay |
| architecture/project-isolation.md | 107 | 84 | The ten-questions table (§4 is now a 4-line summary, so §5 and its cited anchor keep their number); the A3 item-to-file table became one sentence |
| architecture/context-loading.md | 112 | 93 | The seven-stages table (§2 is a short paragraph, so §1, §3, §5 and §7 keep their numbers); the selection-criteria table; the Superpowers comparison |
| architecture/knowledge-lifecycle.md | 94 | 73 | §6 keeps T1 and one line that T2–T5 wait for evidence; §1 table became a paragraph; auto-memory paragraph tightened. §4, §5, §6 and §7 headings unchanged |
| architecture/adapters.md | 46 | 36 | Codex, Cursor and the other harness columns; ADP-01; "Adding a new harness". Kept: strategy, the Claude Code column, ADP-02…08 |
| glossary.md | 55 | 52 | SK-DOD (IW, DS, NM, PD, AP had already left); three rows merged |
| docs/INDEX.md | 57 | 28 | The REQ-D1 "documentation set" table |
| README.md | 55 | 40 | "In sixty seconds" and the tagline. Kept: status, next step, cost table, read-in-order, confidentiality, language |
| architecture/INDEX.md | 18 | 18 | Two row descriptions (adapters, knowledge-lifecycle) |

## Where files went
- Old `adapters.md` (with the other harness columns): copied to Core `docs/archive/architecture/adapters.md`. The archived Phase 8 file and the archived coverage map link `../architecture/adapters.md`, which now resolves to that copy.
- Previous versions of every shrunk file, README, glossary and docs/INDEX: Vault `os-plan/cut-2026-11-06/` (`architecture/*.before`, `README.md.before`, `glossary.md.before`, `INDEX.md.before`).
- No registered term was found in any file moved.

## Effects
- **Slices:** none change. 1.6, 1.7, 0.1c (ADP-08), 2.7 (ADP-07) and 2.10 read the same text. ADP-01 vanishes with the other harnesses (only Phase 8 cited it). T2–T5 vanish; no slice builds them.
- **Lint rows:** none depend on the cut text. LL-01…09 and the LC rows are untouched.
- **Links:** every relative link in the ten files resolves.

## Rollback
Copy the `.before` files back from Vault `os-plan/cut-2026-11-06/` and remove `docs/archive/architecture/adapters.md`.
