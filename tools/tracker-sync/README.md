# tracker-sync: the owner's tasks, from each project's tracker

Plan 027. Writes `<Vault>/projects/<project>/tickets/_tracker.yaml`: one line per open task assigned to the account of the project's token, for the cockpit to show what is to do next to what is running ([plan 027](../../changes/027-tracker-tasks/plan.md)). No model is involved, and nothing is ever written to the tracker.

```
node tools/tracker-sync/sync.mjs [--project <id>] [--dry-run] [--json]   # --json: one JSON line, the cockpit's connection test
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

**One company's keys, one company's projects.** Each project names its own keys, named after its company (for example `ACME_JIRA_TOKEN`). A key named by two projects is read only when both are of one work context in the user-level `~/.claude/account-map.json` (R-ACCT-01), matched on their repositories' remotes, then paths. Otherwise neither project is read, and both say which key and why, so one company's token never reads, or shows, another company's tasks. With no map, no key is shared.

The board shows each project's source, its address and its key names (never a value). While a project is not connected, it lists the steps left, each ticked when done (`tools/cockpit/shared/connect.mjs`).

## What it does

- **Identity.** The token is the person: `assignee = currentUser()`, so no email or account id is configured for the query. `key` limits the search to that Jira project.
- **What it keeps.** Id, title, status, category, priority, type, due, version, parent key, updated and URL. For Jira also ([plan 048](../../changes/048-story-cards/plan.md)): whether the task is a subtask, its parent's title, status and category (which come with the `parent` field), and a story's subtask keys (`subtasks`), so the cockpit folds a subtask into its story's card; and `sprint` ([plan 063](../../changes/063-cockpit-v2/plan.md)): its active sprint, else its nearest future one, as `{name, state}` from the site's sprint field (found by its schema), never its goal. It asks only for those fields and copies them one by one, so no description, comment or person reaches the file. Titles are redacted and cut like the run log's. The one exception is `cited` (below), which keeps another assignee's display name, never an e-mail.
- **Whose the other tickets are (`cited`, [plan 043](../../changes/043-work-ownership/plan.md)).** The ticket folders of every project that hold one of this tracker's keys (a Jira key of the project's `key_prefix` or `key`; a ClickUp custom id of the prefix, or a `CU-<id>` from this project's own folders only, since an own id names no company) and that the list lacks are read one by one: Jira `/rest/api/3/issue/<key>?fields=summary,status,assignee`, ClickUp `/task/<id>` (`custom_task_ids` for a custom id). Each keeps id, title, status, category, URL, `assignee: me | other | none` against the token's own account, and `owner`, the other assignee's display name. So a ticket of yours that went to Done stays yours, and someone else's ticket you worked on says whose it is. At most 40 reads per project and sync, never read first, then the longest unread (`read` is the last try); a done ticket already held is not read again. One that cannot be read keeps what the file had, or stays as an id with no assignee, so it never holds the budget. A ClickUp task of another workspace is never kept. A failure here, the identity included, never fails the list.
- **What the tasks can be filtered by (`facets`).** Each tracker says it, so no company's fields are written in Core. Jira's list comes from the site's own field list (`/rest/api/3/field`). It holds the fix versions first, then the sprint, status, type, priority, labels, components, affected versions and parent, then every custom select, multi-select, cascade, version or labels field, under the site's own names. ClickUp's list is the list, folder, tags, status and priority, plus every drop-down or labels custom field, named by its own options. Only names an admin made are kept, never a person, a date, a number or free text. The file declares the facets the owner's tasks hold a value of, and each task carries its values. `bindings.tracker.facets: [<label or key>, …]` picks and orders them for one project, and a picked field is always read, however many fields the site has.
- **The company's saved filters (`filters`).** For Jira, these are the quick filters of `bindings.tracker.board: <number>`, else the token account's favourite filters. Each runs as "the owner's open tasks AND (its query)". For ClickUp, they are the workspace-level views (a view saved on a space, folder or list is not read yet). A view that lists no tasks (a doc, chat or form) is skipped, and one longer than the pages allowed is dropped and said, never kept short. The file keeps each one as a name and the ids of the owner's tasks in it, never its query. A field list, filter or view that fails is dropped and said in `filter_error`, and the list of tasks never depends on one.
- **The board's columns (`columns`, [plan 063](../../changes/063-cockpit-v2/plan.md)).** With `bindings.tracker.columns_board: <number>`, that Jira board's own columns in its order (`/rest/agile/1.0/board/<n>/configuration`), each with the names of the statuses it holds (`/rest/api/3/project/<key>/statuses`), so the cockpit's v2 board draws the columns the team sees. It is its own key, so it never changes the quick filters `board` picks. For ClickUp, `bindings.tracker.columns_list: <number>` gives that list's statuses (`/list/<n>`) in their order, one column each. No key, no columns. A failure leaves none and says why in `columns_error`; a failed list keeps the last columns.
- **On the board** (`tools/cockpit/shared/filters.mjs`, `web/js/ui/taskfilters.js`), each project has its own Filters group, built from its own file. A pick narrows that project's cards only, and a pick its source no longer has is dropped.
- **Category.** `todo`, `doing` or `done` is the tracker's status category, as its workflow defines it. A status name can sit in a category it does not sound like.
- **Where the credential can go.** Only `https` on an Atlassian site or the gateway, or ClickUp's API. Redirects are refused, so they cannot carry it elsewhere.
- **A list is never partial.** The tool proves the identity at `/myself` first, because a search that was not authenticated can answer an empty 200. A repeated page or token, or more than 1,000 tasks, fails the read.
- **A failed read** keeps the last list and records `error` and `failed_at`; `synced` still says when the list is from. A missing credential, a missing egress or a refused address is `not connected: …`, and no call goes out.
- **A kind with no adapter** is listed as skipped, and no file is written.
- **Folders.** The tool never creates a subject folder. `projects/*/tickets/` is git-ignored in the Vault, so the file stays on this machine.
