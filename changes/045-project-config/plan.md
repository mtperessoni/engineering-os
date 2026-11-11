# Plan 045: one way to configure a project, each company kept apart

Status: slice 1 done; slice 2 built, its renames wait for the projects' sessions to close. Owner's yes, 2026-11-11: "siga em frente com seu plano e implemente tudo o que você acha que é recomendado". Client names stay out of this file (term check): the projects are called by their opaque ids here, and the names the owner chose are in each project's Vault folder.

## Why

Engineering OS must be reusable on any machine and for clients of different companies. A project's configuration is spread over three files that never name each other, and the read-only audit of 2026-11-11 found:

- A project's Vault `project.yaml` says which repositories it holds and which tools it uses; the user-level account map (`~/.claude/account-map.json`, R-ACCT-01) says which git identity, Claude login and MCP servers each company uses. Nothing links a project to its account context.
- Credential variables that name no project: project a reads its PR host through `BITBUCKET_USER` and `BITBUCKET_TOKEN`, and `tools/cron` reads the same two names for every job. A second client on the same host would silently use the first one's token.
- Project b allows an MCP tool in its egress that its account context does not list.
- No guide says how to set up a project on a new machine.
- Projects are called `a`, `b`, `c` in the Vault, in variable names and in the cockpit's data; the owner wants every project called by its name.

## Decisions

