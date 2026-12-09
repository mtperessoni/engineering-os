# run-audit

> Load this when you want to know, in one page, what the run-audit playbook does, why, how its phases run and where it stops for the owner. The method it runs is [eval-driven-development.md](../../standards/evaluation/eval-driven-development.md); the plan that built it is [plan 040](../../../changes/040-eval-driven-development/plan.md). The version it describes is on [INDEX.md](../INDEX.md).

## Problem

By 2026-11-10 sixteen field runs of four playbooks sat in the Vault, and nobody had read them as a set. The monthly read of [field-metrics §1](../../standards/evaluation/field-metrics-and-reviews.md#1-what-is-collected-from-where) never ran. Plan 004's eval rounds ran the new version only, so no round showed what a change moved. A first dry run of the code pass over those sixteen runs found three runs whose records fail `validate` and two final messages with unlabelled facts. No check had surfaced either.

## What it does

The playbook audits the runs of one project over a period:
- a script settles the contract facts and the cost of every run;
- independent AI judges grade what code cannot (outcome, asking or guessing, claims against evidence, smallest change, sheet quality, step intent, effort, owner friction);
- the failures are grouped into a taxonomy counted against the previous audit;
- the owner gets one findings sheet, with a scorecard per playbook.

Each finding the owner picks becomes a red case draft and a change proposal: the start of the eval-driven loop.

## Goals

- Every contract fact comes from code, and no AI verdict overturns it.
- Every judge verdict cites its evidence, or is `unknown`.
- Failure categories keep their names across audits, so the counts show a trend.
- The audit adds no record to the runs it reads, and writes nothing outside its own run folder.
- The owner's blind labels accumulate, so each judge can become blocking once calibrated.

## Non-goals

- Changing a playbook, rule or eval: a finding picked is a delivery of its own.
- Documentation (doc-audit), one defect (bug-resolution), a pull request (pr-review, pr-feedback), the cost of one ticket (my-eval).
- Sessions with no run folder (on evidence later, plan 040 Q3), another project's runs unless the owner named it, a schedule.

## Flow

| Phase | What it produces | Gate |
|---|---|---|
| S0 Period and project | the project, the run, the period, the scope line | none |
| P1 Collect | contract verdicts, KPIs, cost, first failures, per playbook medians | G1.1 (check) |
| P2 Judge | one verdict per run and criterion, and the `first` and `good` notes | G2.1 (evidence) |
| P3 Findings sheet | the scorecard, the taxonomy, the findings; the owner's first read, the owner checks and the blind calibration sample only when the owner asks for them | G3.1 (human) |
| Finish | case drafts, labels, the calibration output, the lessons triage offer, the report | G-DOD (evidence) / G-LEARN (evidence) |

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| AUD-S0-01 | The runs read are the active project's, or those of the project the owner named by its repository name. | Run records hold a client's tickets and work ([R-PROJ-01]). | `references/phases/s0-start.md` step 1 |
| AUD-S0-02 | Each audit is the next run of the subject `run-audit`, and its previous run holds the taxonomy it compares against. | A trend needs the same names over time, without a store of its own. | `references/phases/s0-start.md` step 2 |
| AUD-P1-01 | The contract verdicts, cost and first failures come from the code pass alone, read from the records runs already leave. | Code is cheap and cannot hallucinate; a new log would be noise. | `references/phases/p1-collect.md` step 4; `tools/eval/collect.mjs` |
| AUD-P1-02 | A contract fact that needs interpretation (an edit before the go-ahead, a test order) is handed to the judges as `unknown`, with the facts found. | A first dry run showed the reproduction specs of bug-resolution read as edits before the yes. | `tools/eval/collect.mjs` `contractVerdicts` |
| AUD-P2-01 | Judges are independent read-only agents on the deep tier, one per run, that read the trajectory with tools and return one verdict per criterion, each with its evidence or `unknown`. | Agent-as-a-Judge agrees with humans more than a judge reading only the output; a verdict without evidence cannot be checked. | `references/phases/p2-judge.md` step 6; `references/judge-rubric.md` |
| AUD-P2-02 | The main thread never judges a run itself and never changes a verdict line: it writes each judge's lines as they are, and step 7 reads the summary of them. | Independence, and the main context stays small (EFF-24). | `references/phases/p2-judge.md` step 6 |
| AUD-P3-01 | Judges' verdicts are `probable` on the sheet until their criterion is calibrated. | An uncalibrated judge must not read as fact (standard §7). | `references/phases/p3-sheet.md` step 8 |
| AUD-P3-02 | The calibration sample shows no verdict: 20 pairs of one or two criteria, from the (run, criterion) pairs no finding cites, of playbooks with at least 3 judged runs, half from runs with an unknown or a first failure, each label weighted by its stratum. | A label made after seeing the verdict inflates TPR and TNR; excluding whole runs emptied the first audit's sample; five pairs over all criteria would never fill a test set. | `references/phases/p3-sheet.md` step 8; `assets/findings-sheet.md`; `tools/eval/calibrate.mjs` |
| AUD-P3-03 | The first read is built only when the owner asks for it; none is not a failed gate (plan 051: unanswered in three audits; plan 075 O15). When asked, three runs are offered and the owner may note what failed first, before any code or category is shown; an answer is recorded. | The owner's judgment checks the AI analyst only if it is not anchored on it (standard §3). | `references/phases/p3-sheet.md` step 7 |
| AUD-P3-04 | An R-SCOPE-01 or R-OUT-01 the code left unknown is never passed by a judge: the judge fails it or leaves it unknown with its reading, and the owner decides it on the sheet. | A pass on a gate needs code or the owner, never an AI verdict alone (standard §4). | `references/judge-rubric.md` U; `references/phases/p3-sheet.md` step 8 |
| AUD-FIN-01 | Case drafts from a project's runs stay in that project's Vault. | No ticket key, term or text reaches Core (R1-D5). | `references/phases/finish.md` step 9 |
| AUD-FIN-02 | When the audited project's inbox holds entries, Finish writes them as one sheet, each with promote or drop recommended, and offers the triage in its closing message; the run changes no entry and does not wait. | A week wrote 38 lessons and none was triaged: the loop of [R-LEARN-01] needs a place where it is offered, and the triage stays the owner's. | `references/phases/finish.md` step 9 (Lessons) |

## Cases and exits

No run in the period; no project named from Core; a judge failing or at its ceiling; transcripts gone; budget or context. Each is in `SKILL.md` Exits.

## Inputs and outputs

The inputs are the period, the project and the sheet answers. The outputs:
- `evidence/collect.json`;
- `subagents/judge-<n>-verdicts.jsonl`;
- `work/analysis.md`;
- `sheets/findings.md`;
- `evidence/labels.jsonl`;
- `work/cases/`;
- `report.md`.

The standard files every run holds are in [_shared/run-artifacts.md](../_shared/run-artifacts.md).

## Dependencies

Node; the Vault; the run-log digests (`tools/run-log`); the session transcripts while they exist; the read-only `eos-reviewer` agent profile on the deep tier, for the judges.

## Success metrics

- Findings picked per audit, and how many of their cases go red, then green, through the loop.
- Each judge's TPR and TNR (`tools/eval/calibrate.mjs`).
- The audit's own minutes and tokens.

## Open questions

- Whether to read sessions with no run folder (plan 040 Q3).
- When the first judges reach the label count that makes them blocking.
