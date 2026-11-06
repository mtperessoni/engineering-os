# C0/C1 change note: plan audit notes 1–3 (archive the history and the public research, cut the skill standard)

**Date:** 2026-11-06 · **Class:** C0 (the skill standard, eval-types rows, and the links in architecture, standards and ADRs) plus C1 (roadmap, router, README) · **Approved by:** the owner on 2026-11-06 ("siga em frente", in answer to "apply the first three audit notes?") · **Source:** [audit.md](audit.md), notes 1, 2 and 3.

Nothing was deleted without a copy. Every file removed from the reading path is kept, either in Core `docs/archive/` or in Vault `os-plan/` (local-only, git-ignored).

## Today vs proposed (applied)
| # | Today | Proposed | Where it went |
|---|---|---|---|
| 1 | `docs/evals/` holds 4 rounds (29 files, 3,522 lines) in the reading path; 0.1b would redact rounds 1–3 in place | Archived unchanged, outside Core | Vault `os-plan/evals/`. ADR-0012's context line names that location; 0.1b's redaction step is removed |
| 1 | `site/index.html` (516 lines) and `brief/coverage.md` are maintained copies of figures and mappings | Archived; slice 1.4 drops their generation (90 → 70 min) | Core `docs/archive/site/`, `docs/archive/brief/` |
| 2 | Five research files summarise public tools and generic practice (981 lines) | Archived; 19 links now say "archived" and point there | Core `docs/archive/research/`; `research/INDEX.md` keeps only our evidence |
| 3 | `standards/skill-authoring/` has 8 files (1,012 lines) that teach how to write a good skill | `README.md` (≈ 45 lines: v0 block, the measured-gap gate, where a skill lives, versioning) and a frontmatter-only template | The cut parts (progressive-disclosure, testing, anti-patterns, example-walkthrough, writing-instructions, definition-of-done) and the old README and template are backed up in Vault `os-plan/cut-2026-11-06/` |
| 3 | LC-01/LC-02/LC-11 cite NM-, DS- and IW- IDs defined in writing-instructions | The checks are written out in the rows; LC-12/LC-13/LC-14 drop the SK-DOD and IW IDs | `standards/evaluation/eval-types.md` §1 |

## Effects
- **Totals:** Phase 1 is 19.7 h (was 20 h). Committed plan: 102.0–108.7 h of slices, ≈ 138–152 h with overhead (≈ 69–101 weeks of payback). The MVP and Phase 0 do not change.
- **Phase 0:** no slice loses an input. 0.1b loses its redaction step; its 120 min stay until it is re-estimated with the remaining links.
- **ADRs:** five ADRs (0001, 0004, 0006, 0008, 0010) and ADR-0012 only had their evidence links repointed to the archive. Their decisions are unchanged, so they stay append-only in substance.
- **Links:** every relative link in `docs/` (archive excluded) and `README.md` resolves. The one that does not, `file.md` in knowledge-entry, is an illustrative example that was already there.

## Rollback
- Move the files back from `docs/archive/` and Vault `os-plan/evals/` and `os-plan/cut-2026-11-06/`.
- Restore the skill README and template from their `.before` copies.
- Revert the link edits.
