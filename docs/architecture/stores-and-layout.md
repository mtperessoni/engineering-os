# Stores and physical layout

> Load this when you need to know where a file lives, who may edit it, whether it is canonical, and how it participates in loading. For *what type* something is, see [taxonomy.md](taxonomy.md) first.

## Contents

[Decision: three stores](#decision-three-stores-split-by-owner-and-sharing-boundary) · [Vault remote and the project boundary](#vault-remote-and-the-project-boundary) · [Publishing Core](#publishing-core) · [Core layout](#core-layout) · [Vault layout](#vault-layout) · [The `eos` CLI](#the-eos-cli--the-one-command-list) · [Project repo contract](#project-repo-contract) · [Per-path responsibility table](#per-path-responsibility-table)

## Decision: three stores, split by owner and sharing boundary

The brief's hypothesis (Engineering OS / Second Brain / Projects) is kept, but the split is by **owner and sharing boundary**, not by topic ([P2](principles.md#p2--one-owner-one-source)):

| Store | Repository | Owner | Sharing boundary | Holds |
|---|---|---|---|---|
| **Core** | `engineering-os` (this repo) | You, governed (C0/C1) | Shareable: may be shown to a team or open-sourced. **No client information, ever.** | Rules, skills, playbooks, agent profiles, generic knowledge, standards, evals, the `eos` CLI, adapter templates. |
| **Vault** | `eos-vault` (private) | You, high churn, agent-writable (C2/C3) | Private: one private remote on your account, never shared or published; `local-only` projects never leave the machine ([Vault remote](#vault-remote-and-the-project-boundary)). | Second brain (personal knowledge), per-project personal overlays and learnings, promotion queue, run state, field metrics. |
| **Project repos** | each codebase | The project's team | The team and its tooling. | The team's own AGENTS.md/CLAUDE.md, team rules and skills, architecture docs and ADRs. |

Why the Vault is not a folder inside Core: one wrong commit would publish client information; Core changes are slow and reviewed while the Vault changes daily; they need different remotes and backups.
Why there is one Vault and not one per client: one place to search and one thing to sync. The project boundary below keeps a later split cheap. **Trigger:** a contract requires a client's notes to live apart, or an engagement ends and its data must be handed over or deleted → move that client's project-keyed paths to their own repository (`git filter-repo`) and update `project.yaml`. When those paths were ever pushed, the Vault's history is rewritten without them, you recreate the private remote and push the rewritten history (an outward action, R-OUT-01), and the backup generations that hold the old history are purged. Taking back a project's clearance (`allowed` → `local-only`) follows the same procedure.
Why project knowledge the team should see goes to the project repo, not the Vault: the team is its owner; keeping it in your Vault would fork the team's truth.

**Locations (OD-11):** Core = this repository, with a private remote on your account, and public only after the checks of [Publishing Core](#publishing-core); Vault = the `eos-vault` repository, with one private remote on your account from slice 0.1c. Machine paths live only in git-ignored local files: Core finds the Vault through `$EOS_VAULT`, else Core `local/vault.path`, else the deprecated `eos.yaml` `vault_path`, and the resolver (`tools/which-lite.mjs`) prints it on its `vault:` line. Local-only projects are backed up by your encrypted personal backup.

## Vault remote and the project boundary
The Vault reaches other machines and its backup through one private remote (OD-11). A client's data cannot be proven deleted from a host once it was pushed, so these rules cover everything that is ever pushed: the pre-push hook checks every commit being pushed, and the first push checks the Vault's whole history.
1. **Client-bearing content lives only under project-keyed paths:** `projects/<id>/`, which since plan 011 also holds the project's `tickets/`, `metrics/` and `archive/memory/`; the older roots `tickets/<id>/`, `archive/memory/<id>/` and `metrics/<kind>/<id>/` stay keyed so a leftover is still checked. Store-level files carry nothing from a project: the consolidation `log.md`, `_topics.yaml` and the root index exist per scope (`knowledge/` for personal knowledge, `projects/<id>/` for a project), and a promotion draft stays in `projects/<id>/promotions/` until `eos promote --check` passes. The frozen `os-plan/` is the one exception, and it is local-only. A project's id is its repository name (plan 045). A confidential or restricted project's id, at least 6 characters, is a registered term of that project, with its variable form (`-` read as `_`), so Core, commit messages and tracked paths never carry it, and the hooks print no project id. The Vault keeps it in paths, local settings and the project's own records, which stay on this machine. A Vault pre-commit hook (LC-23) rejects, outside a project's keyed paths, its `confidential_terms`, its tracker key pattern (`<KEY>-<n>`) and the ids of its entries. Two exceptions only: the keyed paths of a project that lists it as `related` and whose remote policy is no looser (a local-only project's data never enters an allowed project's paths), and the allowlist lines of `.gitignore` and `.ignore`, which name cleared projects only.
2. **Each project has a remote policy:** `remote: allowed | local-only` in `project.yaml`. A `restricted` project is always local-only. The hooks compute local-only as `remote: local-only`, or `sensitivity: restricted`, or no allowlist line, so one edited field cannot clear a project. A `confidential` one stays local-only until you confirm that its contract allows a private copy on your account (OD-13). The Vault's `.gitignore` ignores every project-keyed root and un-ignores cleared projects one by one, so no line names a local-only project. A local-only project never enters the Vault's history and lives on one machine. Your encrypted personal backup covers it, together with `os-plan/` and `local/`, which also hold its data; when that backup's target is off the machine, a `restricted` project's data (its keyed paths, `os-plan/` and `local/terms.txt`) goes to an on-machine or offline encrypted target instead. Slice 0.1c tests a restore that includes one restricted item. Every project starts local-only (slice 0.1a). The pre-push hook runs gitleaks and refuses a commit that tracks a local-only path or breaks rule 1.
3. **Default deny, fail closed.** A repository that resolves to no registered project is *unregistered*: whatever a session there writes goes to the git-ignored `inbox/unregistered/` until you register it, and its session logs go to `projects/_unregistered/tickets/` (no `project.yaml`, so the registry and LC-23 treat it as no project; `tools/run-log` uses `_ambiguous` the same way when two projects match). Inside a project folder, `tickets/`, `metrics/` and `archive/memory/` stay git-ignored even after the project is cleared with `!projects/<id>/`; each needs its own reviewed allow line (plan 011 D2). The reserved id `personal` covers only the repositories listed in Vault `projects/personal/project.yaml`; `core` holds the results of Core's own synthetic cases. Projects resolve by repository identity (normalised remote URL and `git rev-parse --git-common-dir`), with path globs as a fallback, so worktrees and a second machine resolve alike. The term list is machine-local: `local/terms.txt`, git-ignored, written only by the derive script from every `project.yaml`, and restored from the backup or re-derived on a new machine. Each row is `<id>\t<kind>\t<value>`; the kinds are confidential terms, tracker key prefixes, entry ids and one random self-test token. Every hook and `eos which` fail closed when the list is missing, empty or older than any `project.yaml`, or when the self-test token does not match through the hook's own grep, so a fresh clone commits nothing until the list is restored. Hooks print the file, the line and the row kind, never the term. Core finds the Vault as [Locations](#decision-three-stores-split-by-owner-and-sharing-boundary) says; the Vault's hooks find Core's scripts through the machine-local `local/core.path`. The hooks are tracked in the Vault's `hooks/` folder and enabled by a setup step (`core.hooksPath`), so a clone carries them; `eos doctor --quick` reports a clone without them.
4. **One writer.** Agents never run git in the Vault. One sync step (the `vault-sync` script of slice 0.1c, in Core `tools/`), run at the end of each run, takes a lock, stages only the paths its run wrote, commits, runs `git pull --no-rebase` and pushes; SessionStart pulls fast-forward only. Append-only `*.jsonl` files merge with git's built-in `union` driver (`.gitattributes`), and generated indexes are git-ignored and rebuilt on each machine. A conflict stops the sync and is reported; an agent never resolves it. The sync never stages with `git add -f`. The first push of the Vault's history runs on the owner's request, after the host reports the repository as private.
5. **Search still sees ignored paths.** Claude Code's Grep skips git-ignored files, so a Vault `.ignore` file (read by ripgrep, not by git) re-includes the project-keyed paths and the generated indexes. Searches are rooted at the active scope directories, never at the Vault root (ADP-08).

`inbox/` and `local/` are machine-local (git-ignored): triage writes each capture to its scope. Generated reports (`metrics/reports/`, `metrics/history/`) are derived and git-ignored. The sync step pushes to the Vault's private remote without asking when the Vault's hooks pass ([R-OUT-01](../../rules/core.md), OD-12: yes).

## Publishing Core
Core is built to be reused by other people, but it starts private. Making it public is your decision, taken when it holds something worth reusing (a playbook at `experimental` with field runs, for example), after these checks:
1. gitleaks, the confidential-term grep and a personal-terms list (your names, user name, e-mail, employer) over Core's **whole history and commit metadata**, not only the working tree;
2. a license (MIT or Apache-2.0), and your employment contract allows publishing work built during working hours;
3. **the rule source is split.** Every rule carries a set from slice 0.3 on: `generic` (the rules the architecture depends on) or `pack` (your working rules). Before publishing, the pack rules move to `packs/<name>/`, `eos.yaml` selects one with `rule_pack:` (or none), and a consumer's own pack lives in their Vault. Inside a pack, *invariant* means that a project cannot override the rule, not that every Core user must obey it;
4. a Vault skeleton template exists, because `eos sync` needs a Vault, and ADP-08 passes on each operating system the README supports (Claude Code searches through Bash on macOS, Linux and WSL).

Others consume a semver tag through `eos sync`; a Claude Code plugin marketplace generated from Core (built by `tools/plugin/build.mjs`, channels and release rule in [plugin/README.md](../../plugin/README.md); its publication needs its own yes), or the Agent Skills CLI for skills only, are distribution options to weigh then. Their rules, overrides and knowledge live in their own Vault, never in a fork of Core. Every push of Core is an outward action under R-OUT-01, except the push to its private remote while Core is private.

## Core layout

Entries marked *(target)* do not exist yet; a slice of the roadmap creates them.

```
engineering-os/
├── AGENTS.md                  (target) bootstrap for agents working ON this repo
├── README.md                  front door and router
├── eos.yaml                   manifest: version, token budgets, harness targets, default profile; its `vault_path` is deprecated (see Locations)
├── rules/
│   ├── bootstrap.md           the L0 bootstrap, imported by the user-level instructions file
│   ├── core.md                the always-loaded rules, ID and one sentence each
│   ├── delivery.md            delivery rules, imported until `playbook-runtime` loads them (R2-D4)
│   └── index.md               per-rule metadata, the rules loaded on their trigger and the merged IDs; never imported
├── skills/<name>/             (target) Agent Skills format
│   ├── SKILL.md               metadata + core method (L1 description, L2 body)
│   ├── references/            loaded on demand (L3)
│   ├── scripts/  assets/      executed or copied, not read into context unless needed
│   └── evals/                 trigger cases, fixtures, rubric, baseline definition (results: Vault projects/<id>/metrics/evals/, or metrics/evals/core/)
├── playbooks/<name>/          Agent Skills format with metadata.eos-kind: playbook
│   ├── SKILL.md               objective, phases, gates, DoD, step-scoped loads
│   ├── phases/                one file per phase, loaded when the phase starts (L3)
│   ├── assets/                report and handoff templates
│   ├── workflows/             optional executable implementation (after `validated`)
│   └── evals/                 scenario fixtures and results
├── agents/<name>.md           (target) harness-neutral role profiles
├── profiles/<name>.yaml       (target) bundles of skills/playbooks/agents installed together (e.g. core, react-frontend, node-backend)
├── knowledge/<domain>/        (target) generic knowledge, ≤2 folder levels, INDEX.md generated per folder
├── changes/NNN-<slug>/        short plans of size-L phases and deliveries (R-DEL-05), e.g. changes/001-phase-0/plan.md
├── docs/                      architecture, standards, designs, roadmap (this plan); OS-level ADRs in docs/decisions/ (ADR-NNNN-<slug>.md)
├── evals/                     cross-cutting suite definitions + aggregate summaries (no project or case IDs)
├── adapters/<harness>/        (target) templates for generated entrypoints and agent files
├── local/                     git-ignored, machine-local: vault.path
├── tools/                     Node scripts with their tests (resolver, run state, hooks, install, doc-audit); tools/eos/ (target) the CLI (the one command list is below)
└── dist/                      (target) GENERATED, gitignored: catalog.md, catalog.json, indexes
```

## Vault layout

```
eos-vault/
├── AGENTS.md                  bootstrap for agents working in the vault
├── hooks/                     tracked pre-commit and pre-push hooks, enabled with core.hooksPath (slice 0.1c)
├── os-plan/                   the Vault-bound parts of this plan (history analysis, kit inventory, design bindings), moved in slice 0.1b; frozen, local-only
├── inbox/                     machine-local (git-ignored): raw captures, inbox/candidates/, inbox/unregistered/; never auto-loaded; triaged weekly
├── local/                     machine-local (git-ignored): the derived term list and its allowlist, `core.path`, the session-scan cursor
├── knowledge/<domain>/        second brain: research, references, personal notes; INDEX.md per folder, a root INDEX.md, _topics.yaml and log.md for the personal scope
├── projects/<project-id>/
│   ├── project.yaml           registry: repo paths, profiles, stack tags, sensitivity, confidential terms, remote policy, bindings, overrides
│   ├── context.md             personal overlay summary, ≤ 1,500 tokens (loaded for this project only)
│   ├── environment.md         test environments, identities (env-var names only), flags, permissions
│   ├── conventions.md         ticket anatomy, commit and PR rules, canonical screens, toolchain gotchas (branches, PR host and tracker are bindings)
│   ├── learnings/<topic>/     one file per lesson, with lifecycle status
│   ├── skills/                personal project skills (rare)
│   ├── evals/                 client-derived eval cases (replays of real tickets/PRs); never in Core
│   ├── review-lenses/         project review lenses for code-review (EP-lens)
│   ├── extensions/<component>/  method deltas at a component's other extension points (variance model)
│   ├── e2e-kit/               the project's reusable Playwright kit and its catalog (plan 067); its own local git, no remote
│   ├── candidates/            session-scan cards awaiting the weekly triage
│   ├── promotions/            promotion drafts until `eos promote --check` passes
│   ├── log.md, _topics.yaml   the project scope's consolidation log and topic vocabulary (root INDEX.md generated)
│   ├── tickets/<subject>/     everything recorded about one subject (plans 009, 011; playbooks/_shared/run-contract.md §4); no INDEX.md, never loaded as knowledge
│   │   ├── runs/<playbook>-r<N>/  run state, ledger, evidence and sheets of one run; evidence binaries git-ignored
│   │   └── logs/              session digests and notes.yaml (tools/run-log)
│   ├── metrics/<kind>/        this project's eval results (evals), field metrics (runs), scan counts (patterns): append-only JSONL
│   ├── archive/memory/        archived harness memory indexes and per-ticket notes (slices 0.7, 2.1); archive/e2e/ holds archived e2e specs
│   └── (no memory/ folder: harness auto-memory stays machine-local, outside the Vault; R4-D12)
│   (projects/_unregistered/ has no project.yaml: tickets of work no project claims; the registry skips it)
├── promotions/                promotion proposals that passed the check, awaiting review
└── metrics/                   results that belong to no project (Vault metrics/evals/core/ and metrics/evals/<suite>/), reports and history: reports generated and git-ignored
```

## The `eos` CLI — the one command list

What each `eos` command does: [eos-cli.md](eos-cli.md).

## Project repo contract

The OS **reads** project repos; it writes to them only through the team's normal process (branch + PR). A project is `external` (the default: its `project.yaml` entry lives in the Vault, which the pointing repository never holds) or `in-repo` (plan 070 D6: the repository holds `.eos/`). A team repository chooses once, with `eos init --vault in-repo|external` ([eos-cli.md](eos-cli.md)):

```
<project>/
├── AGENTS.md (or CLAUDE.md)   team bootstrap, team-owned; init appends one pointer line to `.eos/README.md` (in-repo only)
├── CODEOWNERS                 `.eos/` and `.claude/` need the owners' review (`.github/CODEOWNERS` or `docs/CODEOWNERS` when the repo keeps it there)
├── .claude/settings.json      the `eos` plugin marketplace and plugin at the stable channel, deny rules (secrets, force push, a download piped to a shell) and sandbox defaults; init merges into the file, never drops a key
├── .eos/                      engineering-os in this repository, on the main branch
│   ├── README.md              what `.eos/` is and what needs a review (in-repo only)
│   ├── project.yaml           in-repo: id, mode, sensitivity, remote, confidential_terms and the tracker key prefixes; external: only `id` and `mode: external`, a pointer the resolver ignores (the safety fields stay in the Vault)
│   ├── INDEX.md               the tree's root index; every folder below has its own (in-repo only)
│   ├── knowledge/             project facts, searched through the indexes (the resolver's `knowledge:` root)
│   ├── method/                how the playbooks run here, loaded by the step that needs it (`method:`)
│   └── evals/                 playbook test cases, never in task context
├── <team rule/skill folders>  whatever the team uses (.claude/skills, .agents/skills, .cursor/rules…)
└── docs/                      team knowledge: architecture, ADRs, runbooks
```

- **Run records** of an `in-repo` project are not on the main branch: they live on the orphan branch `eos-artifacts`, checked out once per clone under the git common directory (`<common dir>/eos-artifacts/`, the `artifacts:` root), so every worktree shares it and no build tool of the project sees it. `init` creates the branch ([tools/artifacts/sync.mjs](../../tools/artifacts/sync.mjs) `init`); an `external` project keeps them in the Vault as before.
- **Safety fields.** `sensitivity`, `remote` and `confidential_terms` of `.eos/project.yaml` are C0: they change only through a pull request that `CODEOWNERS` approve (D11). A `restricted` project is never `in-repo`: `init` refuses it until the client confirms that run records may live in its repositories (D13).
- **`init` never overwrites.** It creates what is missing, merges `.claude/settings.json`, appends one line to `AGENTS.md` and `CLAUDE.md` (a new `AGENTS.md` when neither exists) and to `CODEOWNERS`, and a second run changes nothing. It refuses to change an existing `.eos/project.yaml`'s mode.
- The deny rules, sandbox and marketplace allowlist move to the managed settings of a Claude Team or Enterprise plan when the team has one (plan 070 Q1); until then they are the project's `.claude/settings.json`.

In personal or solo repos, the project bootstrap can still be generated by `eos init` without `--vault` (successor of the current ai-kit installer; not built).

## Per-path responsibility table

Who edits each path, whether it is canonical, how it loads and how it is referenced: [path-responsibilities.md](path-responsibilities.md).
