# Plan 040: eval-driven development

Status: slice 1 done, 2026-11-10; slice 2 waits for the owner's yes. Size L: a Core standard, contract graders, a new playbook, the eval runner and Vault records. Eight slices, each stopped and reported at its end ([R-DEL-02](../../rules/delivery.md)). Owner yes, 2026-11-10, given in Portuguese and translated here: "Evaluate it, because not everything should be deterministic either. We should use the power of AI. Create a plan based on the best practices you researched, and implement it."

The method is [docs/standards/evaluation/eval-driven-development.md](../../docs/standards/evaluation/eval-driven-development.md) (slice 1). This plan only builds it.

## Why

Confirmed on disk, 2026-11-10:

- The evaluation standard defines maturity levels and designs a runner, but the runner was never built ([evaluation.md](../../docs/standards/evaluation.md), "v0"), and no loop says how a change shows that it improved without a regression.
- Plan 004's last two eval iterations ran all ten cases, but on the new version only, with no previous arm ([plan 004](../004-playbooks-v0.4/plan.md), log of 2026-11-07). The score moved from 85 % to 81 % between them, and no round could show which change moved which case.
- The LLM graders of the fixture cases (`evals/fixtures/*/cases/*/graders/`) were never measured against the owner's labels: no TPR or TNR anywhere in Core.
- The monthly read of field runs ([field-metrics §1](../../docs/standards/evaluation/field-metrics-and-reviews.md#1-what-is-collected-from-where)) is manual and has never run. Sixteen field runs with a run folder sit in the Vault, read by nobody as a set.

## Decisions

| ID | Decision | Source |
|---|---|---|
| D1 | Code grades facts, AI grades judgment, the owner calibrates. An AI judge is an independent read-only agent with tools, one binary verdict per criterion with quoted evidence or `unknown`, and it is advisory until its TPR and TNR meet target | Owner, 2026-11-10 ("nem tudo deve ser deterministico, devemos usar o poder da AI"); standard §4, §5, §7 |
| D2 | The periodic audit is a playbook, `run-audit`, run on the owner's request with a period; no schedule and no hook | Owner, 2026-11-10; the owner's rule that maintenance runs on request |
| D3 | Every change runs the affected regression suites and held-out sets on both arms, previous and new, and compares pass counts per case; never the new version alone | Standard §6; the plan 004 gap above |
| D4 | The audit covers the active project only, and runs that have a run folder | [R-PROJ-01](../../rules/core.md); default taken, open question Q3 |

## Slices

| # | Slice | Produces | Done when | Estimate |
|---|---|---|---|---|
| 1 | Standard and plan | The eval-driven development standard, linked from [evaluation.md](../../docs/standards/evaluation.md) and the standards index; this plan | The standard exists and its §10 lists a source for each practice; `tools/doc-audit/check.mjs` reports no error on the changed files; the design review (one round) is recorded below | 90 min |
| 2 | Contract graders | A read-only Node script in `tools/run-state/` that reads one run folder and its session transcript and prints one verdict per rule of standard §4 (pass, fail, n/a or unknown, with the evidence line), built on `checks.mjs`, `ledger.mjs` and `audit.mjs`; tests first, offline, on small golden transcripts | The tests failed first and pass; on three field runs checked by hand, every verdict matches the hand check; a run whose transcript is gone (Claude Code deletes transcripts after 30 days) gets `unknown` for the transcript checks, never `pass` | 2 h |
| 3 | `run-audit` playbook v0 (draft) | `playbooks/run-audit/` (planned: SKILL.md as an index, phase files read on entry, the AI judge rubric of standard §4, the findings sheet), its PRD under `docs/prd/`, installed user-invocable. Phases: period and project; collect (code); judge (AI subagents, deep tier, read-only); analyse (AI open and axial coding, comparison with the previous audit); findings sheet (owner gate); hand-off; finish | `tools/playbooks/budget.test.mjs` and the playbook tests pass; a dry run on two field runs reaches the findings sheet | 2 h |
| 4 | First real audit | One `run-audit` run over the active project's field runs to date. The owner reads at least three transcripts before reading the AI's codes, then checks a sample of codes and verdicts. Agreement on that sample is a check of the analyst; it is not calibration data (standard §7, labels made before the verdict) | The report has the taxonomy with counts and the first-failure matrix; the owner's agreement with the sample is recorded; at least one finding is picked for slice 7 | 90 min, about 45 of them the owner's |
| 5a | Runner | The minimal runner of [formats-and-runner §3](../../docs/standards/evaluation/formats-and-runner.md#3-the-minimal-eos-eval-runner): a clean copy per trial, the config isolation and its auth recipe, arms previous and new, k trials, result records, a per-case table with pass counts per arm, the mean and its standard error; tests first, offline, with a fake harness | The tests failed first and pass; one real trial of one fixture case runs end to end, and its tokens and wall time are recorded (they size 5b and answer Q2's estimate) | 2 h |
| 5b | Regression baseline | The current versions run at k = 3 over the existing fixture cases, in the background (at most 2 trials in parallel, each under the per-trial cap of formats-and-runner §5). The regression suite frozen from the cases that pass^3, the rest kept as capability cases, and a held-out set drawn at random from the frozen ones | The baseline is recorded in the Vault; a rerun of one case reproduces its pass count within one trial; the held-out IDs are recorded and their transcripts were never opened | 1 h of work plus the trials' wall time, within Q2's budget |
| 6 | Judge calibration | The owner labels, blind to the verdicts, outputs from slices 4 and 5b for each AI criterion of standard §4 and for the existing fixture rubric graders; the TPR and TNR of each judge on a 20/40/40 split | Each judge is marked blocking (targets met on a test set of at least 10 failures and 10 passes) or advisory, with its numbers in the Vault | 90 min, about 45 of them the owner's; more labels if a test set is short |
| 7 | One full loop | The finding slice 4 picked, taken through standard §2: a red case (3 of 3 failing), the smallest change, the gate on both arms over the affected regression suites and held-out sets. Rubric graders that slice 6 left advisory are listed, not counted | The case was red before and passes after, with more passes than the previous arm; no regression case has fewer passes on the new arm over all its trials; the round's table is in the Vault | 90 min |

Total: about 13 h of work over eight sessions, plus 5b's trials in the background.

## Open questions

The defaults below hold until the owner answers.

- **Q1, runner.** Build the minimal runner already designed (default: it isolates the owner's global config and compares arms), or keep the skill-creator workspace and add only a regression comparison?
- **Q2, token budget.** What is the ceiling for one full round of the regression suite? Slice 5a measures one trial, and 5b does not start without this answer.
- **Q3, sessions without a playbook.** Should the audit also read sessions with no run folder (the use-case scan already classifies them)? Default: not in v0; added on evidence.
- **Q4, case length.** Do the fixture cases stay full flow, past every gate with scripted answers, or do some stop at the first gate, which is cheaper? Default: unchanged until slice 5 measures the cost.

## Not in this plan

A cockpit screen for audits (a later plan may show them in the existing screens), a schedule or hook, other harnesses, a production canary or shadow run, and new pr-review fixture cases beyond what slice 4 finds.

## Log

| Date | What |
|---|---|
| 2026-11-10 | Plan written after the research of the same day; slice 1 started. |
| 2026-11-10 | Slice 1 done. The design review (one round, independent reviewer, review 1/1) found 4 High, 6 Medium and 2 Low items, all fixed. The High items: held-out cases were inside the suite every round reruns; "re-run once, fail twice" let a halved pass rate through; 30 labels gave a test set too small to make a judge blocking; slice 5 did not fit one slice (split into 5a and 5b). The Medium items: the plan 004 lesson was misstated (all ten cases ran, on the new version only); "whole suite" became the affected suites; red is 3 of 3 failing; frozen only from pass^3 cases; R-SCOPE-01's exceptions; blind labels. The recheck found the four High items fixed and one new High: the regression rule had no tolerance, so a change that did nothing would be blocked more often than not. It was fixed: a regression is at least 2 fewer passes over all trials, or a gate case losing pass^3, and `flaky` cases stay out. |
