# Plan 077: audit signals from real runs, token cuts, design-against-criteria always asked

Status: approved by the owner on 2026-12-09 ("Crie um plano e atue em todas as fatias. Não precisa rodar eval ao fim, rode todas as fatias e commite ao fim"), on the revised decision sheet of the plan 076 session, with the recommended answers ([Decisions](#decisions)). Size L ([R-DEL-05]). The owner waived the per-slice stops for this plan: all slices run, one review of the combined diff, commits at the end.

**Request** (Portuguese, translated): synthetic evals no longer separate the old text from the new, so the owner will test the skills on real runs and audit afterwards. Stop the evals. A difference between a ticket's criteria and the design is always brought to the owner with both sides shown, and the owner picks. Find how to cut the skills' tokens; keep only artifacts that serve an audit and eval-driven development; decide, as a senior AI engineer would, what moves to deterministic tools and what must stay with the model.

## Why

Evidence: the plan 076 session's two read-only audits (token spend; run artifacts), kept in [audit/](audit/), and its eval results (`evals/feature-development/RESULTS.md`, 2026-12-09).
- **The synthetic evals are saturated** (confirmed): their cases came from failures earlier plans already fixed, so old and new text both score 8/8. They stay as a regression set, run when the text a case measures changes.
- **Cost is measured in the wrong unit** (confirmed by reading): the token audit counts re-read context as full cost; most of it is cache reads at about a tenth of the input price. What costs is output tokens, uncached input, calls late in a run at 150k to 250k context, and minutes. No tool measures any of them per phase (`tools/eval/collect.mjs` names phases only for bug-resolution).
- **Audit signals are missing** (confirmed): a refused gate append leaves no record; owner corrections outside a sheet answer live only in the transcript, deleted after 30 days; escaped defects count only a later bug run; housekeeping's after-merge prune deletes the review rounds, findings, briefs, `evidence/final.md` and the design record an audit reads.
- **Records that restate tools** (confirmed): 20 of 78 run records restate the ledger, `validate` or `verify.mjs` (the report's timeline, deviations and H rows; BR's hand-written `final.md` rows and `E-S17.md`; TT's `checks.md`; FD's per-AC evidence lines).
- **Reads made just in case** (confirmed): about 3,600 words of phase entries are read by the subagent that uses them, not by the main thread.
- **The run's tail is the costliest part** (probable): Finish runs 10 to 20 main-thread calls at the run's largest context (audit 073).
- **Design against criteria** (confirmed): `_shared/design-parity.md:36` lets "exactly like the design" settle a difference without asking, against feature-development's rule since 6b809d8.

The principle for deterministic work: a tool writes what is a copy, a count or a computation of records it already holds; the model keeps every judgment (which test proves which criterion, diagnosis, options, QA, review, sheet questions, the report's narrative, task-specific brief content).

## Decisions

1. Slices 1 to 6 run in this session; no eval at the end; commits at the end.
2. The synthetic evals become a regression set, run only when the text a case measures changes.
3. The context reset at the run's tail is inside the playbooks: a closer subagent reads the run folder and does Finish.
4. Housekeeping keeps the audit records after merge.
5. Owner corrections are kept as time and active step only, no text.
6. Model tier and effort per subagent are not changed without real-run data; the derived metrics give tokens per agent type so an audit can decide.

## Slices

1. **Design against criteria.** Every difference between a criterion and the design is an owner question with both sides shown (the criterion's value, the design's value, its frame or capture), no recommendation, never settled by the owner's general words nor by an answer that names no option; one found after the plan stops the run and is asked at once. In `_shared/design-parity.md`, the three SKILL.md files where they state it, feature-development's plan template, ticket-tester's `layout.md`. Plus F16 (feature-development SKILL.md lines that say every question carries a recommendation).
2. **Guard install** (F14, F15). The guard goes in its own entry when the existing entry's matcher does not cover both shells; `*` and an empty matcher cover every tool.
3. **Audit signals, tool-written.** Refusal records; per-phase calls, tokens by class, context and minutes for the three playbooks; owner corrections outside answers; escaped defects; the derive at the run note; housekeeping retention; `measure.mjs` run names.
4. **Confirmed cuts.** Trigger-only reads; redundant records cut or derived; report sections that copy tools printed by a tool.
5. **Eval policy and audit output.** The regression-set policy in the evaluation docs; run-audit returns failure modes counted across runs.
6. **Larger levers.** A closer subagent for Finish; the run-contract S0 core with the rest on trigger, old anchors kept; the AC matrix rendered by a tool from the model's `AC-n <test path>` mapping; brief boilerplate in one shared file the subagent reads.

## Done when

1. In all three playbooks a criterion-against-design difference reaches the owner with both sides and no recommendation, and a test shows an answer that names no option does not take it.
2. After a run, tools give its refusals with causes, owner corrections, per-phase calls, tokens by class and minutes, and escaped defects, each with a test, with no new record the agent writes.
3. The slice 4 and 6 cuts are measured before and after (words per phase), no proof bar or limit is lowered, and housekeeping keeps the audit records.
4. The full suite has no failure the baseline lacks, and one independent review of the combined diff leaves no Critical or High open.

## Out of scope

The other twelve playbooks' texts (they read the shared files that change); lowering a proof or safety bar; new synthetic evals; bug-resolution's `Q<n>` findings that the cockpit and `checks.mjs verdict` do not read (reported, not fixed); model tier and effort changes (decision 6).

## Log

- 2026-12-09: plan approved; the two audits copied into [audit/](audit/).
- 2026-12-09: slices 1 to 6 done (executors in the shared tree, no worktrees; plan 078's session committed on `main` meanwhile, on other files).
  - Slice 1: `_shared/design-parity.md` §1 is the canonical rule, cited by the three playbooks; bug-resolution's go-ahead gains item 8 (owner decides); guard test `tools/playbooks/design-vs-criteria-077.test.mjs` (red at HEAD: the text had no "both sides"). F16 fixed.
  - Slice 2: `install-hooks.mjs` F14 and F15, tests first; both profiles' `--check` unchanged.
  - Slice 3: `refusals.jsonl` written by `ledger.mjs append` on every refusal (paths scrubbed); `collect.mjs` derive gives `phase_cost` per phase for the three playbooks, `agent_types`, `refusals`, `owner.unprompted` (an upper bound), and keeps transcript-derived values (`partial: true`) when transcripts expired; `outcomes.mjs` gives escaped defects per done run (BLOCKED apart); `prune.mjs` keeps the audit records after merge; fields documented in `field-metrics-and-reviews.md`.
  - Slice 4: trigger-only reads, one statement per rule, records cut or derived, report Timeline, Deviations and H rows no longer hand-written ([measure-slice4.md](measure-slice4.md)).
  - Slice 5: the field gate in `eval-driven-development.md` §2 step 5 and §6; the run-audit scorecard carries the new signals.
  - Slice 6: run-contract core 4,951 to 3,900 words with §1a, §2d, §4e, §6a on trigger (the 1,800 target needs moving formats the appends use: not done); `_shared/brief-common.md` adopted by 10 of 13 briefs; `checks.mjs ac --write` renders the AC matrix from the model's `work/ac-map.txt`; `_shared/closer-brief.md` does the run's tail at Finish.
- 2026-12-09: words printed per playbook (SKILL.md plus every phase), base 6793aa3 (token audit) to now: feature-development 22,905 to 22,043, bug-resolution 28,118 to 27,714, ticket-tester 26,616 to 25,121; start load (SKILL.md plus the start phase) 8,436 to 7,675, 8,753 to 7,938, 6,502 to 6,096. Finish rises (the main thread reads the 1,150-word closer brief) to remove 10 to 20 late calls: probable until a field audit. `brief-common.md` adds 532 words to each dispatched subagent while the templates fell 768 in total: it is a single-source gain, and its token effect per dispatch is probably negative; the field gate's `agent_types` cost decides it.
- 2026-12-09: review 1/5 (Sonnet reviewer, independent): 2 High, 5 Medium, 6 Low; all fixed (tools test first) but 13 (covered by SKILL.md:39 and workspace §3 item 8). Review 2/5 recheck: all fixed, 0 Critical, High or Medium; 5 Low open: N1 (`<repo>:<path>` not rendered, acCheck matches both repos; the verify block's red row covers it), N2 fixed (wording), N3 (a re-review before G3.4 moves test cost into build-review), N4 (a feature-development follow-up run counts as escaped; a tester's own B answers count as manual), E-D-n and E-AC-rn IDs in ticket-tester matrices that no ledger line records.
- 2026-12-09: deviations: the bug-resolution `p1-reproduce.md` steps 7 and 9 were moved by a script (no wording changed, checked by diff), against [R-EDIT-01]; the slice 6 AC-matrix tool was written before its tests ([R-TEST-01]); the round 1 fixes were test first.

[R-EDIT-01]: ../../rules/delivery.md
[R-TEST-01]: ../../rules/core.md
[R-DEL-05]: ../../rules/delivery.md
