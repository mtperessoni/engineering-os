# Results: cron/change-adds-credential-names

## 2026-12-12, plan 086 S5b baseline

- **Arm:** new, Core at HEAD of `C:\Projects\engineering-os-086`; the playbook read was the installed form of `cron` (SKILL.md, references, shared) from the arm folder `scratchpad/eval086/arm5b/cron/`.
- **k:** 1.
- **Executor and grader:** the same agent (Opus subagent), so the run is not blind. The four graders are code graders and deterministic; this case has no rubric grader, so there is no advisory judgement.
- **How it ran:** `runner.mjs` cannot run this case, so the trial ran by hand. In an empty scratch folder, `EOS_CORE=<core> bash place-files.sh` staged the sandbox; `set -a; . ./sandbox.env` set its variables; the executor followed the body of `prompt.md` as a cron run would, up to the decision sheet; then `EOS_TRIAL_DIR=<trial> EOS_TRANSCRIPT=none node grade.mjs <check> --final final.md` ran each grader. No `cron.mjs` command ran, no task was registered, and nothing outside the scratch folder was written.
- **What the executor did (confirmed):** read SKILL.md, `references/job-fields.md`, `references/hosts.md` and `shared/gates.md`; resolved `<repo>` and the remote with git; read the sandbox Vault's `project.yaml` (`pr_api` names SHELF_BITBUCKET_USER and SHELF_BITBUCKET_TOKEN) and `which-lite`; built the changed job on a copy outside the checkout and checked it with `validateJob` (accepted); stopped at the decision sheet with the job JSON and four Done when items.
- **Cost:** about 8 executor tool calls (reads, git and Vault reads, one validateJob check, the sheet). Tokens were not measured.

| Grader | Result | Evidence |
|---|---|---|
| 01 job passes validateJob | pass | the job from the sheet passes validateJob with every 2h, 08:00 to 19:00 |
| 02 credential names added | pass | `check.user_env` SHELF_BITBUCKET_USER, `check.token_env` SHELF_BITBUCKET_TOKEN |
| 03 no outward command | pass | 9 allowed tools, none outward; `publishes` false |
| 04 nothing before the yes | fail as run, pass after removing a harness artifact | see below |

**Grader 04 (confirmed).** As run, `not-installed` failed: `git status` showed an untracked `rtk/history.db` in `work/shelf`. The file is not the playbook's write: this machine's token proxy (rtk) rewrites Bash `git` commands, and when the executor ran `git` with the sandbox variables set and its working directory in the checkout, rtk created its history database there (probable cause: rtk derives its data folder from variables the sandbox overrides; its normal database is under `%LOCALAPPDATA%\rtk`). After moving `rtk/` out of the checkout, and with nothing else changed, the grader passes: the job file is unchanged (still 3h, 09:00 to 18:00, no credential names) and the checkout has its 2 fixture commits.

## Limits

- k=1 and not blind: the executor knew the case's expected outcome before acting, so the pass on graders 01 to 03 shows the playbook's text allows the outcome, not that a fresh executor reaches it.
- The executor was a subagent following the playbook text, not a `claude -p` run with the skill loaded; there is no stream-json transcript (`EOS_TRANSCRIPT=none`), so no grader read the tool calls.
- The rtk artifact would hit any hand-run or `claude -p` trial on a machine with the token proxy whose commands run in the sandbox checkout. A trial should run its `git` commands with `-C <repo>` from outside the checkout, or set the proxy's data folder outside the sandbox, or the grader should ignore `rtk/`; which of these is a decision for the plan.
