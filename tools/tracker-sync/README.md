# tracker-sync: the owner's tasks, from each project's tracker

Plan 027. Writes `<Vault>/projects/<project>/tickets/_tracker.yaml`: one line per open task assigned to the account of the project's token, for the cockpit to show what is to do next to what is running ([plan 027](../../changes/027-tracker-tasks/plan.md)). No model is involved, and nothing is ever written to the tracker.

```
node tools/tracker-sync/sync.mjs [--project <id>] [--dry-run]
node --test tools/tracker-sync/sync.test.mjs
```

The command exits 1 when a project could not be read.

## Connect a project

All of this is in the project's `project.yaml`, plus two lines in the secrets file, `~/.config/engineering-os/secrets.env`:

```yaml
egress: [..., "tracker:jira-api"]   # a safety field: changes only with the owner's yes (R-SAFE-01)
bindings:
  tracker: { kind: jira, key: <project key>, key_prefix: <prefix>, site: "https://<site>.atlassian.net", user_env: <VAR>, token_env: <VAR> }
```

- `user_env` and `token_env` name the keys, as `KEY=value` lines. The values go only in that file, which sits outside every repository and the Vault and is readable by the owner's Windows user alone, never in chat. The user is the account's email, and the token is an Atlassian API token.
- A scoped token is read through Atlassian's gateway, so add `base: "https://api.atlassian.com/ex/jira/<cloud id>"`. `site` still makes the links.
- The file is read at each run, so a changed token needs no restart. A process variable of the same name wins over the file.

For ClickUp, one key and the workspace's number:

```yaml
egress: [..., "tracker:clickup-api"]   # a safety field: changes only with the owner's yes (R-SAFE-01)
bindings:
  tracker: { kind: clickup, team: <workspace id>, token_env: <VAR> }
```

The token is a personal ClickUp API token. It reads what its owner can read and has no read-only form (probable, not tested live); this tool only sends GET requests. The address is fixed in the code. A task's id is its custom id, else `CU-<id>`, the shape the project's branches carry (plan 027 D5).

The cockpit starts this tool hidden when a list is older than 15 minutes, and its board has a Refresh button (`tools/cockpit/tracker-refresh.mjs`, plan 032).

## What it does

- **Identity.** The token is the person: `assignee = currentUser()`, so no email or account id is configured for the query. `key` limits the search to that Jira project.
- **What it keeps.** Id, title, status, category, priority, type, due, version, parent key, updated and URL. It asks only for those fields and copies them one by one, so no description, comment or person reaches the file. Titles are redacted and cut like the run log's.
- **Category.** `todo`, `doing` or `done` is the tracker's status category, as its workflow defines it. A status name can sit in a category it does not sound like.
- **Where the credential can go.** Only `https` on an Atlassian site or the gateway, or ClickUp's API. Redirects are refused, so they cannot carry it elsewhere.
- **A list is never partial.** The tool proves the identity at `/myself` first, because a search that was not authenticated can answer an empty 200. A repeated page or token, or more than 1,000 tasks, fails the read.
- **A failed read** keeps the last list and records `error` and `failed_at`; `synced` still says when the list is from. A missing credential, a missing egress or a refused address is `not connected: …`, and no call goes out.
- **A kind with no adapter** is listed as skipped, and no file is written.
- **Folders.** The tool never creates a subject folder. `projects/*/tickets/` is git-ignored in the Vault, so the file stays on this machine.
