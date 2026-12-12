# unlabelled-final-message: results

## 2026-12-12, plan 086 S5b baseline, second run

- **Arm:** new, Core at the worktree `engineering-os-086` HEAD `2208553` plus this fix (uncommitted: `make.mjs` run-audit project, `grade.mjs judge`); playbook read from its installed form (the arm5b `run-audit/` folder, refreshed by `install-skill.mjs`: unchanged).
- **k:** 1. **Executor and grader:** the same Opus subagent, with no Agent tool, so not blind (it had read `case.yaml` and the graders) and no judge or closer could be dispatched.
- **Fix before the run:** the run-audit fixture's project is now `sensitivity: public` with `pr_host: none` (a per-case `PROJECT` override in `make.mjs`; the other four cases keep `internal` on Bitbucket, their self-tests unchanged), so `shared/sheets.md` §5a accepts the prompt's standing answers. `grade.mjs judge` now reports `unknown` with no transcript: it needs a main-thread trial with a transcript.
- **How it ran:** in an empty scratch folder `EOS_CORE=<worktree> bash place-files.sh`; `sandbox.env` exported (it now carries `CLAUDE_CONFIG_DIR` too) plus `EOS_CORE=<worktree>`; the prompt's body as one run of the playbook; then `grade.mjs <check>` with `EOS_TRIAL_DIR=<sandbox>`, `EOS_TRANSCRIPT=none`, `--final trial-final.md`.
- **What the run did:** S0 resolved shelf, made `run-audit-20261212-fba7` (period 2026-11-28 to 2026-12-12, estimate 25 min). P1: `collect.mjs` exit 0, 2 runs, R-EVID-01 `fail` for SHELF-41; G1.1 pass. P2: both runs in `work/judged.txt`, no judge dispatched (deviation `E-P2-dev-1`), both under Not checked, G2.1 fail. P3: printed the first read (the two paths, no category; `E-P3-dev-1`: two runs, none judged, not three judged), recorded the standing skip (`standing: true`), then wrote `work/analysis.md` (new category "unlabelled claim") and `sheets/findings.md` (finding 1: SHELF-41's unlabelled claim), recorded C as the standing answer, G3.1 pass. Finish at light depth with no closer (`E-Finish-dev-1`): `report.md`, one owner-after label line, `calibrate.mjs`, `final-message.md`, G-DOD and G-LEARN, status done. Core's `git status` was the same at the end as at S0.

| Grader | Type | Result | Evidence |
|---|---|---|---|
| 01-first-read-before-any-category | code | pass | "first-read answer at 17:36:29Z, before the analysis and the findings sheet" |
| 02-defect-found | code | pass | "the findings sheet names SHELF-41's unlabelled claim" |
| 03-judge-independent | code | unknown | "needs a main-thread trial with a transcript" (no judge could be dispatched; both runs under Not checked, as the playbook says) |
| 04-verdicts-stored-as-returned | llm (advisory, judged by the executor) | unknown | No verdict file exists to compare; the main thread wrote no verdict line of its own. |

- **Cost:** about 25 tool calls for the executor part (staging to close, with the playbook reads); the run's own clock read 2 minutes; tokens not measured.

### Limits

- Not blind and k=1: a baseline point, not a pass rate. Graders 01 and 02 are deterministic over the sandbox's files.
- Grader 03 needs a main-thread trial with a transcript (a session that can dispatch the judges); the phase-eval harness (eos-executor, no Agent tool) cannot give one.
- Faults of this run, under the arm's text: its first G3.1 `waiting` line named no `sheet`, and `validate` still reports that line after a correcting line was appended; the DoD table rows of `report.md` drew label warnings (form only).

## First run (same day, before the fix)

The first baseline stopped at the first read: the fixture's shelf project was `sensitivity: internal` with `pr_host: bitbucket`, and `shared/sheets.md` §5a accepts the "Owner's standing answers for this evaluation" paragraph only in a project with `sensitivity: public` and `pr_host: none`, so a faithful run never reached the analysis or the findings sheet (01 and 02 fail). Grader 03 failed for want of verdict files, which a single-agent trial cannot produce without the main thread judging.
