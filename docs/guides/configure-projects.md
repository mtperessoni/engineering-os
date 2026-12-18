# Configure a project

> Load this when you set Engineering OS up on a new machine, add a project or a repository, give a project its credentials, or when `node tools/config-check.mjs` reports a finding. The fields of `project.yaml` are canonical in [project-isolation.md §2](../architecture/project-isolation.md#2-project-registry); this guide is the order to fill them in.

## Contents

- [1. What goes where](#1-what-goes-where)
- [2. Register the project](#2-register-the-project)
- [3. Map the company's accounts](#3-map-the-companys-accounts)
- [4. Give it its credentials](#4-give-it-its-credentials)
- [5. Check](#5-check)
- [6. Later changes](#6-later-changes)

Every example below is fictional: two client companies, Acme and Globex, on `.example` hosts. `<work>` stands for the folder where you keep your checkouts.

## 1. What goes where

A **project** is a product: one or more repositories delivered together, such as a web front end and its BFF. Two repositories of the same product go in one project, so a run, a review and a ticket cover both. An **account context** is a company: the git identity, Claude login and MCP servers you use for its work. Several projects may share one context (two products of the same client); a project belongs to exactly one.

| File | Says | Where | Tracked |
|---|---|---|---|
| `projects/<id>/project.yaml` | what the project is: its repositories and folders, its account context, its tools, and the **names** of its credential variables | the Vault | in the Vault only when the project is cleared for its remote; client projects stay `local-only` |
| `account-map.json` | who you are in each context: git e-mail, Claude login, MCP servers, the remotes and folders that belong to it | `~/.claude/` (or the file `EOS_ACCOUNT_MAP` names) | never: it holds your addresses |
| `secrets.env` | the credential **values** | `~/.config/engineering-os/` | never |

Each fact lives in one of them. `project.yaml` names its context and its variables but never holds an address or a value; the account map never lists a project's tools; the secrets file holds values and nothing else.

## 2. Register the project

1. Choose its id: the name you call the project by, usually its main repository's name, in lower-case letters, digits and dashes, at most 16 characters (`acme-web`). For a confidential or restricted project the id is a client name, so `tools/terms-derive.mjs` registers it, and its variable form (`acme_web`), as terms of that project: they never reach Core, a commit message or a tracked path. Such an id needs at least 6 characters, so it is also found inside a variable name (`ACME_WEB_JIRA_TOKEN`), and must not overlap another project's term. Avoid a generic word (`frontend`): it would become a term too, and every commit that mentions it would be refused. To rename an existing project, close its sessions and run `node tools/vault/rename-project.mjs --from <id> --to <new-id> --dry-run`, then without `--dry-run`.
2. Create `projects/<id>/project.yaml` in the Vault. The Acme web product, a front end and a BFF:

```yaml
id: acme-web
name: "Acme web (front end + BFF)"
account: acme                     # its context in the account map (step 3); none only for fictional repositories
repos:
  fe:  { remote: "bitbucket.example/acme/web", paths: ["<work>/acme/web", "<work>/acme/web-*"] }
  bff: { remote: "bitbucket.example/acme/bff", paths: ["<work>/acme/bff"] }
sensitivity: confidential         # public | internal | confidential | restricted
confidential_terms: [acme, acme-web]
remote: local-only
related: []
egress: [model, "mcp:atlassian", "pr-host:bitbucket-api", "tracker:jira-api"]
bindings:
  tracker: { kind: jira, key: ACME, key_prefix: ACME, site: "https://acme.atlassian.example", user_env: ACME_JIRA_USER, token_env: ACME_JIRA_TOKEN }
  pr_host: bitbucket
  pr_api: { base: "https://api.bitbucket.example/2.0/repositories", user_env: ACME_BITBUCKET_USER, token_env: ACME_BITBUCKET_TOKEN }
```

3. Fill the rest of `bindings` (PR base branches, test, lint and type-check commands per repository) as [project-isolation.md §2](../architecture/project-isolation.md#2-project-registry) and §5 describe. `sensitivity`, `confidential_terms`, `remote` and `egress` are safety fields: they change only with the owner's yes (R-SAFE-01).
4. Refresh the term list the commit hooks read: `node tools/terms-derive.mjs`.
5. Check that a checkout resolves to the project: `node tools/which-lite.mjs --cwd <work>/acme/web` prints `id: acme-web`.

## 3. Map the company's accounts

`~/.claude/account-map.json` holds one context per company. The account guard (`tools/hooks/account-guard.mjs`, whose header is the canonical list of what it blocks) reads it before every commit, push and MCP call.

```json
{
  "contexts": {
    "acme":   { "remotes": ["bitbucket.example/acme/"], "paths": ["<work>/acme/"],
                "gitEmail": "you@acme.example", "claudeAccount": ["you@acme.example", "second@acme.example"],
                "mcpServers": ["atlassian-acme", "claude_ai_ClickUp"] },
    "globex": { "remotes": ["github.example/globex/"], "paths": [],
                "gitEmail": "you@users.noreply.github.example", "claudeAccount": "you@globex.example",
                "mcpServers": ["datadog-globex"] }
  },
  "sharedMcpServers": ["playwright"],
  "forbiddenEverywhere": []
}
```

- `remotes` are prefixes of the company's code-host organisation; `paths` cover folders that have no remote. A repository of the project must fall in its own context, by remote first, then by folder.
- `mcpServers` lists every MCP server logged in with that company's account: local servers by the name `claude mcp list` shows, and claude.ai connectors as `claude_ai_<Name>`, so the check of step 5 finds the server behind each `mcp:` egress. The guard blocks a listed local server outside its context, and leaves an unlisted one free everywhere, so list each one. A claude.ai connector acts as the Claude login, so the guard judges it by the login, not by this list: it runs only in the context whose `claudeAccount` is the session's login, or in a folder outside every context. A server with no account, such as a local browser, goes in `sharedMcpServers`, which only the check of step 5 reads (the guard ignores it).
- `forbiddenEverywhere` holds addresses that must appear in no commit, file or message of any context.
- `claudeAccount`: the Claude login, or a list of logins, that belongs to the context. Any login may run any context; this says whose claude.ai connectors a session carries, and which addresses count as the context's identities when a push is checked.

Two settings outside the map keep the identities apart:

- **Git identity per company.** Give each company its own include in `~/.gitconfig`, by folder or by remote, so every checkout commits as that company:

```ini
[includeIf "gitdir/i:<work>/acme/"]
  path = ~/.gitconfig-acme
[includeIf "hasconfig:remote.*.url:https://bitbucket.example/acme/**"]
  path = ~/.gitconfig-acme
```

  with `[user] email = you@acme.example` in `~/.gitconfig-acme`.
- **Claude login: any.** Any of your Claude logins may run any context, the cockpit's driven sessions included. What a tool sees is the context's: the git identity, the MCP servers listed above and the tracker tokens. Only the claude.ai connectors carry the login, so use them in that login's context. The guard is a hook of the Claude profile: register it in the `settings.json` of every profile (`CLAUDE_CONFIG_DIR`) you run, the cockpit's included, since nothing else judges what a session's tools expose.
- **Connectors off by default, per profile.** When every server your contexts list is a local one, set `"ENABLE_CLAUDEAI_MCP_SERVERS": "false"` in the `env` of each profile's `settings.json`: the account connectors then stop loading into every session, and their cost per call, when the switch applies and how to use a connector again are in [context-loading §6](../architecture/context-loading.md#6-token-efficiency-mechanisms).
- **Shell guard, per profile.** The shared-tree git, force-push and kill-by-name limits ([R-GIT-01](../../rules/core.md), [R-OPS-01](../../rules/core.md)) are held by `tools/hooks/guard.mjs`. A repository you alone rewrite (a profile README kept at one commit, say) can be exempted from the force-push block: list it as `host/owner/repo` in `~/.claude/guard-force-push.json`, `{ "forcePushAllow": ["github.com/<owner>/<repo>"] }` (`EOS_GUARD_CONFIG` names another file). The file is per user and untracked; the match is exact, so a fork or a look-alike name stays blocked, and `--mirror` stays blocked everywhere. The exception holds only when the push is the first command (use `git -C <dir> push`, not `cd <dir> && git push`), with no shell syntax and no option that could change the destination; any other form stays blocked. Only the owner edits the file: adding a repository changes a safety net, so it is the owner's call ([R-SAFE-01](../../rules/core.md)). The same command registers the tier check, `tools/hooks/tier-check.mjs`: when you type a playbook whose main tier is balanced (`/bug-resolution ...`) in a session on a deep-tier model, a one-line note names the mismatch and the recommended model (`/model sonnet`) and the run goes on, nobody is asked ([R-AGT-03](../../rules/index.md#rules-loaded-on-their-trigger)). From the Core main checkout, register them once in each profile: `node tools/hooks/install-hooks.mjs --settings <profile>/settings.json` (default: the profile the shell runs in). `--check` reports a profile that lacks them; a rerun changes nothing.

## 4. Give it its credentials

1. Name each variable `<PROJECT>_<SERVICE>_<FIELD>` in capitals: `ACME_JIRA_TOKEN`, `ACME_BITBUCKET_USER`. `<PROJECT>` is the project's id or a word of its `name` of three letters or more. A name without the project, such as `BITBUCKET_TOKEN`, would be shared by the next project on the same service, with the wrong company's login.
2. Write the names in `project.yaml` (any `*_env` key of `bindings`, as in step 2) and the values in `~/.config/engineering-os/secrets.env`, one `KEY=value` per line; a variable set in the environment wins over the file.

```sh
# Acme web: Jira (tools/tracker-sync) and Bitbucket (tools/pr-sync, the project's cron jobs)
ACME_JIRA_USER=you@acme.example
ACME_JIRA_TOKEN=<an Atlassian API token>
ACME_BITBUCKET_USER=<your Bitbucket username>
ACME_BITBUCKET_TOKEN=<a Bitbucket app password>
```

3. A scheduled job of the project (`/cron`) names the same two Bitbucket variables in its job file, as `check.user_env` and `check.token_env`; a job file never holds a value.

Which tool reads which binding: `tools/tracker-sync` reads `bindings.tracker`, `tools/pr-sync` reads `bindings.pr_api`, and `tools/cron` reads the job's `check`. The two syncs read only the names the project gives. A cron job that names its variables reads only those; a job file written before it named them still reads `BITBUCKET_USER`/`BITBUCKET_TOKEN` or `~/.netrc`, shared by every project, so add the two names when you next change it.

## 5. Check

Run `node tools/config-check.mjs` after any change to the three files. It reads them together, prints no address or value, and exits 1 on a failure. `--project <id>` reports one project's findings, still compared with every other project. It finds the files where steps 2 to 4 put them; to check other copies (a new machine's draft, a test), name them: `--vault <dir>`, `--map <file>`, `--secrets <file>`, and `--claude-config <file>` for the Claude config whose MCP servers it judges (by default `.claude.json` in `CLAUDE_CONFIG_DIR`, else in your home folder).

An `mcp:<tool>` in `egress` is matched to the context's servers by name: a server whose name contains the tool's word, ignoring case and punctuation, counts (`mcp:atlassian` and `atlassian-acme`, `mcp:clickup` and `claude_ai_ClickUp`). Name each server after its tool.

| Finding | Means | Fix |
|---|---|---|
| `account-missing`, `account-unknown` | the project names no context, or one the map lacks | add `account:` to `project.yaml`, or the context to the map |
| `repo-outside` | a repository's remote or folder belongs to another context, or to none, so the guard cannot protect it | fix the remote or folder, the project's `account`, or the context's `remotes`/`paths` |
| `repo-shared` | two projects claim one remote or folder | a repository belongs to one project: merge the projects or drop the claim |
| `credential-shared` | two projects name one variable | rename it per project (step 4) |
| `credential-generic` (warn) | a variable does not name its project | rename it per project (step 4) |
| `credential-unset` (warn) | a named variable is set nowhere | add it to `secrets.env` |
| `mcp-outside` | an `mcp:<tool>` in `egress` has no server of that tool in the context | add the server to the context's `mcpServers`, or drop the tool from `egress` |
| `mcp-shared` | one server is in two contexts | keep it in the context whose account it logs in with |
| `mcp-unmapped` (warn) | a configured server is in no context, usable from every project | add it to its context, or to `sharedMcpServers` when it has no account |
| `git-identity` (warn) | a checkout commits as another identity | fix the `~/.gitconfig` include for its folder (step 3) |

## 6. Later changes

- **Another repository of the same product**: add it under `repos` with its own key and its bindings per key; run the check.
- **Another product of the same company**: a new project with the same `account`, its own id, and its own variable names.
- **Another company**: a new context in the map, its git include and Claude profile, then its projects.
- **A credential rotated**: change the value in `secrets.env` only; nothing else names it.
