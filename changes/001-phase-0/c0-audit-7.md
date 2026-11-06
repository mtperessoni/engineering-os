# C1 change note: plan audit note 7 (archive Phases 7 and 8, shrink Phase 9)

**Date:** 2026-11-06 · **Class:** C1 (roadmap) · **Approved by:** the owner on 2026-11-06 (notes 4–8 of [audit.md](audit.md)) · **Style:** as [c0-audit-1-3.md](c0-audit-1-3.md).

## Today vs proposed (applied)
| Today | Proposed | Where it went |
|---|---|---|
| `phase-7-security.md` (17 lines, 7 slices, 12 h) and `phase-8-multi-harness.md` (17 lines, 7 slices, 11 h): plans for needs nobody has | Archived unchanged | Core `docs/archive/roadmap/` |
| `phase-9-operate.md` (46 lines): cadence plus 10 trigger-gated slices (9.0a–9.3b) | 16 lines: the committed cadence and one-line triggers; the milestones point to the archive copy | Old file in `docs/archive/roadmap/phase-9-operate.md` |
| `INDEX.md`: separate rows for phases 7, 8, 9; Totals paragraph retelling how figures moved over rounds | One "7, 8 on trigger (archived)" row, a 9 row for the cadence, current figures and one sentence on today's change | The retelling and the old trigger-gated and maximum rows are kept in Vault `os-plan/cut-2026-11-06/roadmap/INDEX-totals-paragraph.md`. The planning folder is untracked, so git holds no copy (review round 1, High) |

## Totals arithmetic
Committed and MVP rows are unchanged (committed 66–70 slices, 102.0–108.7 h, ≈ 138–152 h, 72–76 sessions, ≈ 74M; ≤ 98M).
- **Trigger-gated:** was 6.3a/b (3.5 h) + Phase 7 (12 h, 7 slices, ≤ 20.5M) + Phase 8 (11 h, 7, ≤ 26.4M) + Phase 9 (16.75 h, 10, ≤ 136.1M) = 26 slices, 43.25 h (shown 43.3), ≤ 183M (≤ 318M with ≤ 135M live baseline). Now only 6.3a/b: 2 slices, 3.5 h, ≈ 4.7–4.9 h with overhead (× 1.35–1.40), 2 sessions, no run tokens.
- **Maximum = committed + trigger-gated:** slices 70 + 2 = 72 (was 96); hours 108.7 + 3.5 = 112.2 (was 151.9); with overhead 112.2 × 1.35–1.40 = ≈ 151–157 h (was ≈ 205–213); sessions 76 + 2 = 78 (was 102); run tokens ≤ 98M (was ≤ 416M = 98 + 318).
- Reduction: 39.7 h of slices and 318M run tokens leave the maximum.

## Effects
- **Slices and lint rows:** no committed slice changes. Triggers for security, a second harness and `validated` live in `phase-9-operate.md`; re-plan from the archive when one fires.
- **Roadmap INDEX:** critical-path lines, S3, S8, OD-9 and the CLI table now say "on trigger (archived)"; OD-9's harness cost points to the archived Phase 9 (9.0a–d, 345 min, ≈ 0.5M).
- **Links to fix outside this note's files:** `phase-3-bug-resolution.md` line 9 (link to phase 9 for the moved 9.0a–9.1b) and the security design's gaps S-GAP-6 (plain path `roadmap/phase-7-security.md`); listed for their owners in the result.

## Rollback
Move the three files back from `docs/archive/roadmap/`; the Phase 9 copy overwrites the short file. Restore the INDEX rows and the Totals paragraph from the Vault copy named above, and revert the lines named above.
