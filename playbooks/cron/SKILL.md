---
name: cron
description: >-
  Use when the owner asks to schedule, list, pause, resume, remove or run now a recurring job of this project, such as a PR review every few hours ("/cron add", "agenda um review de PR de 3 em 3 horas"). Do not use when the ask is a one-off run, a /loop or a cloud /schedule routine.
compatibility: "Windows Task Scheduler, Node and git; for GitHub `gh` logged in; the project's Bitbucket credentials, by the variable names its project.yaml gives, as user variables or in the Engineering OS secrets file."
metadata:
  eos-kind: "playbook"
  eos-version: "0.1.3"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plan 021 (2026-11-08): the owner asked for recurring PR reviews per project (scan Bitbucket, skip PRs that are theirs or still have open comments of theirs), easy to register, visible in the cockpit, and running without Engineering OS."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-08"
---

# cron

This playbook ignores `--hyper` (`shared/hyper.md` §1): a job runs without the owner, so its sheet waits for the owner. Say so in one line and run as usual.

Register and manage the scheduled jobs of the project this session was opened in. Below, `<cron>` is `node "$EOS_CORE/tools/cron/cron.mjs"` and `<repo>` is the project's main checkout: the parent of `git rev-parse --path-format=absolute --git-common-dir`. How a start works (window re-check, lock, triage T1–T7, draft guard, records) is in Core's `changes/021-project-crons/plan.md`; read it only when the owner asks why a PR was or was not reviewed.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| All | the job on its decision sheet, the registered task | the owner's yes on the sheet | `shared/run-contract.md §5` (start) |

## S0 Start

Read `shared/run-contract.md` first, only its §5, for its gates and outward-action rule. This playbook keeps no run folder: the job file, state and run records live in the project, and the sheet is in chat. It never posts, approves or sends anything out ([R-OUT-01]).

## Manage

| Owner asks | Run |
|---|---|
| list | `<cron> list` (every project's jobs, next start, status) |
| check now, without reviewing | `<cron> check --repo <repo> --job <name>` (each open PR, or each tracker task, with its reason) |
| pause, resume, remove, run now | `<cron> <action> --repo <repo> --job <name>`, the action being `pause`, `resume`, `remove` or `run-now` |
| change a job | edit `<repo>/.claude/crons/<name>.json`, then `<cron> sync --repo <repo> --job <name>` |

`remove` deletes the task only; the job file, state and run records stay until the owner asks to delete them. Each start's record is `<repo>/.claude/crons/runs/<name>/<started>.json`; the cockpit shows them at `#/crons`.

## Add

1. Work out each field, asking the owner only for what the project cannot tell you:
   - `name`: lower-case letters, digits and dashes (`pr-review`).
   - `every`, `from`, `to`, `days`: for example `3h`, `09:00`, `18:00`, `mon-fri`; `to` is included.
   - `check`: `{ "source": "bitbucket-prs", "repo": "<workspace>/<repo>", "me": "<uuid>", "max": 3, "user_env": "<VAR>", "token_env": "<VAR>" }`. The repo comes from `git remote get-url origin`; `user_env` and `token_env` are the variable names of the project's `bindings.pr_api` in its Vault `project.yaml` (Core `docs/guides/configure-projects.md`), so the job never uses another company's login; `me` from `<cron> whoami --bitbucket <workspace>/<repo> --user-env <VAR> --token-env <VAR>` (add `--nickname <name>` when the token cannot read the account); it prints the uuid and where it came from, and the owner confirms it is theirs on the decision sheet. When `sync` says the task belongs to another repository, rename the job.
   - `check` for a GitHub project: `{ "source": "github-prs", "repo": "<owner>/<repo>", "me": "<login>", "max": 3 }`; the runner lists PRs with `gh` (logged in as the project's account, R-ACCT-01) and triages them with the same T1–T7. The runner also denies `gh` merges and approvals, and in draft mode `gh` comments, reviews and API writes; a merged PR is a breach.
   - `check` for the tracker intake: `{ "source": "tracker-intake", "tracker": "<Vault>/projects/<id>/tickets/_tracker.yaml", "filters": ["<saved filter or view name>"], "rules": { "pull": { "status": [], "category": ["todo"], "type": [] }, "sensitiveLabels": [] } }`, with no `run`, `allowedTools` or `publishes`. It starts no Claude and holds no lock: each start only records every task as pull or skip with a reason code (I0 pull; I1 outside the filters, I2 someone else's, I3 blocked, I4 epic, I5 open PR, I6 open run, I7 failed twice on this ticket version, I8 sensitive label, I9 outside the pull rules) for the owner to label (plan 058 slice 4a).
   - `run`: `{ "prompt": "/<skill> {id} <its no-post flag>" }` for a skill, or `{ "agent": "<agent>", "prompt": "Review PR {id} ..." }` for an agent. `{id}` is the PR id. Add `cleanup` with the worktrees the skill creates per PR and `drafts` with the output files worth keeping, both relative to `cwd` with `{id}`.
   - `cwd`: a worktree dedicated to the job, on a branch that has the skill or agent, so the owner's checkout is never touched. When there is none, propose the `git worktree add` command and let the owner decide.
   - `allowedTools`: read the skill or agent and list exactly what it uses, in the harness's permission syntax: the shell command prefixes of its scripts and git, file reading, searching and writing, subagents, and the connector tools it calls. Never every shell command.
   - `permissionMode` `acceptEdits` (`plan` for a read-only job), `maxBudgetUsd` 3, `timeoutMin` 30 (`max × timeoutMin` at most 110), `publishes` false.
2. Show the job as the decision sheet (R-SCOPE-01): the JSON, when it starts, what each PR run may do, and "Done when:" the task is registered, `check` lists the open PRs with their reasons, `list` shows the next start.
3. On the owner's yes: `<cron> install --repo <repo>`, write `<repo>/.claude/crons/<name>.json`, `<cron> sync --repo <repo> --job <name>`, `<cron> check --repo <repo> --job <name>`, `<cron> list`. `sync` refuses an invalid job and says why: fix the field, never the validator.
4. Hand back the task path, the next start, the `check` output and where to watch it (`#/crons`). The first starts run in draft mode; read their records with the owner before any change of mode. The runner also allows the `rtk …` rewrite of each shell rule, so list commands as you would type them.

## Rules

- A job never approves, requests changes or merges. It posts comments only when the owner sets `publishes: true` on the decision sheet ([R-OUT-01], plan 021 D1): then drop the skill's no-post flag from `run.prompt` and allow its post script; a job that names `drafts` counts as reviewed only when it wrote one.
- No secret in a job file: it names the project's credential variables, whose values stay in the owner's user variables or the secrets file. A job that names none falls back to `BITBUCKET_USER`/`BITBUCKET_TOKEN` or `~/.netrc`, shared by every project: add the two names when you change such a job.
- Register jobs only for the repository this session was opened in (R-PROJ-01).
- A start that found nothing to review starts no Claude; do not add a job that reviews on every start.
