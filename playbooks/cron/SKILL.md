---
name: cron
description: >-
  Use when the owner asks to schedule, list, pause, resume, remove or run now a recurring job of this project: "/cron add", "agenda um review de 3 em 3 horas"; shows in the cockpit. Do not use when it is a one-off run or a cloud routine; use /loop or /schedule.
compatibility: "Needs Node, git and the machine's task scheduler, which tools/cron drives; the PR host's CLI login or credentials, as references/hosts.md says."
metadata:
  eos-kind: "playbook"
  eos-version: "0.3.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plans 021 (recurring PR reviews per project), 078 (outcome contract), 085 (target shape)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-08"
---

# cron

**Goal.** The scheduled jobs of this session's project ([R-PROJ-01]) are registered, visible at the cockpit's `#/crons`, and do only what the owner approved on their sheet, because a job runs unattended with nobody to answer a question or stop a wrong action.

Below, `<cron>` is `node "$EOS_CORE/tools/cron/cron.mjs"` and `<repo>` is the project's main checkout: the parent of `git rev-parse --path-format=absolute --git-common-dir`.

## Done when

- **Add or change.** The job file is at `<repo>/.claude/crons/<name>.json`; `<cron> sync` accepted it and registered its task; `<cron> check` lists each open PR (or tracker task) with its reason; `<cron> list` shows the next start. The hand-back gives the task path, the next start, the `check` output and `#/crons`.
- **Pause, resume, remove, run now.** `<cron> list` shows the job in its new state, or the start's record is under `<repo>/.claude/crons/runs/<name>/`.

## Hard limits

- This session sends nothing out. A job posts comments only when its file sets `publishes: true`, chosen by the owner on its sheet (the scheduled-job exception of R-OUT-01, `rules/index.md`); no job approves, requests changes or merges. A publishing job posts through a script its `allowedTools` names, because the profile's R-OUT-01 ask rules on the host's comment and review commands (`references/hosts.md`) outrank its allow list and an unattended run has nobody to answer it. The runner denies those in every headless run, and posting too while `publishes` is false (`GUARD` and its host twins in `tools/cron/runner.mjs`).
- No secret in a job file, because it lives in the project: `validateJob` refuses one; the file names the credential variables, whose values stay in the owner's user variables or the Engineering OS secrets file.
- `allowedTools` lists exactly what the job's skill or agent uses, because the job runs unattended: `validateJob` refuses an empty list, a bare `*` and a shell tool with no scoped command.
- When `sync` refuses a job, fix the job's field, never the validator ([R-SAFE-01]).
- A job's `cwd` is a worktree dedicated to it, never the owner's checkout, because each start fast-forwards its tree. Prose only.

## Gotchas

- The first starts run in draft mode: read their records with the owner before any change of mode. (plan 021)
- A start that found nothing to review starts no agent; a job that reviews on every start defeats the triage and pays for a review each time. (plan 021)
- When you change a job that names no credential variables, add the project's names: the fallback is shared by every project. (origin not recorded)
- On a machine with the token proxy ([R-TOOL-01]), the runner also allows the proxy's rewrite of each shell rule, so list commands as you would type them. (run 2026-11-09)

## Stops

- **Go-ahead.** The job as the decision sheet ([R-SCOPE-01]): its JSON, when it starts, what each run may do, and the Done when items. It ignores `--hyper` (`shared/hyper.md` §1): the job runs without the owner, so its sheet waits.
- Ask at once when only the owner can give a field: that the account `me` names is theirs, a dedicated worktree when none exists, a change of mode.

## Add

The sheet comes before anything is installed, because the owner approves what runs unattended:

1. Work out each field, asking the owner only for what the project cannot tell you:
   - `name`: lower-case letters, digits and dashes (`pr-review`).
   - `every`, `from`, `to`, `days`: for example `3h`, `09:00`, `18:00`, `mon-fri`; `to` is included.
   - `check` for a PR host: as `references/hosts.md` says.
   - `check` for the tracker intake: `{ "source": "tracker-intake", "tracker": "<artifacts>_tracker.yaml", "filters": ["<saved filter or view name>"], "rules": { "pull": { "status": [], "category": ["todo"], "type": [] }, "sensitiveLabels": [] } }`, with no `run`, `allowedTools` or `publishes`: it starts no agent and records each task as pull or skip with its reason code, for the owner to label.
   - `run`: `{ "prompt": "/<skill> {id} <its no-post flag>" }` for a skill, or `{ "agent": "<agent>", "prompt": "Review PR {id} ..." }` for an agent; `{id}` is the PR id. With `publishes: true`, drop the no-post flag and allow the skill's post script. Add `cleanup` with the worktrees the skill creates per PR and `drafts` with the output files worth keeping, both relative to `cwd` with `{id}`; a job that names `drafts` counts as reviewed only when it wrote one.
   - `cwd`: the job's dedicated worktree, on a branch that has the skill or agent; with none, propose the `git worktree add` command.
   - `allowedTools`: what the skill or agent uses, in the harness's permission syntax: its scripts' and git's shell prefixes, file reading, searching and writing, subagents, and the connector tools it calls.
   - Defaults: `permissionMode` `acceptEdits` (`plan` for a read-only job), `maxBudgetUsd` 3, `timeoutMin` 30, `publishes` false; `validateJob` gives the bounds.
2. The decision sheet (Stops).
3. On the owner's yes: `<cron> install --repo <repo>`, write the job file, then `<cron> sync`, `<cron> check` and `<cron> list` for it.

## Manage

| Owner asks | Run |
|---|---|
| list | `<cron> list` (every project's jobs, next start, status) |
| check now, without reviewing | `<cron> check --repo <repo> --job <name>` |
| pause, resume, remove, run now | `<cron> <action> --repo <repo> --job <name>`, the action being `pause`, `resume`, `remove` or `run-now` |
| change a job | edit `<repo>/.claude/crons/<name>.json`, then `<cron> sync --repo <repo> --job <name>` |

`remove` deletes the task only; the job file, state and run records stay until the owner asks to delete them.

## Know-how

- Read `shared/gates.md` when the run starts.
- Read `references/hosts.md` when a job's `check` names a PR host, when you set its credential variables, or before allowing a host's comment or review command.
- Read the header of `tools/cron/runner.mjs` when the owner asks why a PR was or was not reviewed: it holds how a start works (window re-check, lock, triage T1 to T7, draft guard, records).

## Example

The owner asks for a PR review every 3 hours that posts its comments. The sheet shows `publishes: true`, the skill's post script in `allowedTools`, and no shell `*`; it does not add the host's comment command to `allowedTools`, since the runner denies it in a headless run and an unattended job has nobody to answer the ask rule. The first starts still run in draft mode, and their records are read with the owner before the mode changes (Gotchas).
