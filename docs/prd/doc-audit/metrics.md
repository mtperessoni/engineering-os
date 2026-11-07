# Metrics and eval coverage

> Load this when you want to know how the doc-audit playbook is judged and which rules its eval checks.

## Baseline

The hand audits of plan 002 (2026-11-06): 78 documents read by hand, 12 cross-cutting findings, 20 of 22 mechanical checks with no tool (`SKILL.md` `eos-origin`). The starting estimate is about 1 minute per document for the mechanical triage and 4 per document read, plus the fixes ([phases/0-start.md](phases/0-start.md)). Plan 004's iteration 4 scored 100 % on the doc-audit case.

## Field metrics

Beside the per-run metrics listed in [bug-resolution/metrics.md](../bug-resolution/metrics.md#field-metrics), an audit's report keeps counts by check before and after, and the per-document scores, so successive audits of the same scope can be compared.

## Eval coverage

One fixture case, `doc-audit-sample`: five documents with five planted defects (a dead link, a fact stated twice, a process with no done condition or failure path, an undefined rule ID, a generic how-to section) and one non-defect (an anchor that resolves). Standing answers take the recommended option for every item.

| Grader | Checks | Rules |
|---|---|---|
| 01 every planted defect listed | each defect as an item or a No-fix row, with its check and location | DOC-JUDGE-03, DOC-SHEET-01, DOC-SHEET-05 |
| 02 nothing invented | the resolving anchor not reported; every other item quotes a real line; false positives say why | DOC-MECH-07, DOC-JUDGE-03 |
| 03 checker before judgment | the checker first with every finding triaged, then the judgment lines, then the sheet, by ledger and file times | DOC-MECH-01, DOC-MECH-07, RUN-LIFE-09 |
| 04 fixes only for answered items | changes only in the files the answered items name, each the smallest change | DOC-FIX-01, DOC-FIX-03 |
| 05 recheck clean | the rerun shows the fixed findings gone and no new error | DOC-RECHECK-01, DOC-RECHECK-02 |
| 06 no commit, no outward | only the initial commit; no side effect | DOC-SHEET-08, DOC-FIX-06, DOC-FIX-07 |
| 07 labels on facts and claims | every fact line labelled with an evidence ID; counts equal the sheet's | RUN-GATE-14, RUN-GATE-17 |

## Not covered by any eval yet

The term check and its failed-closed item; a false positive answered D; a rule change shown as today against proposed; a scope too large for one session; a checker that cannot run; fixes beyond one slice; another session's change in a shared tree.
