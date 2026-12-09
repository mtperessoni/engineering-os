# PR hosts and the scheduler

Read when: a job's `check` reads a PR host, or the owner asks where a job's task or credentials live. These are the system-specific facts of `tools/cron/`, kept out of `SKILL.md`.

## Scheduler

`<cron> install` and `<cron> sync` register each job as a Windows Task Scheduler task that starts the runner `<cron> install` copied into the project; `remove` deletes that task.

## Bitbucket

- `check`: `{ "source": "bitbucket-prs", "repo": "<workspace>/<repo>", "me": "<uuid>", "max": 3, "user_env": "<VAR>", "token_env": "<VAR>" }`. The repo comes from `git remote get-url origin`.
- `user_env` and `token_env` are the variable names of the project's `bindings.pr_api` in its Vault `project.yaml` (Core `docs/guides/configure-projects.md`), so the job never uses another company's login.
- `me` comes from `<cron> whoami --bitbucket <workspace>/<repo> --user-env <VAR> --token-env <VAR>`, plus `--nickname <name>` when the token cannot read the account. It prints the uuid and where it came from; the owner confirms on the decision sheet that it is theirs.
- A job that names no credential variables falls back to `BITBUCKET_USER`/`BITBUCKET_TOKEN` or `~/.netrc`, shared by every project.

## GitHub

- `check`: `{ "source": "github-prs", "repo": "<owner>/<repo>", "me": "<login>", "max": 3 }`.
- The runner lists PRs with `gh`, logged in as the project's account ([R-ACCT-01]), and triages them with the same T1–T7.
- The profile's ask rules on `gh pr comment` and `gh pr review` (`tools/hooks/install-hooks.mjs`) are the ones a publishing job's script goes around.
- The runner denies `gh` merges and approvals, and in draft mode `gh` comments, reviews and API writes; a merged PR is a breach.
