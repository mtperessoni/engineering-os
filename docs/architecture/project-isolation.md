# Project context and knowledge isolation

> Load this when you need to know which knowledge a task may see, when you register a project or organise its learnings, or when you need another project's knowledge. The capture and promotion process itself is canonical in [knowledge-lifecycle.md](knowledge-lifecycle.md).

## 1. Scopes

| Scope | What | Where | Loaded |
|---|---|---|---|
| **Global** | Generic engineering and AI knowledge, with no client information | Core `knowledge/` | L4 search, always in scope |
| **Personal** | Second brain: your research, references and notes | Vault `knowledge/` | L4 search, always in scope |
| **Project (team)** | The team's architecture, conventions, ADRs and runbooks | Project repo `docs/` and the team bootstrap | L0-team + L4 search, only inside that project |
| **Project (personal)** | Your overlay: working context, operational maps, learnings, gotchas, where credentials live (never their values) | Vault `projects/<id>/` | `context.md` at the first task; maps at the steps that need them; learnings by L4 search; only inside that project |
| **Agent memory** | Calibration a role needs across runs, e.g. reviewer false positives already explained | Knowledge entries tagged `agent:<role>` in the scope where they were learned; the agent profile's first step searches for them | No separate store |
| **Session state** | Plan, progress, handoffs and evidence of one delivery | Vault `projects/<project-id>/tickets/<subject>/runs/<playbook>-r<N>/`; only a size-L plan lives in the project's `changes/` | Only by its own run |

So "memory" is not a separate store ([taxonomy.md](taxonomy.md)). Persistent memory is a knowledge entry with a scope and a status; session memory is run state.

## 2. Project registry
Each project has `vault:projects/<id>/project.yaml` (fictional example):

```yaml
id: acme-web                       # the repository name; a confidential id is a term of its own project (plan 045)
name: ACME web product
account: acme                      # its context in the user-level account map, or none (fictional repositories); plan 045
repos:                             # one product, one or more repositories, each with a key
  fe:  { remote: "git.example.com/acme/acme-web" }   # resolved by remote, worktrees included; no machine path
  bff: { remote: "git.example.com/acme/acme-bff" }   # legacy `paths:` globs are optional
profiles: [core, web-frontend, query-client, service-backend]
stack: [ui-framework, language, monorepo-tool, query-client, runtime]
sensitivity: confidential          # public | internal | confidential | restricted
confidential_terms: [acme, acme-web]   # scanned before anything leaves the project
remote: allowed                    # allowed | local-only; restricted is always local-only (stores-and-layout, Vault remote)
related: [acme-admin]              # another product: reads allowed without asking, still logged; never edits
egress: [model, "mcp:tracker"]   # external destinations this project accepts (security-and-privacy §1); mcp:<tool> names a server of its account context
team_docs: ["docs/", "CLAUDE.md", ".claude/rules/"]
bindings:                          # parameters components read at the step that needs them (§5)
  pr_base: { fe: main, bff: release }   # a binding may be keyed by repository
  pr_host: <host>
  tracker: { kind: <tracker>, key: ACME, user_env: ACME_TRACKER_USER, token_env: ACME_TRACKER_TOKEN, columns_board: 12 }   # variable names only; values in the secrets file; columns_board: the tracker board whose columns the cockpit's v2 board draws (plan 063)
  launch:                          # where a cockpit v2 play starts (plan 063): the repository each task type belongs to, else default_repo
    default_repo: fe
    types: { fe: ["FE Task"], bff: ["BE Task"] }
  test_cmd: { fe: "<runner> <path>", bff: "<runner> -- <path>" }
  full_suite: { fe: "ci:<check>", bff: "<runner> --all" }   # ci:<check>[,<check>] (opt-in, plan 085 D2): the named CI checks SUCCESS on a PR already at the shipping SHA are the full-suite proof (shared/workspace.md, Check commands); else a local run
overrides:                         # default rules this project replaces, each with its reason (§5)
  R-LANG-01: "the team writes its docs in Portuguese; artifacts in this repository follow the team"
  R-AGT-01: { width: 3, reason: "a machine that runs three agents at once" }   # parallel subagents (plan 085 D5, tools/run-state/width.mjs); heavy test work stays one at a time
```

