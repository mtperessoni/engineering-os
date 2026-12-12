# Job fields

Read when: you add a job or change one of its fields. Ask the owner only for what the project cannot tell you; `validateJob` (`tools/cron/runner.mjs`) gives the bounds and refuses what the Hard limits of `SKILL.md` name.

- `name`: lower-case letters, digits and dashes (`pr-review`).
- `every`, `from`, `to`, `days`: for example `3h`, `09:00`, `18:00`, `mon-fri`; `to` is included.
- `check` for a PR host: as `references/hosts.md` says.
- `check` for the tracker intake: `{ "source": "tracker-intake", "tracker": "<artifacts>_tracker.yaml", "filters": ["<saved filter or view name>"], "rules": { "pull": { "status": [], "category": ["todo"], "type": [] }, "sensitiveLabels": [] } }`, with no `run`, `allowedTools` or `publishes`: it starts no agent and records each task as pull or skip with its reason code, for the owner to label.
- `run`: `{ "prompt": "/<skill> {id} <its no-post flag>" }` for a skill, or `{ "agent": "<agent>", "prompt": "Review PR {id} ..." }` for an agent; `{id}` is the PR id. With `publishes: true`, drop the no-post flag and allow the skill's post script. Add `cleanup` with the worktrees the skill creates per PR and `drafts` with the output files worth keeping, both relative to `cwd` with `{id}`; a job that names `drafts` counts as reviewed only when it wrote one.
- `cwd`: the job's dedicated worktree, on a branch that has the skill or agent; with none, propose the `git worktree add` command.
- `allowedTools`: what the skill or agent uses, in the harness's permission syntax: its scripts' and git's shell prefixes, file reading, searching and writing, subagents, and the connector tools it calls.
- Defaults: `permissionMode` `acceptEdits` (`plan` for a read-only job), `maxBudgetUsd` 3, `timeoutMin` 30, `publishes` false.
