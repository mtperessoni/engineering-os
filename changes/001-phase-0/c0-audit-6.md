# C1 change note: plan audit note 6 (designs)

**Date:** 2026-11-06 · **Class:** C1 · **Approved by:** the owner on 2026-11-06 (notes 4–8 of [audit.md](audit.md)) · Style as in [c0-audit-1-3.md](c0-audit-1-3.md).

Nothing was deleted without a copy. `V` = Vault `os-plan/` (local, git-ignored).

## Today vs proposed (applied)
| File | Today | Now | Where it went |
|---|---|---|---|
| `security/` (5 files, 444 lines) | Candidate design for Phase 7 | Archived whole (`bindings.md` names clients) | `V/archive/designs/security/` |
| `code-review/evals.md`, `feature-development/evals.md` | 23 and 70 lines, re-derived from field runs anyway (R2-D17) | Cut | `V/cut-2026-11-06/designs/<design>/evals.md` |
| `code-review/trace.md` (76), `feature-development/trace.md` (129) | Brief coverage, rule tables, history | Merged: history evidence (§6, about 10 lines) into the code-review README; owner habits (§5, 11 rows) into the feature README. Then cut | `V/cut-2026-11-06/designs/<design>/trace.md` |
| `code-review/README.md` | 315 lines, a playbook draft | 48 lines: scope, execution model (b), finding format and severity, lenses and EP-lens, host traps, history evidence, CR-GAP-11 with the use-case-scan figures (12 of 106 sessions, 15.3 h) | Old version: `V/cut-2026-11-06/designs/code-review/README.md.before` |
| `feature-development/README.md` | 258 lines, a playbook draft | 51 lines: scope, execution model, shared steps with bug v0, extension points, owner habits, F-GAP-10 with figures (5 of 23 feature sessions; e2e in 12 and 8) | `.../feature-development/README.md.before` |
| `bug-resolution/evals.md` | 74 lines | 47: failure modes, replay and field runs, metrics. The scenario table is a pointer (gate-01 kept) | `.../bug-resolution/evals.md.before` |
| `bug-resolution/trace.md` | 126 lines | 23: only §3 owner habits. The brief step and output tables, REQ-U1 map and rule table are cut | `.../bug-resolution/trace.md.before` |
| `INDEX.md` | 22 lines, 4 designs | 21 lines, 3 designs, file table updated | `.../INDEX.md.before` |

Kept as they are: `bug-resolution/README.md` (three link and description edits only: the trace.md §5 and §2 anchors), all `gaps.md` (one link edit: CR-GAP-3 pointed to the cut evals), all `bindings.md`.

## Effects
- **Slices:** none changes size. 3.13 "regenerate the trace" shrinks to the habits table; Phase 4 and 5 "re-verify against the brief" has no file left to check (the brief coverage is gone with the traces). 4.3a writes its cases from real PRs, as before.
- **Phase 7:** its design is now in the Vault archive. It re-derives the security design when the trigger fires; the code-review README points to the archive.
- **Lint rows:** no candidate row cited the removed files by ID.
- **Gaps:** code-review gaps cite README §1, §5, §7, §8 by number; those numbers moved. They are status-only files, left as they were. F-GAP-3 and CR-GAP-1 now point to different sections of the same intent. Fix if the build slice needs it.
- **Terms:** registered-term check run on every file in `designs/`. Only the four `bindings.md` files matched (security's moved with its folder; the other three stay until 0.1b). No other designs file matched.

## Rollback
Move the folders and files back from the Vault paths above and restore the four `.before` copies.
