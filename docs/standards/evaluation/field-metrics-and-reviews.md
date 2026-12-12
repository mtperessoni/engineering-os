# Field metrics and deprecation

> Load this when you set up metric collection from real runs, prepare the monthly report, investigate a suspected regression or deprecate a component. Maturity criteria are in [../evaluation.md](../evaluation.md); record formats in [formats-and-runner.md](formats-and-runner.md); review slots in [../../architecture/governance.md](../../architecture/governance.md#review-cadence). Numbers are starting values. The regression-review process for a component library is not written until a library exists (trigger-gated).

## 1. What is collected, from where

Parsed from artifacts that real runs already produce; nothing is collected by asking the agent how it did. The parsers are the metrics scripts that `eos metrics` ports in slice 6.5 ([formats-and-runner §6](formats-and-runner.md#6-mapping-of-existing-assets), [R2-D14](../../decisions/ADR-0012-plan-decisions.md)); until then the monthly read of archived run states is manual.

| Source | Fields |
|---|---|
| Transcripts (parsed as [formats-and-runner §4](formats-and-runner.md#4-parsing-transcripts)) | Components activated and order, tokens, tool calls, tool errors, re-reads, files read, subagents, context size at end, wall time |
| Run state (archived after the learning gate) | Phases reached, gate results, AC pass/fail, review rounds, findings by severity, estimate versus actual minutes |
| Git | Merged or abandoned, diff size, reverts or fixes within 14 days of the same area |
| Tracker (when configured) | Reopened tickets, bugs linked within 30 days; ticket keys only |
| Owner signal (optional) | `accepted`, `corrected-once`, `corrected-twice`, `abandoned`; absent means unknown, never accepted |

Each record lists the components and versions active in the run; a delta is claimed for a component only when it is the only one that changed. Records hold identifiers, counts and paths, never prompt text, code, secrets or personal data. One line per run in the Vault's `projects/<project-id>/metrics/runs/<yyyy-mm>.jsonl` (C3; plan 011); eval results go to `projects/<project-id>/metrics/evals/`.

The run line is derived, never asked of the model (plan 056 slice 2a): `tools/eval/collect.mjs` writes it when `log.mjs note` closes the run, joins the Finish session at its SessionEnd digest, and backfills with `collect.mjs derive`; a rerun replaces that run's line. It holds the models used (main thread and each dispatch), owner turns, answers and corrections, fidelity questions and G1 coverage counts, test runs red and green in order, record files (authored and tool-written), active minutes per category (run records, product code, tests, prose), tokens (main, agents, total) over the run's session windows, the Core SHA (the `core` stamp of `state.yaml`, else the last Core commit before `started`; null when neither), minutes per phase and a stale-state flag (plan 069 slice 4). Plan 077 adds the audit signals, all tool-written: `phase_cost` (for feature-development, bug-resolution and ticket-tester, per phase, the windows between the playbook's gate passes: main-thread model calls, output, uncached input, cache-read and cache-write tokens, largest and mean context of a call, active minutes, and the subagents dispatched in the phase with their tokens; plus `agent_types`, the same totals per agent type; null with no transcript or no phase map), `refusals` (the lines of `<run>/refusals.jsonl`, which `ledger.mjs append` writes for each refused line, counted by gate, by check and by both; zero when the file is absent) and `owner.unprompted` (`[{ts, step}]`: owner turns inside the run's session windows that no `answer` line quotes, with the step active then and never their text; null with no transcript; an upper bound on owner corrections, since any owner turn no answer line quotes counts, a plain reply or a skipped sheet answer included). A re-derive that finds no transcript keeps the earlier line's transcript-derived fields (`transcripts`, `tokens`, `models`, `minutes`, `phase_cost`, `owner.turns`, `owner.unprompted` and the rest that need it); one that has the transcript replaces them. Since plan 089 a line also names the sessions its transcripts cover (`transcript_ids`) and each one's tokens (`session_tokens`), so a re-derive in which one session's transcript expired and another was added (the same count) keeps the expired session's tokens in `tokens`, names it in `lost_sessions` and marks the line `partial`; the line's other transcript values then cover the sessions found now only, and a line written before the fields keeps the count rule. `tools/run-log/outcomes.mjs` reports escaped defects per done run: a later run of the same playbook whose `previous:` is the run, a later ticket-tester run on its subject with verdict FAIL or BLOCKED, and each acceptance item whose last manual-check answer is not A. `log.mjs note` derives the line while the transcript exists (a failing derive only warns), and housekeeping keeps `refusals.jsonl`, the briefs and review rounds, findings, `evidence/final.md` and `verification/design-parity.md` after a merge.

## 2. Field metrics and their bounds

"Bound" is the alarm threshold. All values start from the inventory baseline and are replaced by the owner's measured 4-week medians once 20 field runs are archived. This table is the one definition of usage thresholds; other documents link here. **v0.** The bounds are candidate items: until 20 field runs are archived, the monthly report shows raw values and only gate bypass raises an alarm.

| Metric | Per | Definition | Starting bound (alarm) | Reason |
|---|---|---|---|---|
| Tokens per run | Component and run kind | Total tokens of runs where the component activated | > 125% of its own 4-week median | A 25% rise is above session-to-session variation seen in the inventory data; relative to itself because task sizes differ |
| First-turn tokens | Profile | OS-controlled first-turn tokens, attributed by source (the 1.10 parser); team and harness content is reported, never alarmed | > the sum of [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets) | The OS-controlled budget (LL-07) |
| AC completion | Delivery playbook | Runs that shipped (push or PR) with a criterion not proven at the shipping HEAD | Any occurrence | The owner's bar is every criterion proven at the commit that ships (P-AC); one run below it is a case and a tool review |
| First-pass acceptance | Component | Accepted runs without a second correction / tagged runs | < 70% over the last 8 tagged runs | "Corrected twice" is the rule-worthiness signal; needs at least 8 tagged runs to mean anything |
| Review rounds | Review playbook | Rounds to a clean review | > 3 average over 5 runs (the cap is [R-REV-01](../../../rules/index.md)) | Rising rounds mean findings are not being fixed efficiently |
| Tool errors and re-reads | Component | Errors and re-reads per 100 tool calls | > 2x own median | Context-waste and instruction-confusion signals; deterministic, unlike "unnecessary calls" |
| Activation rate | Skill, playbook | Runs where it activated / eligible runs (task kind matches routing) | **Unused:** no activation in 90 days while eligible tasks occurred. **Over-trigger:** activation on > 20% of runs of unrelated kinds | Unused is a deprecation input (§6); over-trigger is a trigger-eval case to add |
| Gate bypass | Gate component | Runs where an owner stop, an outward action's approval or a proof-bar gate is absent from the run state | Any occurrence | Those gates cannot be skippable; immediate case plus enforcement review. Other steps are the model's choice and are graded by outcome |

Time, cost in currency and defect escape are shown in reports but alarm on nothing. So is the owner's gate wait (plan 087): the minutes from a `waiting` gate to the owner's answer, of each run (`kpi.gate_waits` of `collect.mjs`) and the median per playbook, read as a median because a few waits that include time the owner was away dominate the sum; no gate changes on it without the owner ([R-SAFE-01](../../../rules/core.md), [R-ASK-01](../../../rules/core.md)).

## 4. Regression detection and the review agenda

Trigger-gated: built with `eos metrics` (slice 6.5). Until then a regression is found by the monthly read and handled as a finding: a failing case first, then the smallest change. Starting rules: a gate case failing, or a regression-suite drop of ≥ 10 points, is re-run once and blocks a C1 release if reproduced; a new harness or default model starts a new series and re-runs the regression and loading suites within 7 days; a bound of §2 breached in two consecutive weekly windows opens a proposal; a difference inside the noise floor is logged "within noise", not alarmed.

## 6. Deprecation policy

A component costs context in every session it is listed and attention in every review. Candidates are generated for the monthly review and never auto-deprecated: **unused** (the §2 bound; first check whether routing is wrong); **no delta** (two A/B re-runs in separate months with no pass-rate gain and no token saving); **superseded** (a newer component passes its own gate); **saturated and static** (100% and unchanged for 2 quarters; candidate to demote to a rule, not to delete); **negative value** (breach persists after two improvement rounds); **model upgrade** (the new default model passes without the component).

**Procedure.**
1. The owner decides on the monthly candidate list (C1; C0 for rules and standards).
2. The component moves to `deprecated`: frontmatter records `eos-deprecated: "<date>; replacement=<name|none>; reason=<one line>"`; it leaves the routing table and the L1 listing of every profile but remains loadable by explicit name with a warning line.
3. Dependents are migrated; `eos lint` fails if a non-deprecated component still requires it.
4. After **30 days** with no explicit use and no dependents it moves to `retired`: removed from all adapters and profiles, git tag `retired/<name>@<version>`, evals frozen, a short learning entry written.
5. A deprecated component whose replacement later fails may be reinstated, but only through the validated criteria again.

**Never deprecate** a gate or safety component without a replacement that has passed its pass^3 gate cases, and never inside a task, a fix or a test edit ([R-SAFE-01](../../../rules/index.md)).
