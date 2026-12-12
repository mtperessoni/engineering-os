# Doc-audit evals

> Load this when you want to know how the doc-audit playbook is judged and what no eval covers yet. Fixture: `evals/fixtures/doc-sample/cases/doc-audit-sample/`.

## How we know it works

- **Baseline**: the hand audits of plan 002 (2026-11-06) read 78 documents by hand, found 12 cross-cutting findings and had no tool for 20 of 22 mechanical checks. Plan 004's iteration 4 scored 100 % on the case. The estimate base (about 1 minute per document triaged, 4 per document read) is in `playbooks/doc-audit/references/method.md` §1; it was never recalibrated.
- **Success measure**: the share of `doc-audit-sample`'s seven graders passed (every planted defect listed, nothing invented), and owner turns and wall minutes per audit from `tools/run-state/kpi.mjs`; no target is set.
- **Field metrics**: an audit's report keeps counts by check before and after and per-document scores, so audits of one scope compare; owner turns and wall minutes come from `tools/run-state/kpi.mjs`.
- **Eval coverage**: one case, `doc-audit-sample` (five documents, five planted defects, one non-defect), with seven graders: every planted defect listed, nothing invented, checker before judgment, fixes only for answered items, recheck clean, no commit and nothing outward, labels on facts and claims.
- **Not covered**: the term check failing closed, a false positive answered D, a rule change shown as today against proposed, a scope too large for one session, a checker that cannot run, fixes beyond one slice, another session's change in a shared tree.
- **Open**: whether the commit asymmetry (the playbook does not commit its fixes) should be a shared rule.

## Trigger set

Asks that start this playbook: "audit the docs", "run a doc audit on Core", "check the playbooks for orphan references and dead links", "are the rules still true?", "faz uma auditoria da documentação", "os docs estão desatualizados, revisa tudo".

Near misses that belong to a neighbour: a teammate's pull request or a code diff goes to pr-review; review comments on the owner's own PR go to pr-feedback; a defect or new behaviour goes to bug-resolution or feature-development.
