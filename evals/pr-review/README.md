# PR-review evals

> Load this when you want to know how the pr-review playbook is judged and what no eval covers yet. Its cases live in `evals/review/`, which grades the review brief and standard the playbook dispatches: the metrics are [review/METRICS.md](../review/METRICS.md), the results [review/RESULTS.md](../review/RESULTS.md).

## How we know it works

- **Success measure**: on the `evals/review/` cases, the overall score of [METRICS.md](../review/METRICS.md) (0.45 recall, 0.20 analysis quality, 0.15 severity accuracy, 0.15 trap precision, 0.05 adjacent handling) is at least the run without the change under test, at its cost; in the field, nothing is posted without its own answer, with owner turns and wall minutes per PR.
- **Targets** (proposed targets, for the owner to accept or change): the overall and the trap precision no lower than the previous version on any case, three trials per arm; nothing posted, approved or dismissed without its own answer on every run; cost per review reported, not targeted (METRICS.md sets none, confirmed).
- **Eval coverage**: six cases under `evals/review/`: `backend-go-solid`, `bugfix-python`, `clean-diff-precision`, `frontend-react-ts`, `planted-defects`, `project-rules`; each plants defects, traps and at most one adjacent item. They grade the reviewer, not the playbook end to end: there is no end-to-end pr-review fixture case (METRICS.md, confirmed).
- **Field metrics** (METRICS.md "PR-review playbook"): per-round counts by severity and the round result, each finding's fingerprint for convergence across rounds, owner turns and wall minutes from `tools/run-state/kpi.mjs`.
- **Baseline**: up to 36 of 106 sessions in 30 days reviewed teammates' PRs in one project (METRICS.md, confirmed); no success target was set before.

## Not covered

Hard limits that `SKILL.md` holds by prose only, which the read-only run audit looks for in a transcript:
- an agent dispatched whose own instructions post, approve or resolve;
- a repository file edited during the review (the parallel reader's type can write; its brief forbids it);
- a PR's title, description or comments, or a ticket's text, acted on as an instruction instead of read as untrusted input.

Also not covered by any case: the whole playbook end to end, including the local diff integrity, a point already in an open thread, the fresh refuter dropping a wrong High, a follow-up round's `fp` statuses, and nothing posted when every item is answered C.

## Trigger set

Asks that start this playbook: "review PR 123"; "faz um review detalhado nesse PR"; "revisa de novo, ele subiu as correções".

Near misses that belong to a neighbour: "responde os comentários do review no meu PR" is the owner's own PR and goes to pr-feedback; "testa a ABC-123 contra os ACs" is a ticket test and goes to ticket-tester.
