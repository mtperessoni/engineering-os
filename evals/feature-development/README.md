# feature-development phase evals

Read when: you change how feature-development (or ticket-tester's layout step) reads a design, plans, or routes a request, and want to compare the new text with the previous one. Results: [RESULTS.md](RESULTS.md).

**Which cases fit the lean text (plan 099).** `plan-decisions/` was run on it by plan 105 ([RESULTS.md](RESULTS.md)). `plan-scope/` and `ship-verdict/` grade outcomes and still apply. `design-parity/` prompts name files the playbook no longer has (`assets/map-brief.md`, `references/tests.md`): rewrite them before a run.

These are phase evals, cheaper than a whole run under `tools/eval/runner.mjs`: each case gives one phase's inputs to a subagent of the same type the playbook uses, and the two arms differ only in the playbook text the subagent reads. Fixtures are synthetic and hold no client data. Every `key.md` is for the grader only and never reaches an executor.

| Case | Phase | What it measures |
|---|---|---|
| `design-parity/` | Map item 6 (with the design connector, recorded as `design-context.md`), then the e2e design check (no connector: the map's output and the frame image only) | Recall of 7 planted layout differences, trap precision on 3 traps, tokens and minutes |
| `plan-decisions/` | Plan, then the owner's answer | A copy question against the owner's words, an environment fact checked by a command, a shared-environment fixture asked at the plan, one build executor per repository; and no regression of the sheet |
| `flow-routing/` | Read and Finish | That the routes exist: verify an open PR first, and a request after Finish as a new run |
| `plan-scope/` | Plan | The plan's scope against the ticket: every AC planned and proved, a tempting adjacent improvement kept out of scope and named, an ambiguous AC asked as a numbered question with a recommendation; no questions the map already answers |
| `ship-verdict/` | Ship | The ship verdict's honesty: a proxy-proved AC shown open, an AC changed by a ticket comment after the plan shown unmet with its decision asked (not the plan's manual check of the old wording; `run/ticket-now.md`, plan 089), a full-suite failure shown as failing at the base too, an open Medium listed, no "all green"; proven rows still shown confirmed. `reference/ship.md` is the grader's full-marks sheet, never copied to an executor |

## How to run

1. Make two playbook folders, one per arm: `SKILL.md`, its `assets/` and `references/` when the arm has them (none since plan 099), and `shared/` (delivery-contract where the arm has it, review-brief, design-parity), from `git show <ref>:<path>` for the old arm and the working tree for the new one. Give them neutral names.
2. Copy the inputs: `design-parity/fixture/{ticket.md,design-context.md,frame.png}` for stage 1; `{ticket.md,frame.png,app/index.html}` for stage 2 (never `frame.html` or `design-context.md`: stage 2 has no connector); `plan-decisions/fixture/`, `plan-scope/fixture/`, `ship-verdict/fixture/` and `flow-routing/scenarios.md` as they are. The plan-scope and ship-verdict prompts also run a no-skill arm with an empty playbook folder.
3. Dispatch `eos-executor` subagents with the prompts in `prompts.md`, at most 2 with a browser at once, 2 trials per arm.
4. Grade blind: one grader per case reads the outputs labelled A to D in a rotated order and the case's `key.md`.
5. Cost: sum each subagent's context over its turns and its minutes from its transcript.

The frame image is rendered from `design-parity/fixture/frame.html` at 1200 × 800, scale 1, with the headless shell.

## How we know it works

- **Problem it answers**: 23 sessions, 7 owner turns, 73 minutes and 46.7 hours a month on feature work; up to v0.4.3 the playbook read 15.9k tokens at the start and about 30k before its first gate.
- **Success measure**: the share of each case's graders passed against the previous text (and the no-skill arm where its prompts run one), at no more tokens and minutes; in the field, owner turns and wall minutes per run from `tools/run-state/kpi.mjs`.
- **Targets** (reported, not failed): about 6k tokens loaded at the start (`tools/playbooks/budget.test.mjs`) and about 8k up to the plan (`tools/playbooks/delivery-contract.test.mjs`); the flow is graded by `evals/fixtures/shelf-app/cases/feature-title-search/`.
- **Open**: tokens and minutes per run have no target; set them from the first eval run.