A project is a **product**: one or more repositories delivered together, such as a front end and its BFF, which share one run, one review over the combined diff and one overlay. An agent edits only the repositories of the active project; `related` grants reads of another product, never edits. How to set a project up on a machine, with its account context and credentials, step by step: [configure-projects.md](../guides/configure-projects.md).

`eos which` resolves the **repository being edited** to a project ID, not the IDE workspace. It matches the normalised remote URL and the git common directory first and the path globs second, and a repository that matches nothing is unregistered: its writes go to the git-ignored `inbox/unregistered/` ([stores-and-layout](stores-and-layout.md#vault-remote-and-the-project-boundary) rule 3). In the history, nearly all sessions that edited one client repository were opened from a multi-root workspace whose first folder was another project. They loaded that project's instructions and memory: about 67.6k first-turn tokens (Vault os-plan/research/historical-pattern-analysis.md §5). A hook cannot unload what the harness already loaded. So the SessionStart hook prints `Active project: <id>` for the session's folder and its scope directories, and warns when the workspace holds other registered projects. The hook cannot know which file a task will edit, so the edit-time check is the bootstrap's project rule: when a task would edit a repository of another project, the agent edits nothing there and asks to reopen the session in the right repository (LL-09). Unregistered directories run with global and personal scope only.

### Operational maps (the costliest missing context)
Re-establishing test users, properties, permissions, feature-flag names, base branches and canonical screens cost 28 prompts in 6 sessions, although part of that was already in memory (Vault os-plan/research/historical-pattern-analysis.md §5). Every registered project therefore has two short, required overlay files. The playbook steps that need them (intake, reproduction, delivery) load them; they never load at session start.

| File | Holds |
|---|---|
| `environment.md` | Environments and URLs; test identities and roles **by env-var name only**; properties, tenants or shards to use; permissions per role; feature flags with their names and criteria; test data recipes; where logs can be read (or "logs unavailable → claims stay probable") |
| `conventions.md` | Ticket anatomy; commit and PR rules; canonical screens and components to model new UI on; local toolchain gotchas. Values a component reads (base branch per repo, PR host, tracker, test and lint commands) are `bindings:` in `project.yaml` and are not repeated here; the PR host's generic API traps are Core knowledge, not project facts |

Both follow [../standards/knowledge-entry.md](../standards/knowledge-entry.md) §2 for provenance and review dates. Facts the team should own are proposed to the project repo.

The rest of a project's space: context in Vault `context.md`; architecture, stack and decisions in the team repo `docs/` (canonical); learnings and workarounds in Vault `learnings/<topic>/`; branches, PR host, tracker and commands in `project.yaml` `bindings:`; method deltas in Vault `extensions/` (or team rules and skills); client-derived eval cases in Vault `evals/`.

## 3. Organising by topic without deep trees
- **One browsing axis becomes folders; every other axis is frontmatter.** Project learnings live at `learnings/<topic>/<entry>.md`, with topics from `_topics.yaml` (e.g. `query-cache`, `timezones`, `ci`). Domain, technology, tool, kind, applicability and origin are frontmatter facets ([../standards/knowledge-entry.md](../standards/knowledge-entry.md) §2), and searches can filter on them.
- The same topic may exist in several projects (`vault:projects/a/learnings/query-cache/`, `vault:projects/b/learnings/query-cache/`) without mixing: the path carries the project, and the entry carries `project:`.
- The generic version of a lesson lives once in Core `knowledge/<domain>/<topic>/`, after promotion.

## 4. Isolation and sharing
Searches stay inside the scope directories printed at session start. A cross-project read happens only on the owner's request, naming the project and the reason, logged in run state (R-PROJ-01); a `related` project needs no prompt but is still logged. Sharing goes only through the promotion pipeline ([knowledge-lifecycle.md §4](knowledge-lifecycle.md#4-promotion-project--global)): a global entry requires `not_applies_when`, and `restricted` projects never promote. Evals LL-03 and LL-09 check isolation.

## 5. When projects differ — the variance model
The same skill or rule often has to behave differently from one project to the next. Every difference is one of five kinds, and each kind has exactly one mechanism, so a variant never becomes a fork ([ssot.md §2](ssot.md#2-referencing-without-duplication)).

| Kind | Example | Mechanism | Lives in |
|---|---|---|---|
| **Fact** | Test identities, URLs, feature flags, the tenant or shard to use | Operational maps, read by the step that needs them | `projects/<id>/environment.md`, `conventions.md` |
| **Parameter** | The front end merges into `main`, its BFF into `release`; the test command differs per repository | `bindings:` in `project.yaml`, optionally keyed by repository (`pr_base: {fe: main, bff: release}`). A component names the keys it reads in `metadata.eos-bindings` and loads each with `binding:<key>`; a missing key stops the step with a question (X-INFO), never a guess, and LC-22 checks the keys at lint time | `project.yaml` |
| **Method delta** | A project forbids default exports; a project-specific review lens | An extension point (EP-…) in the Core component, such as "at S2.3, load the project's extension if one is declared". The project supplies only the delta | The team repository (team rules and skills), or `projects/<id>/extensions/<component>/<EP>.md`; the review lenses of `code-review` are this kind (`projects/<id>/review-lenses/`) |
| **Exclusive method** | A release-notes procedure that only one project has | A project skill, installed only by that project's profile | The team repository, or `projects/<id>/skills/` |
| **Adapter** | The procedure for one PR host or tracker, the browser tool, the e2e kit template, the scheduler, the cockpit | A Core file that implements one external system's protocol by design may name that system; every other Core file, test and tool names no vendor, tool, framework, language ecosystem or machine, and a project or machine fact goes in the Vault as a fact or parameter. The adapter paths are globs in `ADAPTER_GLOBS` of `tools/doc-audit/check.mjs` (a file whose purpose is the protocol: a host or tracker procedure, the browser method, the e2e kit, the scheduler, the cockpit, the harness settings writer, the machine-configuration auditor that names the tools it audits, the runner-output fixtures and the tests whose subject is one of these adapter files, each listed with its reason in the comments of the list), `RECORD_GLOBS` lists dated records (a decision, a piece of research, the dated phase plans of the roadmap, a plan and its log: what was chosen at the time) and machine records (`rules/index.md` documents the permission rules written for this machine; `docs/architecture/security-rule-of-two.md` tabulates the exact permission patterns the settings writer ships, so it must name the commands they match; neither is rule text, and `docs/standards/` and `docs/architecture/` otherwise are in neither list), and the machine-local term list's `allow` rows add to both; the doc-audit term check reads documents, agents, rules, tools and tests, reports a vendor word outside them at info level and fails nothing. A classifier or heuristic that merely recognises external commands is no adapter: it takes its words from a machine-local list (`counter-signatures.txt`, `check-signatures.txt`, `skill-kinds.txt`, `scan-signatures.txt`) or a project binding; a tool that reads one says `no <list>: generic shapes only` once when it is absent, and the process scanner, whose list guards the owner's own processes, then lists no process at all | The adapter files themselves |

**Rules are invariant or default.** Every Core rule carries an override class ([taxonomy.md](taxonomy.md#rule)). An *invariant* rule (`override: never`) holds in every project, and a project may only make it stricter. A *default* rule (`override: project`) applies until a project replaces it, either in `project.yaml` `overrides:` with its reason or through the team's own rule in the project repository; the replacement wins by the precedence of [ssot.md §5](ssot.md#5-precedence-when-sources-disagree-at-runtime). The class of each rule is in [../../rules/index.md](../../rules/index.md), approved with OD-2 (ADR-0012 A-D4).

**Overrides reach every session.** SessionStart prints one factual line per active `overrides:` entry (slice 1.8), so a replaced default holds outside playbooks too. An invariant rule names its non-prompt enforcement (a hook or a permission rule) in `rules/`; one without it is marked advisory. When a team rule conflicts with an invariant, the run asks the owner and may record an owner-approved exception in `project.yaml`; it never proposes a change to the team's files.

**Where a fix goes.** A component that fails in one project only is fixed in that project's binding or extension. One that fails the same way in two or more projects is fixed in Core. This mirrors the promotion rule for knowledge (§4); field metrics carry the project, so the monthly report shows which case applies.

**Cost.** Bindings and extensions load only at the step that reads them, so a variant costs nothing in the projects and steps that do not use it.
