# Evaluation and quality standard

> Load this when you create, review, approve or deprecate a component (skill, playbook, agent, rule, adapter, loading behaviour) or must decide a maturity level. Change classes and review cadence: [../architecture/governance.md](../architecture/governance.md); the loading model: [../architecture/context-loading.md](../architecture/context-loading.md). Evidence base (archived): [../archive/research/evaluation-practices.md](../archive/research/evaluation-practices.md).

All numbers are **starting values**, changed only through a C0 change to this standard: trial caps after the calibration of slice 0.8b ([formats-and-runner §5](evaluation/formats-and-runner.md#5-cost-control)), bounds and the noise floor at the reviews of [field-metrics §4](evaluation/field-metrics-and-reviews.md#4-regression-detection-and-the-review-agenda) once `eos metrics` generates the monthly report (slice 6.5, [R2-D14](../decisions/ADR-0012-plan-decisions.md)).

## v0 — target checks

There is no `eos lint` or `eos eval` command; their checks are split across tools (rows of the one check table, [eval-types §1](evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)). `tools/eval/runner.mjs` runs cases on two arms with trials and reports pass@k and pass^k per case, a whole suite with `--suite regression` included (item 5's pass^k; plans 040 and 069); `tools/doc-audit/check.mjs` runs part of the lint rows ([rules/index.md](../../rules/index.md), Checks that run today); the commit hooks run item 6 (LC-06, LC-07). The other items are checked at review:
1. `eos-maturity` is one of the six levels below and `eos-origin` is set (LC-01).
2. One result record per trial, appended to the Vault's eval log (`projects/<id>/metrics/evals/`, or `metrics/evals/core/`) in the schema of [formats-and-runner §2](evaluation/formats-and-runner.md#2-result-records-append-only-jsonl); an infrastructure failure is `error` (`pass: null`), never `false`.
3. Core `evals/` holds suite definitions and aggregate summaries only, with no project or case IDs.
4. The runner applies the per-kind trial caps and budgets of [formats-and-runner §5](evaluation/formats-and-runner.md#5-cost-control) and refuses to start over budget.
5. Gate cases always run 3 trials and pass only on pass^3, also inside a round whose other cases run 2 ([R2-D10](../decisions/ADR-0012-plan-decisions.md)).
6. No secrets or confidential terms in a case (LC-06, LC-07).

*Candidate* until a slice builds the check: the recorded level supported by result records, and one `evals/CHANGELOG.md` line per changed case or assertion (LC-16); no personal data or machine paths in a case (LC-18).

Judged: the component answers a recorded failure ([skill-authoring gate](skill-authoring/README.md#the-gate-no-skill-without-a-measured-gap)); no promotion or demotion on a difference inside the noise floor (about 3 points, or one stddev); [R-TEST-03](../../rules/delivery.md) applies to eval assertions; the owner reads 3 transcripts before `validated`.

**MVP expectations** are the draft and experimental rows of the maturity table below ([R2-D1](../decisions/ADR-0012-plan-decisions.md)). Wall time is a regression guard for playbooks (§5).

Items marked *candidate* are not enforced; any item is promoted into v0 only on evidence (an origin failure or an eval).

## Maturity levels

Every skill, playbook, agent profile and adapter carries `metadata.eos-maturity` (draft, experimental, validated, production, deprecated, retired); `eos lint` rejects a recorded level higher than its evidence supports (LC-16, *candidate*). "Case" is one eval case file ([formats-and-runner](evaluation/formats-and-runner.md)); "trial" is one run of one case. Rules and standards carry no maturity metadata: they are C0, and their adherence cases are the evidence for each change. *Gate components* (hooks and guards, safety and security rules, the loading suite, gate playbooks, safety reviewer agents) additionally need pass^3, because a gate that works 75% of the time fails about 58% of the time over three uses.

| Level | Entry criteria (all must hold) | Approves (class) | Exit / demotion |
|---|---|---|---|
| **draft** | Layer 1 green; `origin` recorded (incident, run id, or review finding; a migrated asset records its usage, [R2-D13](../decisions/ADR-0012-plan-decisions.md); no origin means rejected); owner and target profile named; a stated *success criterion* (one measurable sentence); no eval required yet | Agent writes directly (C2) | Promote when the experimental criteria hold. Delete if untouched 30 days (weekly triage). Draft is installed user-invocable only: the adapter disables model invocation, so it is never listed or routed, and the owner invokes it by name for field runs ([R2-D9](../decisions/ADR-0012-plan-decisions.md)), each archived with its run state, which is how a v0 collects its cases |
| **experimental** | Layer 1 green; **baseline measured** (no component, or previous version) with 3 trials per case; **>= 3 execution cases** with deterministic assertions, **>= 1 near-miss negative**; model-invoked skills: **trigger set >= 12 queries** (6 positive, 6 near-miss negative); playbooks: a **replay round** (3 historical tasks at their pre-change commit, each run to the playbook's first human gate or its output on a gate-less route, graded against the historical outcome, × 2 arms × 2 trials, the owner's recorded past sessions as the baseline arm where they exist, [formats-and-runner §3](evaluation/formats-and-runner.md#3-the-minimal-eos-eval-runner)) plus **>= 3 archived field runs** stand in for the baseline and the case count; no synthetic scenario harness is required ([R2-D1](../decisions/ADR-0012-plan-decisions.md)); pass rate **>= baseline** on the same cases and tokens **<= baseline + 25%**; result records exist for the current version | Agent writes; owner curates in the weekly triage (C2). Installed only in the owner's profile | Back to draft if it does not beat or match baseline after 2 revisions. Flagged by the "unused" bound of [field-metrics §2](evaluation/field-metrics-and-reviews.md#2-field-metrics-and-their-bounds) |
| **validated** *(trigger-gated)* | All experimental criteria plus ≥ 10 cases, a 20-query trigger set with held-out precision ≥ 0.90 and recall ≥ 0.80, pass rate ≥ 80%, delta ≥ +10 points (or ≥ 20% fewer tokens) beyond noise, 3 transcripts read by the owner, pass^3 on gate cases | Owner, C1 | Demote on a lost delta, a model upgrade dropping pass rate ≥ 10 points, or one Critical field failure |
| **production** *(trigger-gated, candidate)* | Validated plus ≥ 20 cases, regression pass ≥ 95% (gates 100%), ≥ 5 field runs over ≥ 14 days inside the bounds | Owner, C1; C0 for rules and standards | Demote on regression < 90% twice or a field breach twice |
| **deprecated** *(trigger-gated, candidate)* | Replacement named, reason recorded, removed from routing; loadable by name with a warning ([field-metrics §6](evaluation/field-metrics-and-reviews.md#6-deprecation-policy)) | Owner | Retire after 30 days unused |
| **retired** *(trigger-gated, candidate)* | Removed from every adapter; no inbound reference; tag `retired/<name>@<version>` | Owner | Terminal; reviving starts at draft |

Order is strict: no skipping a level upward. Demotion is applied by tooling or the weekly triage and recorded; it never needs a proposal, because it only removes trust. The full `validated` and later criteria are built when a trigger fires (roadmap), not before.

## 5. Wall-time guard

For playbooks only, wall time is a **regression guard**: a version more than 25% slower than its baseline arm blocks Approve unless it shows a quality gain beyond noise, because a slow playbook is the failure the owner already rejected. Time is recorded in every result record; tokens stay the cost proxy.

## Parts: load when

| Part | Load when |
|---|---|
| [evaluation/eval-driven-development.md](evaluation/eval-driven-development.md) | Changing a component and showing it improved without a regression; auditing the runs of a period; writing or calibrating a grader, code or AI |
| [evaluation/eval-types.md](evaluation/eval-types.md) | Choosing which evals a component needs; reading or changing a lint check (LC rows) |
| [evaluation/formats-and-runner.md](evaluation/formats-and-runner.md) | Creating a component's `evals/` folder; writing `eos eval`; running a replay or reading field runs; setting a cost budget |
| [evaluation/field-metrics-and-reviews.md](evaluation/field-metrics-and-reviews.md) | Setting up metric collection; the monthly report; proposing a deprecation |