- D1. Three files, one job each; no new file. `projects/<id>/project.yaml` in the Vault says what the project is: repositories and folders, its account context, its tools, and the names of its credential variables. The account map says who the owner is in each context (addresses, so never tracked). `~/.config/engineering-os/secrets.env` holds the values. A single file would either put addresses in the Vault or copy facts twice (R-SSOT-01).
- D2. `account: <context>` in `project.yaml` names its context in the account map, or `none` for a project whose repositories are fictional (the eval fixture). A project with repositories needs it once a map exists; one with none may omit it.
- D3. The project chooses its credential variable names, in `project.yaml` (`user_env`, `token_env`, any `*_env` key). The guide's convention is `<PROJECT>_<SERVICE>_<FIELD>`. Every Core tool reads credentials through those names and the shared secrets reader (`tools/lib/secrets.mjs`), never through a fixed name.
- D4. `node tools/config-check.mjs` checks the three files together, read-only, and never prints an address or a value. It fails when a project names no context or an unknown one, a repository's remote or folder is outside its context, two projects claim the same remote or folder, two projects name the same credential variable, or an `mcp:<tool>` in a project's egress has no server of that tool in its context. It warns when a variable is not set, does not name its project, or a checkout's git identity is not its context's. Exit 0 clean, 1 a finding, 2 cannot read. It runs on demand (no hook: owner's preference for lean tooling).
- D5 (safety net, owner's yes 2026-11-11, R-SAFE-01; slice 2). A project's id becomes its name. Ids were opaque (`stores-and-layout.md` rule 1) so that no path, allowlist line or Core file names a client; the term list must then carry that guarantee. The design review (below) showed it needs more than registering the id as a term; slice 2 is re-scoped and waits for the owner.

## Slices

1. Configuration, credentials and guide (this delivery): D1 to D4; `tools/cron` reads the job's project credentials through D3; the account context and project-named variables in each Vault `project.yaml` and the secrets file; the guide `docs/guides/configure-projects.md`, linked from the docs router and the README.
2. Names (D5), owner's yes 2026-11-11 ("implemente o slice 2 também"): a confidential or restricted id of 6 or more characters is a term of its own project, with its variable form; an id that is another project's term is refused. The term check also reads staged paths and, through a new `hooks/commit-msg`, the commit message; the hooks and LC-23 print no project id. `tools/diet` and `tools/baseline` read the work projects from the registry (`tools/lib/projects.mjs`). `tools/vault/rename-project.mjs` renames a project: it refuses while a live session works in the project's folders, holds the Vault lock, never rewrites a run. Then each work project is renamed to its repository name.

Out of scope: moving the account map into the Vault (it holds addresses); the Claude profile per context (memory `account-separation`); the cockpit (plan 046).

## Done when (slice 1)

1. `config-check` has a test per check, proves no address or value is printed, and on today's files reports the missing accounts and the variables that name no project; after the slice's Vault edits it reports no failure except what needs the owner (named in the hand-back).
2. `tools/cron`, `tools/pr-sync` and `tools/tracker-sync` read a project's credentials by the names its `project.yaml` gives, from the environment or the secrets file; their tests pass.
3. A reader configures a fictional project "acme" with its own account context and credentials from the guide alone, and `config-check` passes on it (a subagent that reads only the guide).
4. The tests of every touched tool pass, the full suite against its baseline; the term check passes on the slice's files.

## Design review (2026-11-11, one reviewer, read-only)

Findings that shape slice 2, each probable until checked:
- High: a name in a Core file (this plan, a variable like `<NAME>_JIRA_TOKEN`) is caught only when it is a registered term; terms under 6 characters do not match inside `NAME_JIRA_TOKEN` (`tools/lib/terms.mjs` LONG). Slice 2 must register each id and its variable form, and this plan names no client (fixed).
- High: `tools/diet` and `tools/baseline` hardcode the ids `a`, `b`, `c`; `tools/cron` reads `BITBUCKET_*` directly (fixed in slice 1).
- High: a rename has no live-session detector in the run log; a session still writing to the old folder recreates it without a `project.yaml`, and then `terms-derive` and every hook fail closed. Reuse `tools/alerts/scan.mjs` sessionLive, refuse unless every session of the project is known closed, hold the vault-sync lock.
- Medium: rewriting records by text would change ordinary words and break the sha256 of evidence files (`ledger.mjs validate`); rewrite only structured fields and folder paths.
- Medium: LC-23 and the Core term check read file contents, not paths or commit messages; LC-23's allowlist lines and the hooks' output print project ids, which become terms.
- Medium: `config-check`'s MCP check works on server names, not kinds; a configured server listed in no context is free in every context (account-guard). Slice 1 reports a server listed in no context; a `tool` field per server waits for slice 2.

## Log

- 2026-11-11: plan written after the read-only audit; design review run; slice 1 started.
- 2026-11-11, slice 1 built:
  - New `tools/config-check.mjs` (15 tests), `tools/lib/secrets.mjs` (moved from tracker-sync, now also read by pr-sync), and job-named credentials in `tools/cron` (2 new tests).
  - The guide, linked from the docs router, the README and project-isolation §2.
  - Also in pr-sync, the owner's earlier yes (cockpit sheet item 6, the rest of that sheet went to plan 047): a teammate's PR goes to its own review folder (`placeFor`).
  - Vault: every project names its `account`; project a reads its tracker and PR host through variables named after it, set in the secrets file, and both syncs read them (dry runs: 39 tasks, 72 PRs).
  - The guide was followed by a subagent reading only it: 4 checks behaved as its table says, and 4 gaps were fixed (`--project` compares all projects, the name's words count, flags documented, MCP matching explained).
  - Full suite: 1856 tests, 1850 pass; 1 timing failure in an untouched cockpit test, which passes alone; 4 todo, all known.
  - Left for the owner: project b's ClickUp has no server in its context; two configured MCP servers are in no context.
- 2026-11-11, slice 2 built (owner's yes):
  - Terms: a confidential or restricted id of 6 or more characters, with its `_` form, is a term of its own project. An id that is, holds or sits inside another project's term is refused.
  - Hooks: term-check also reads staged paths, and a new `hooks/commit-msg` reads the message. term-check and LC-23 print no project id and mask paths (`maskTerms`).
  - diet and baseline read the work projects from the registry. The new `tools/vault/rename-project.mjs` has 5 tests.
  - Project b was renamed (97 files, no run). Projects a (227 files) and c (16 files) pass the dry run and wait for their live sessions to close; then the read rule in the a repository's local settings follows.
  - Review: round 1 found 1 High (the message check skipped # lines, which `-F` keeps) and 5 Medium. All were fixed, along with the cheap Lows. Round 2 found no Critical or High.
  - Lows left, each in the safe direction or rare: `relatedRewrite` reads only a one-line flow list; `projects/<id>.` before a full stop is not rewritten; the legacy-root check also refuses `metrics/reports|history/<id>`; the rollback test fails before another project's registry is written; the commit-message check ignores the allowlist and reads `# On branch` in editor commits.
  - Tests: 124 of the touched tools pass. Full suite: 1887 tests, 1880 pass; 2 failures are not this slice's (plan 047's ClickUp key test, then uncommitted; the known cockpit timing test).
