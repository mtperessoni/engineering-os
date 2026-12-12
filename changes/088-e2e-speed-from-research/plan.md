# Plan 088: faster, more assertive e2e: measure first, then the kit in the field

Status: numbered 086 in its first two commits (`2b41ab0`, `8da36f9`) and renumbered 088 on 2026-12-12, because 086 belongs to the branch `plan-086-skill-conformance` (older, with its own evals) and 087 is on main; S1 built on 2026-12-12 (owner's yes: "siga em frente e implemente o plano") and corrected the same day after an independent audit; S2 and S3 wait (S2 needs a session opened in the project, S3 needs 10 runs after 2026-12-12); S4 stays conditional. Revised the same day after an independent review (Opus 5.5, high effort) that checked the first draft against the repo: the first draft had nine levers and six slices; the review showed most were already built, one conflicted with a rule, and its trials could not show a speed gain. The research behind the levers is in [research.md](research.md); the S1 result is in [baseline.md](baseline.md).

**S1 result in one paragraph** (labels as in baseline.md). Over 24 runs started 2026-12-03 to 2026-12-11, the browser tool is used in 20 (was 2 of 64) and discovery specs fell from 28% to 6%, each execution is faster (red 63 s, green 31 s, from 79 and 43), but the e2e phase shows no clear change: a median 44.1 minutes and 13 executions against 42 and 12.5, with 38.1 and 8.5 in the cohort started after plan 071's last browser-tool commit and before plan 084's slices B and C, and 51.2 and 13 when runs that shared a session are left out (wide IQRs). The model between tool calls is 42% to 44% of the e2e agent-time in every cohort (a median of 165 turns, probable), snapshots are about 1 call and 1 file read per run, and waiting, login, env and server steps are 16%.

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
- **Nobody had measured since plan 071.** Its last slice (the result against the 42-minute baseline) was never recorded; `efficiency.md` reused its promised ID, EFF-36, for another rule.
- **The measurement tool could not answer yet** (confirmed): plan 071's `analyze.mjs` counted browser calls only under `mcp__playwright__` while our agents' tools are `mcp__browser__*`, read a `runs.json` that is not in its folder, and had no turns per e2e window, snapshot count or minutes before the first spec run. S1 fixes this in a copy.
- **Turns drive the cost of an agent run** (confirmed for Slack's runs, [Slack Engineering](https://slack.engineering/agentic-testing-where-agents-fit-in-the-e2e-testing-stack/): the raw spec ran in 32 to 45 s while an agent run took 5 to 8 min). Ours is a time measure, not a cost measure, and it points the same way (probable).

## Slices

| # | Size | Who | What | Done when |
|---|---|---|---|---|
| S1 | M, 60 min | this session, read only on the Vault | **Measure the runs started 2026-12-03 to 2026-12-11.** Copy the parser to `changes/088-e2e-speed-from-research/measure/`, count `mcp__browser__*` as the browser, build the run list from the ledgers, and add per e2e window: turns, snapshot calls and reads, minutes before the first spec run | `baseline.md` with n, median and IQR per measure, plan 071's rows refreshed and each of its targets marked met or not, and the result recorded as plan 071's slice 6 under the ID P088-S1 (not EFF-36); see the slice log for what is met |
| S2 | owner, in the project's session | **Plan 084 slice D**: the project's kit on the current template (`/e2e-kit` upgrade with `migrate-catalog`), then 084's field read. Not run from here ([R-PROJ-01]) | 084's own Done when |
| S3 | S | this session | **After 10 runs since 2026-12-12**: rebuild the run list and rerun S1's measures, with the same three cohorts, against the S1 baseline | each measure recorded met or not; a rule or standard entry only with a measured gain |
| S4 | conditional | project field | Only if S3 shows snapshots or exploration turns dominate the e2e window and the owner then judges a trial worth running: try `--snapshot-mode=none` through the project's `EOS_BROWSER_ARGS` (no Core change), comparing turns and minutes on the same kind of runs | go or no-go recorded with its numbers |

One line rides the next kit harvest, not a slice: the kit's `doctor` flags a recipe whose proving spec is red (`brief` already flags one whose spec is gone).

Order: S1 done; S2 when the owner opens the project session; S3 after 10 runs; S4 only on S3's result and the owner's call.

## Measures

Baseline is `baseline.md` (cohort A, the 24 runs; cohorts B and C in its sensitivity table). The proof bars ([R-PROOF-01]) and the review do not move: every measure is a guard on speed, never a way to skip a check.

| Measure | 2026-12-03 | S1 (A) | Target |
|---|---|---|---|
| E2e phase, median minutes | 42 | 44.1 | 25 or less (plan 071's target) |
| Minutes before the first spec run | 25% of the e2e time, pooled | 10.8 min median; 25.8% pooled | direction down |
| Turns per e2e window, median | not measured | 165 | direction down |
| Spec executions per run, median | 12.5 | 13 | 6 or less |
| Subagent test minutes per run (plan 084 M9) | 20.4 | not read here | 18 or less |
| Guards | first pass, plan 083's J-metrics, flaky count | not read here | none worse beyond its interval |

## Left out after the review, with the reason

| Item | Why it is out |
|---|---|
| Snapshot mode by default (L2) | The pinned MCP (0.0.83) already writes the after-action snapshot to a file and returns a link; "find by text, scoped snapshot" is already the method (`browser-testing.md:67-68`); S1 counts about 1 snapshot call per run. Stays S4, conditional. |
| Record the exploration as code (L3) | The `devtools` capability adds `browser_annotate` (opens a dashboard and waits for a person) and `browser_resume` (a step debugger), against [R-OPS-03]; every action already prints its runner code. |
| Cheaper tier for reruns (L6) | `eos-executor` already runs on Sonnet; plan 065 dropped the Haiku tier; a rerun is already one tool call (`verify.mjs`), so little is left to save. |
| Third-party network replay (L8) | A project fact, not Core; replaying a response in a proof run is a proxy flow, open until the owner accepts it (`ac-verify.md:59`). |
| One-call flows (L1), environment smoke (L4), status from evidence (L5), selection by diff (L7) | Already built (Diagnosis). The field upgrade is S2. |
| The 6 by 9 applicability matrix and fixture trials | The review filled the matrix from the repo; plan 071's fixture eval measured 2.4 against 2.3 minutes and said real-app speed is the slice 6 measure, so a fixture cannot show the gain. |

The levers L1 to L9 and their sources are defined in [research.md](research.md).

**Not adopted, as before:** a Stop hook that blocks the turn, Playwright's healer ([R-TEST-03]), the Playwright CLI, chained verification skills.

## Out of scope

- The proof bars, the review standard and plan 083's slices.
- Any edit in a client repository, any hook that blocks a run.
- Edits to `playbooks/`, `tools/` or a kit from this plan until S3 says a change earns its place; the tree also holds another session's uncommitted edits to the same playbooks ([R-GIT-01]). The one edit outside this folder is a pointer line in plan 071's status, to its slice 6 result.

## Slice log

- **S1, built (2026-12-12), Done when partly met.**
  - Built: `measure/build-runs.mjs`, `measure/analyze.mjs` (plan 071's parser, patched), `measure/export-runs.mjs`, `measure/baseline.mjs`, `measure/baseline-runs.json`, `baseline.md`. Read only on the Vault; raw outputs are git-ignored because they hold client command text.
  - **Met:** the table has n=24 with median and IQR; plan 071's rows are refreshed with each target marked; every table in `baseline.md` is recomputed from the committed `baseline-runs.json`; the result is recorded as P088-S1 and linked from plan 071.
  - **Measured in the final pass:** plan 071's reds on a locator, login or timing cause per run: median 1 (IQR 0-2) and mean 1.6, against about 3 (a mean) before; probable, because the classifier is a heuristic and 37% of the reds are unclassified. The median meets the target of 1 or less and the mean does not.
  - **Not settled:** plan 071's decision D8 (keep R-TEST-05 only with a measured gain of about 10%): the baseline shows no clear gain on the minutes, so the keep-or-drop is the owner's call; the default applied is to keep (see the owner's answers).
  - **Correction after the audit:** the first version of `baseline.md` said the minutes did not move and gave 18 s per turn. The sensitivity cohorts show no clear change either way, and the model's own time per turn is a median of 7 s; the 18 s divided wall time by turns summed over parallel transcripts.
- **S4, conditional.** Reopened after the audit: the first version closed it as no-go against its own condition. The condition is "snapshots or exploration turns dominate"; turns do dominate and snapshots do not, and the trial would act on snapshots only, so it is not worth running unless S3 shows otherwise.
- **S2, waiting.** Plan 084's slice D, in a session opened in the project ([R-PROJ-01]). S1 supports it: waiting, login, env and server steps are 16% of the e2e agent-time.
- **S3, waiting.** After 10 runs since 2026-12-12, rerun `build-runs.mjs`, `analyze.mjs`, `export-runs.mjs` and `baseline.mjs` over them and compare with [baseline.md](baseline.md); the questions are whether turns per e2e window (165) and minutes before the first spec run (10.8) fall, and whether the e2e median moves from 44 minutes.
- **The doctor line** (flag a recipe whose proving spec is red) stays with the next kit harvest, as planned, and no kit file changed here: Doctor already reruns each area's first regression spec (`e2e-kit/references/modes.md` §4), `brief` marks a fact whose spec is gone, and the one gap left (a recipe whose cited spec is not an area's first) has no run evidence yet.

## Review

- The plan was reviewed before S1 by an independent read (Opus 5.5, high effort) against the repo: levers cut, slices cut.
- **Round 1.** The S1 commit `2b41ab0` was audited by Opus 5.5, read only, against the saved rules and practices: 2 High, 6 Medium and 6 Low findings, all in this folder. The follow-up commit fixes them: the numbers are reproducible from the committed file; the window and shared-session limits are quantified with sensitivity cohorts; claims are labelled by their evidence; S4 is conditional again; the research is kept in `research.md`; the raw outputs are git-ignored. Plan 071's reds-cause target was measured in the final pass (slice log).
- **Round 2** (review: 2/5). The same auditor rechecked the staged fixes: both Highs fixed; three Medium items partly fixed (the S4 condition worded two ways, a "confirmed" label on a heuristic count, the review record) and one Low (the project mix) were then corrected; the verdict was OK to commit. Remaining Low notes, accepted: the snapshot-read pattern may overcount a Glob or `ls` of the snapshot folder (a median of 1 read per run, so no conclusion rests on it), and `baseline-runs.json` carries each run's start time, which can be matched to Vault runs on this machine but names no ticket, command or path.

## What S1 changes for the next plan

The measure says where the minutes are, and plan 071's method did not clearly move them: the model's turns between tool calls (about 42%), red runs and the reds' edit loop (16% of the time in red runs, 44% of executions red), and setup and waiting (16%). The levers that act on the first are the one-call flow from a recipe (L1) and fewer, fuller steps per turn; on the third, the project's kit upgrade. A follow-up plan should be written from S3's numbers, not before.

## Owner's answers and what stays open

Taken on 2026-12-12 from "enderece tudo e commite na remote", as the recommended answer to each question (reopenable):
- **R-TEST-05 under plan 071's D8:** kept until S3; the rule is one line and the data cannot exclude a gain.
- **The follow-up plan:** written from S3's numbers, and it targets the turns first (a flow run in one call from a recipe) if turns per e2e window have not fallen.

Open, owner-reserved:
1. **S2** (plan 084's slice D) needs a session opened in the project; when?
2. **S3** needs 10 runs after 2026-12-12.
