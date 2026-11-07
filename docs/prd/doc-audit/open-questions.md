# Open questions

> Load this when you plan a change to the doc-audit playbook and want the known gaps, inconsistencies and decisions still open. Each item says where it was found; none is fixed by this PRD.

## Found while writing this PRD (2026-11-07)

| # | Question | Where |
|---|---|---|
| 1 | The checker's duplicate-sentence check flags structure every PRD repeats by design (the same file-map rows, the same artifact rows). Plan 008 removed real copies by linking, but a PRD layout will always share some wording; an allowlist rule per layout, or a check that skips table header-like rows, would need the owner's yes. | `tools/doc-audit/check.mjs`; `docs/standards/playbook-prd.md` |
| 2 | The playbook audits `docs/` by default, which now includes `docs/prd/`. A PRD's rules restate a SKILL's behaviour in product terms by design; J-06 (no paraphrased copy) could flag them. Should PRDs be judged by J-06, or does the PRD standard's "PRD owns what and why" make them canonical? | `references/judgment-checklist.md` J-06; `docs/standards/playbook-prd.md` §5 |
| 3 | The starting estimate (1 and 4 minutes per document) has not been recalibrated from a field run. | `SKILL.md` step 4 |
| 4 | Commits are recommended against by default, while other playbooks commit as part of their work after a go-ahead. The SKILL's reason is that an uncommitted fix is a default the owner should see; whether the asymmetry should be a shared rule is not decided. | `SKILL.md` step 10 |
