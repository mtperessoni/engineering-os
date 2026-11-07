# Open questions

> Load this when you plan a change to the PR-review playbook and want the known gaps, inconsistencies and decisions still open. Each item says where it was found; none is fixed by this PRD.

## Found while writing this PRD (2026-11-07)

| # | Question | Where |
|---|---|---|
| 1 | G3.1 is an evidence gate here, while G3.1 in pr-feedback and doc-audit is a human gate. The same ID with a different type across playbooks is easy to misread on the all-rules page. | `SKILL.md` step 18; `pr-feedback/SKILL.md`; `doc-audit/SKILL.md` |
| 2 | A merged PR takes the post-merge route as a default "instead of asking", while the shared merged-subject rule offers it as a choice. The playbook overrides the shared rule, which RUN-EXIT-01 allows only for tightening. | `SKILL.md` step 4; `_shared/merged-subject.md` §2 |
| 3 | The budget's stop point is written at the scope line, not at an answer, so the minutes spent reading count against it; the other playbooks count from the go-ahead answer. | `SKILL.md` step 6; `_shared/run-contract.md` §6 |
| 4 | The SKILL's opening paragraph says each serious claim is "attacked once by you and once by a fresh reader", while step 16 sends the fresh refuter only every Critical and every probable High; a confirmed High gets no fresh reader. This PRD follows step 16 (REV-REFUTE-02). | `SKILL.md` intro and step 16 |
| 5 | There is no fixture eval case in Core for the most frequent session kind. | [metrics.md](metrics.md) |

## Overlap with `docs/designs/code-review/`

The code-review design README is the intent page for pr-review and pr-feedback; how design pages and PRDs relate is on [INDEX.md](../INDEX.md#playbooks).
