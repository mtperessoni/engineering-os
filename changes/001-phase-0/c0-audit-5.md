# C0 change note: plan audit note 5 (shrink the evaluation standard)

**Date:** 2026-11-06 · **Class:** C0 (standards) · **Approved by:** the owner on 2026-11-06 (audit notes 4–8) · **Source:** [audit.md](audit.md), note 5.

## Today vs proposed (applied)
| File | Today | Proposed | Result |
|---|---|---|---|
| `standards/evaluation.md` | 120 lines: v0 block, principles, 3 layers, maturity table, lifecycle gates, metrics menu, roles, REQ coverage | v0 block, draft and experimental rows in full, validated..retired one line each (trigger-gated), the wall-time guard (kept as §5, cited by the roadmap), parts table | 50 lines |
| `evaluation/eval-types.md` | 138 | Matrix and §1 LC table unchanged row by row, plus a short §7 loading-suite pointer. §2–§6 and §8 (trigger sets, grading order, A/B, adherence, adapter checks, noise) dropped as generic | 52 lines |
| `evaluation/field-metrics-and-reviews.md` | 112 | Collected fields (§1), bounds table (§2, unchanged), a short §4 (anchor kept), deprecation rule (§6, anchor kept). §3, §5 and the review agenda dropped | 51 lines |
| `evaluation/formats-and-runner.md` | 135 | Kept; §3 gains the replay, field-run and resume text from the playbook testing standard; two links to cut text removed | 143 lines |
| `standards/INDEX.md` | skill and playbook parts implied | Lists the parts that remain (skill: README only; playbook: 4 parts; evaluation: 3 parts) and says where testing went | 12 lines |

Backups of all five originals: Vault `os-plan/cut-2026-11-06/standards/`.

## Effects
- **Slices:** 1.11, 3.15a/b, 6.5 and the others read the same rows, caps and record schema; no estimate changes.
- **Lint rows:** LC-01..LC-23 are unchanged. The loss is the prose behind LC-16 (maturity), which now lives in the evaluation.md rows.
- **Anchors kept:** `#maturity-levels`, eval-types `#1-static-checks-layer-1-eos-lint`, field-metrics `#2`, `#4`, `#6`, formats-and-runner `#2`–`#6`.
- **Citations of dropped sections** (in files owned by other notes): `evaluation §5` (metrics menu) now means the wall-time guard, which is what the roadmap cites it for; `eval-types §5` (adherence) in two playbook files has no target.

## Rollback
Copy the five files back from the Vault backup; revert the INDEX.
