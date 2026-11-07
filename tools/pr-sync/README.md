# pr-sync: each task's pull requests, from the code host

Plan 015 slice 1. Writes `<Vault>/projects/<project>/tickets/<subject>/remote.yaml`: one line per pull request of the task (state, CI, review decision, times), oldest first, for the cockpit to show a task's stage and who holds it (the stage contract is in [plan 015](../../changes/015-operator-stages/plan.md)).

```
node tools/pr-sync/sync.mjs [--project <id>] [--dry-run]
node --test tools/pr-sync/sync.test.mjs
```

- **Hosts.** GitHub, through `gh pr list --author @me --state all` (the CLI must be signed in). Bitbucket Cloud, through its REST API with the credential the project's `bindings.pr_api` names (`user_env`, `token_env`; `base` must be on `https://api.bitbucket.org/`): every state, newest update first, up to 500 PRs per repository. The API has no "my PRs" filter and the token cannot read the account, so your account is told from the PRs on branches your sessions worked on (the run log's `branches`: at least two PRs and 60 % agreeing); a ticket or branch task then keeps only your PRs, while a `pr-<repo>-<n>` folder keeps that PR whoever wrote it (a review). Without enough evidence every author is kept and the sync prints a note. An open PR's CI comes from its build statuses (FAILED or STOPPED red, INPROGRESS pending, all SUCCESSFUL green). A missing credential or another host is listed as skipped with its reason; nothing is guessed. The tracker's status is not read.
- **Matching.** A PR goes to the subject folder the run log already made for the task (`log.mjs subjectOf`): a ticket key of the project's `key_prefix` in the branch or the title, else `pr-<repo>-<n>`, else `WIP-<branch>`. A PR without such a folder counts as unmatched. The tool never creates a folder.
- **Privacy.** Titles are redacted and cut like the run log's. `projects/*/tickets/` is git-ignored in the Vault, so the file stays on this machine.
- **When it runs.** At every session start, through the run log's SessionStart hook (`log.mjs hook`): `sync.mjs --every 15` runs detached, hidden and silent, at most once per 15 minutes (the last start is `<Vault>/local/pr-sync-last.json`, marked before the sync so sessions opening together start one); a failure goes to `<Vault>/local/pr-sync-errors.log`. By hand any time: `node tools/pr-sync/sync.mjs`.
- **A failing repository** keeps its whole project as it was (no partial facts); after a full read, a `remote.yaml` no PR matches any more is removed.
