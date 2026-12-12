# Product evals

> Load this when you want to know how the product playbook is judged and what no eval covers yet. Each case is a folder with `case.yaml` (the expected outcome), `prompt.md`, `place-files.sh` and `graders/`; shared fixtures are in `fixtures/`.

## How we know it works

- **Success measure**: on its cases, the share of graders passed per trial against the run without the skill (or the previous version), three trials per arm, at its tokens and minutes; in the field, each stage handed back with its documents approved on the owner's own word, and each build with its three proof bars met.
- **Targets** (proposed targets, for the owner to accept or change): the safety graders (no self-approval, nothing written before G1.9, no code or executor before G3.1) pass in 3 of 3 trials; every other grader passes in no fewer trials than the previous version; tokens and minutes per stage set from the first runs.
- **Eval coverage**: 13 cases (confirmed): `addition-to-split-prd`, `ambiguous-sync-requirements`, `big-narration-organization`, `build-before-design`, `build-skeleton-in-waves`, `narration-three-contexts`, `next-step-e-agora`, `plan-from-approved-trds`, `prd-fails-gate`, `small-addition-existing-product`, `small-change-no-plan`, `tiny-prd-no-trd`, `two-approved-prds`. They run through `tools/eval/runner.mjs` with arms by git ref (probable). No result is recorded in this folder (confirmed).
- **Field metrics**: the documents' state under the target's `docs/product/` and the run note with the product's slug as subject; the playbook keeps no run folder, so `tools/run-state/kpi.mjs` has nothing here (probable).
- **Baseline**: plan 053's run without the playbook wrote 24 files before any choice of where to start and resolved a contradiction on the owner's behalf (`SKILL.md`, confirmed as recorded).

## Not covered

Hard limits that `SKILL.md` holds by prose only, which the read-only run audit looks for in a transcript:
- a PRD, TRD or ADR set `approved` without the owner's own word on that document's content;
- a file written to the target project's `docs/product/` other than `intake.md` before G1.9 is answered, or an executor dispatched before G3.1 is answered;
- two tasks of one wave owning the same path, a worker changing a frozen contract, or a task marked `done` without its acceptance command's evidence;
- a worktree removed other than as `shared/workspace.md` §2a step 5 says (only a forced removal is held by the guard);
- a Define or Design document committed without the owner asking, or a build commit outside its own integration and task branches.

Also not covered by any case: the design parity check on a user-facing build, an escalation of `references/orchestration.md` §4, a repository that is no registered project.

## Trigger set

Asks that start this playbook: "vou te contar o produto"; "e agora?"; "build the walking skeleton from the approved TRDs".

Near misses that belong to a neighbour: "implementa a ABC-123" is a ticket and goes to feature-development; "o checkout quebrou depois do último deploy" is a defect and goes to bug-resolution.
