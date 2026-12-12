# Plan 086: faster, more assertive e2e: measure first, then the kit in the field

Status: S1 built on 2026-12-12 (owner's yes: "siga em frente e implemente o plano"); S4 closed as no-go on S1's data; S2 and S3 wait (S2 needs a session opened in the project, S3 needs 10 runs after 2026-12-12). Revised the same day after an independent review (Opus 5.5, high effort) that checked the first draft against the repo: the first draft had nine levers and six slices; the review showed most were already built, one conflicted with a rule, and its trials could not show a speed gain. The result is in [baseline.md](baseline.md).

**S1 result in one paragraph.** Over 24 runs (2026-12-03 to 2026-12-11) the e2e phase takes a median 44 minutes and 13 spec executions, as before plan 071 (42 and 12.5): the browser tool is now used in 20 of 24 runs (was 2 of 64) and discovery specs fell from 28% to 6%, but the minutes did not move. 41.8% of the e2e agent-time is the model between tool calls (a median of 165 turns, about 18 s each) against 28% inside spec runs; snapshots are 1 call per run, so a snapshot mode has nothing to save.

**Request** (Portuguese, translated): research how to make the tool's e2e step faster and more assertive (pre-built flows, product docs by progressive disclosure), then search Playwright, Claude and Anthropic engineers for methods we can add, then plan what applies to every skill that needs e2e; then review the plan and keep only what makes sense.

## Diagnosis

Labels: confirmed = read in the repo or a primary page; probable = inference or summary.

- **Most of the research's methods are already in the tool** (confirmed, by reading):
  - A readiness probe with login and smoke, and the kit's `stack`, `session` and `smoke` scripts (`playbooks/_shared/ac-verify.md:45`, `kit-template/package.json:6-11`).
  - Specs chosen by diff: `npm run brief -- --from-diff <base>` maps a diff to areas, and `verify.mjs --only-failed --diff-base --kit` and `--final` rerun the failed specs plus the touched areas' regression specs (`tools/run-state/verify.mjs:17-25`).
  - A criterion's status comes from green stamps at the shipping commit, and the tool never infers which test proves which criterion (`tools/run-state/checks.mjs:15-20`).
  - Recipes turn a flow into one call in the spec, and later checks rerun the saved spec (`browser-testing.md:95`).
  - A fact older than 90 days, or whose spec is gone, is marked a lead (`brief.mjs`).
- **The real gap is the field, not the design.** The project's kit predates plan 079 and has none of those scripts (plan 084, diagnosis), so the agents there still redo stack and login. Plan 084's slice D (upgrade the kit) waits for a session opened in the project.
- **Nobody has measured since plan 071.** Its last slice (the result against the 42-minute baseline) was never recorded; `efficiency.md` reused its promised ID, EFF-36, for another rule. We do not know how much of the e2e time is turns, setup or spec runs today.
- **The measurement tool cannot yet answer that** (confirmed):
  - `changes/071-explore-then-codify/measure/analyze.mjs` counts browser calls only under `mcp__playwright__` (line 217), but our agents' tools are `mcp__browser__*`, so they fall in an "other" bucket and the first-use time is missing.
  - It reads a `runs.json` that is not in `measure/`.
  - It has no turns per e2e window, no snapshot count and no minutes before the first spec run. Plan 084's `cohort.mjs` has no turns metric either.
- **Cost is turns times resent context** (confirmed, [Slack Engineering](https://slack.engineering/agentic-testing-where-agents-fit-in-the-e2e-testing-stack/)): the raw spec ran in 32 to 45 s while an agent run took 5 to 8 min. That is why the baseline must count turns.

## Slices

| # | Size | Who | What | Done when |
|---|---|---|---|---|
| S1 | M, 60 min | this session, read only on the Vault | **Measure the window 2026-12-03 to 2026-12-11** (after plan 071, before plan 084's slices B and C). Copy the parser to `changes/086-e2e-speed-from-research/measure/` (no edit to plan 071's folder), count `mcp__browser__*` as the browser, regenerate the run list from the ledgers, and add per e2e window: turns, `browser_snapshot` calls, reads of snapshot files, minutes before the first spec run | `baseline.md` with n, median and IQR for each measure, the 071 table's rows refreshed, and a line saying which of 071's targets are met; the result recorded as plan 071's slice 6 under a new ID, never EFF-36 |
| S2 | owner, in the project's session | **Plan 084 slice D**: the project's kit on the current template (`/e2e-kit` upgrade with `migrate-catalog`), then 084's field read. Not run from here ([R-PROJ-01]) | 084's own Done when |
| S3 | S, 45 min | this session | **After 10 runs since 2026-12-12**: read 084's cohort and rerun S1's measures on the same runs, against the S1 baseline | each measure recorded met or not; a rule or standard entry only with a measured gain |
| S4 | conditional | project field | Only if S3 shows snapshots or exploration turns dominate the e2e window: try `--snapshot-mode=none` through the project's `EOS_BROWSER_ARGS` (no Core change), and compare turns and minutes on the same kind of runs | go or no-go recorded with its numbers |

One line rides the next kit harvest, not a slice: the kit's `doctor` flags a recipe whose proving spec is red (`brief` already flags one whose spec is gone).

Order: S1 now; S2 when the owner opens the project session; S3 after 10 runs; S4 only on S3's result.

## Measures

Baseline is S1's table; 2026-12-03 values are shown for reference. The proof bars ([R-PROOF-01]) and the review do not move: every measure is a guard on speed, never a way to skip a check.

| Measure | 2026-12-03 | Target |
|---|---|---|
| E2e phase, median minutes | 42 | 25 or less (plan 071's target) |
| Minutes before the first spec run | 25% of the e2e time | S1 sets it; direction down |
| Turns per e2e window, median | not measured | S1 sets it; direction down |
| Spec executions per run, median | 12.5 | 6 or less |
| Subagent test minutes per run (plan 084 M9) | 20.4 | 18 or less |
| Guards | first pass, plan 083's J-metrics, flaky count | none worse beyond its interval |

## Left out after the review, with the reason

| Item | Why it is out |
|---|---|
| Snapshot mode by default (L2) | The pinned MCP (0.0.83) already writes the after-action snapshot to a file and returns a link; "find by text, scoped snapshot" is already the method (`browser-testing.md:67-68`). Becomes S4, conditional. |
| Record the exploration as code (L3) | The `devtools` capability adds `browser_annotate` (opens a dashboard and waits for a person) and `browser_resume` (a step debugger), against [R-OPS-03]; every action already prints its runner code. |
| Cheaper tier for reruns (L6) | `eos-executor` already runs on Sonnet; plan 065 dropped the Haiku tier; a rerun is already one tool call (`verify.mjs`), so little is left to save. |
| Third-party network replay (L8) | A project fact, not Core; replaying a response in a proof run is a proxy flow, open until the owner accepts it (`ac-verify.md:59`). |
| One-call flows (L1), environment smoke (L4), status from evidence (L5), selection by diff (L7) | Already built (Diagnosis). The field upgrade is S2. |
| The 6 by 9 applicability matrix and fixture trials | The review filled the matrix from the repo; plan 071's fixture eval measured 2.4 against 2.3 minutes and said real-app speed is the slice 6 measure, so a fixture cannot show the gain. |

**Not adopted, as before:** a Stop hook that blocks the turn, Playwright's healer ([R-TEST-03]), the Playwright CLI, chained verification skills.

## Out of scope

- The proof bars, the review standard and plan 083's slices.
- Any edit in a client repository, any hook that blocks a run.
- Edits to `playbooks/`, `tools/` or a kit from this plan until S3 says a change earns its place; the tree also holds another session's uncommitted edits to the same playbooks ([R-GIT-01]).

## Slice log

- **S1, built (2026-12-12).** `measure/build-runs.mjs` (the run list from the Vault ledgers and the transcripts), `measure/analyze.mjs` (plan 071's parser; the browser prefix fixed to `mcp__(playwright|browser)__`, plus turns, snapshot calls, snapshot-file reads and `mcpTotal`), `measure/baseline.mjs`, and the result in [baseline.md](baseline.md) with the per-run numbers in `measure/baseline-runs.json`. The raw `results.json` and `runs.json` are not kept (they hold client command text); regenerate them with `build-runs.mjs` then `analyze.mjs` while the transcripts live (30 days). Read only on the Vault; no file outside this folder changed. Done when met: the table has n=24 with median and IQR, plan 071's rows are refreshed with their targets marked met or not, and plan 071's slice 6 result is recorded here, as an ID of this plan and not as EFF-36.
- **S4, closed as no-go (2026-12-12).** Its precondition was that snapshots or exploration turns dominate; snapshots are a median 1 call and 0 file reads per run. Turns do dominate (41.8% of the e2e agent-time), but they are what S2 and L1's one-call flows act on, not a snapshot switch.
- **S2, waiting.** Plan 084's slice D, in a session opened in the project ([R-PROJ-01]). S1 supports it: waiting, login, env and server steps are 16% of the e2e time.
- **S3, waiting.** After 10 runs since 2026-12-12, rerun `build-runs.mjs` and `analyze.mjs` over them with `baseline.mjs` and compare with [baseline.md](baseline.md); the questions are whether turns per e2e window (165) and minutes before the first spec run (10.8) fall, and whether the e2e median moves from 44 minutes.
- **The doctor line** (flag a recipe whose proving spec is red) rides the next kit harvest, as planned; no kit file changed here.

## What S1 changes for the next plan

The measure says where the minutes are, and plan 071's method did not touch them: the model's turns between tool calls (about 42%), red runs and the reds' edit loop (16%, 44% of executions red), and setup and waiting (16%). The levers that act on the first are the one-call flow from a recipe (L1) and fewer, fuller steps per turn; on the third, the project's kit upgrade. A follow-up plan should be written from S3's numbers, not before.

## Questions for the owner

1. When can a session open in the project for S2 (plan 084's slice D)? It is the step that moves the minutes in the field.
2. After S3, should the follow-up plan target the turns (a flow run in one call from a recipe) first? (Recommended: yes, if turns per e2e window have not fallen.)
