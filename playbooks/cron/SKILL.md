---
name: cron
description: >-
  Use when the owner asks to schedule, list, pause, resume, remove or run now a recurring job of this project, such as a PR review every few hours ("/cron add", "agenda um review de PR de 3 em 3 horas"). Do not use when the ask is a one-off run, a /loop or a cloud /schedule routine.
compatibility: "Needs Node, git and the machine's task scheduler, which tools/cron drives; the PR host's CLI login or credentials, as references/hosts.md says."
metadata:
  eos-kind: "playbook"
  eos-version: "0.2.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plan 021 (2026-11-08): the owner asked for recurring PR reviews per project (scan the PR host, skip PRs that are theirs or still have open comments of theirs), easy to register, visible in the cockpit, and running without Engineering OS. Plan 078 slice 2 (2026-12-09): an outcome contract."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-08"
---

# cron

Register and manage the scheduled jobs of the project this session was opened in ([R-PROJ-01]), so recurring work (a PR review every few hours, a tracker intake) runs without the owner and without an Engineering OS session, and shows in the cockpit at `#/crons`. How a start works (window re-check, lock, triage T1–T7, draft guard, records) is in the header of `tools/cron/runner.mjs`; read it when the owner asks why a PR was or was not reviewed. The PR host and the scheduler specifics are in `references/hosts.md`, read when a job's `check` names a PR host.

Below, `<cron>` is `node "$EOS_CORE/tools/cron/cron.mjs"` and `<repo>` is the project's main checkout: the parent of `git rev-parse --path-format=absolute --git-common-dir`.

## Done when

- **Add or change.** The job file is at `<repo>/.claude/crons/<name>.json`; `<cron> sync` accepted it and registered its task; `<cron> check` lists each open PR (or tracker task) with its reason; `<cron> list` shows the next start. The hand-back gives the task path, the next start, the `check` output and where to watch it (`#/crons`).
- **Pause, resume, remove, run now.** `<cron> list` shows the job in its new state, or the start's record is under `<repo>/.claude/crons/runs/<name>/`.

## Hard limits

- This session sends nothing out. A job posts comments only when its file sets `publishes: true`, which the owner chose on its decision sheet: the R-OUT-01 exception for scheduled jobs in `rules/index.md`. No job approves, requests changes or merges. The runner denies those in every headless run, and posting as well while `publishes` is false (`GUARD` and its host twins in `tools/cron/runner.mjs`).
- No secret in a job file, because it lives in the project: `validateJob` refuses one, so the file names the credential variables and their values stay in the owner's user variables or the Engineering OS secrets file.
- `allowedTools` lists exactly what the job's skill or agent uses, never every shell command, because the job runs unattended. `validateJob` refuses an empty list; a wildcard is prose only; slice 4 of plan 078 adds that refusal to `validateJob`.
- When `sync` refuses a job, fix the job's field, never the validator, because the validator is a safety net ([R-SAFE-01]).
- A job's `cwd` is a worktree dedicated to it, never the owner's checkout, because each start fast-forwards its tree. Prose only.

## Gotchas

- The first starts run in draft mode: read their records with the owner before any change of mode (plan 021, D2).
- A start that found nothing to review starts no agent; a job that reviews on every start defeats the triage and pays for a review each time (plan 021).
- When `sync` says the task belongs to another repository, another project registered the same job name: rename the job (origin not recorded).
- A job that names no credential variables falls back to machine-wide credentials every project shares: add the project's two names when you change such a job (origin not recorded; `references/hosts.md`).
- On a machine with the token proxy ([R-TOOL-01]), the runner also allows the proxy's rewrite of each shell rule, so list commands as you would type them.

## Stops

- **Go-ahead.** The job as the decision sheet ([R-SCOPE-01]): its JSON, when it starts, what each run may do, and the Done when items. This playbook ignores `--hyper` (`shared/hyper.md` §1): a job runs without the owner, so its sheet waits for the owner.
- Ask at once when only the owner can give a field: that the account `me` names is theirs, a dedicated worktree when none exists, a change of mode.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| All | the job on its decision sheet, the registered task | the owner's yes on the sheet | `shared/gates.md` (start) |

## Manage

| Owner asks | Run |
|---|---|
| list | `<cron> list` (every project's jobs, next start, status) |
| check now, without reviewing | `<cron> check --repo <repo> --job <name>` (each open PR, or each tracker task, with its reason) |
| pause, resume, remove, run now | `<cron> <action> --repo <repo> --job <name>`, the action being `pause`, `resume`, `remove` or `run-now` |
| change a job | edit `<repo>/.claude/crons/<name>.json`, then `<cron> sync --repo <repo> --job <name>` |

`remove` deletes the task only; the job file, state and run records stay until the owner asks to delete them.

## Add

1. Work out each field, asking the owner only for what the project cannot tell you:
   - `name`: lower-case letters, digits and dashes (`pr-review`).
   - `every`, `from`, `to`, `days`: for example `3h`, `09:00`, `18:00`, `mon-fri`; `to` is included.
   - `check` for a PR host: its shape and how `me` is found are in `references/hosts.md`.
   - `check` for the tracker intake: `{ "source": "tracker-intake", "tracker": "<artifacts>_tracker.yaml", "filters": ["<saved filter or view name>"], "rules": { "pull": { "status": [], "category": ["todo"], "type": [] }, "sensitiveLabels": [] } }`, with no `run`, `allowedTools` or `publishes`: it starts no agent and only records each task as pull or skip with its reason code, for the owner to label (plan 058 slice 4a).
   - `run`: `{ "prompt": "/<skill> {id} <its no-post flag>" }` for a skill, or `{ "agent": "<agent>", "prompt": "Review PR {id} ..." }` for an agent; `{id}` is the PR id. With `publishes: true`, drop the no-post flag and allow the skill's post script. Add `cleanup` with the worktrees the skill creates per PR and `drafts` with the output files worth keeping, both relative to `cwd` with `{id}`; a job that names `drafts` counts as reviewed only when it wrote one.
   - `cwd`: the job's dedicated worktree, on a branch that has the skill or agent; when there is none, propose the `git worktree add` command.
   - `allowedTools`: read the skill or agent and list what it uses, in the harness's permission syntax: the shell command prefixes of its scripts and git, file reading, searching and writing, subagents, and the connector tools it calls.
   - Defaults: `permissionMode` `acceptEdits` (`plan` for a read-only job), `maxBudgetUsd` 3, `timeoutMin` 30, `publishes` false; `validateJob` gives the bounds.
2. The decision sheet (Stops).
3. On the owner's yes: `<cron> install --repo <repo>`, write the job file, then `<cron> sync`, `<cron> check` and `<cron> list` for it.
