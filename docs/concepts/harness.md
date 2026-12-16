# The harness: how Engineering OS drives an AI coding agent

> Load this when you want to know what the system does around the model: what is loaded when, which guards run, how subagents are used and how it reaches a repository. The details live in the linked files; this page is the map.

## Table of contents

- [What "harness" means here](#what-harness-means-here)
- [Load almost nothing, find everything](#load-almost-nothing-find-everything)
- [Guards that make rules mechanical](#guards-that-make-rules-mechanical)
- [One agent by default, subagents for noisy phases](#one-agent-by-default-subagents-for-noisy-phases)
- [How it reaches a session and a repository](#how-it-reaches-a-session-and-a-repository)
- [Seeing what runs](#seeing-what-runs)

## What "harness" means here

The harness is the runtime around the model: the program that reads your instructions, offers tools, runs hooks and starts subagents. Today that is [Claude Code](https://claude.com/claude-code). Engineering OS does not replace it. It supplies what the harness reads (rules, skills, agent definitions, hooks) from plain Markdown in git, so the same knowledge works whichever model runs behind it ([principle P1](../architecture/principles.md)).

Other harnesses are out of scope until a measured need appears; the reasoning is in [adapters](../architecture/adapters.md).

## Load almost nothing, find everything

An agent that reads everything before it starts wastes context and gets worse at the task. Engineering OS loads in five tiers, each with a token budget (the spec limits and the always-loaded budgets are checked by tests; the other sizes are reported targets):

| Tier | What enters the context | When |
|---|---|---|
| L0 | A short bootstrap and the always-on rule pack ([rules/](../../rules/)) | Every session |
| L1 | Name and description of each installed skill | Every session |
| L2 | The body of one playbook | When you invoke it |
| L3 | A playbook's reference files | Only when a step names them |
| L4 | Knowledge entries, decisions, research | Only when a step asks a question they answer |

L4 is reached by plain-text search of an index, never by browsing folders, and a few entries are opened per question. The budgets and the selection protocol are in [context-loading](../architecture/context-loading.md). Run state is written to disk, so a long run survives a compaction or a new session ([run contract §4](../../playbooks/_shared/run-contract.md)).

## Guards that make rules mechanical

A rule the model can forget is a suggestion. Where a rule can be checked by a program, a hook checks it:

| Hook | Where it runs | What it does |
|---|---|---|
| [`guard.mjs`](../../tools/hooks/guard.mjs) | Before every shell command | In a shared tree, blocks `git stash`, `reset`, `checkout`, `restore`, `clean -f`, `rebase` and `commit --amend`; anywhere, blocks force pushes (except to a repository the owner lists in `~/.claude/guard-force-push.json`), forced deletes and killing processes by name ([R-GIT-01](../../rules/core.md), [R-OPS-01](../../rules/core.md)) |
| [`account-guard.mjs`](../../tools/hooks/account-guard.mjs) | Before tool calls | Keeps each work context on its own accounts and remotes ([R-ACCT-01](../../rules/core.md)) |
| [`session-context.mjs`](../../tools/hooks/session-context.mjs) | Session start | Prints the active project and its scope in about 100 tokens |
| [`route-hint.mjs`](../../tools/hooks/route-hint.mjs) | Each prompt | When the prompt carries a ticket or PR link, names the fitting playbook; never blocks |
| [`pre-commit`](../../hooks/pre-commit) | Every commit to Core | Secret scan with gitleaks, a client-term check and the document checks of [doc-audit](../../tools/doc-audit/check.mjs) |

The commit checks fail closed; `guard.mjs`, `session-context.mjs` and `route-hint.mjs` fail open on unreadable input, so a broken hook never stops your work. Changing what a guard blocks is a safety-net change and needs the owner's yes ([R-SAFE-01](../../rules/core.md)). Each hook's header comment states what it checks.

## One agent by default, subagents for noisy phases

The session you talk to is the main thread, and it runs the playbook. Work that would flood its context (a reproduction loop, a long investigation, a browser test, an independent review) is handed to a subagent that writes its records to files and returns a short summary. Three agent definitions ship in [agents/](../../agents/): `eos-executor`, `eos-investigator` and `eos-reviewer`. A reviewer reads the diff without editing anything, so its judgment is independent of the author's.

Why one agent is the default and when a second is justified: [agents and orchestration](../architecture/agents-and-orchestration.md) and [ADR-0008](../decisions/ADR-0008-single-agent-default.md). Which phases are handed over and how many run in parallel: [working defaults §3](../standards/working-defaults.md).

## How it reaches a session and a repository

- **Your own machine.** Your user-level `CLAUDE.md` imports the rule files, and a git hook reinstalls the playbooks after a commit or merge on `main` that touches them, while the session-start hook reports drift.
- **A team repository.** Core builds a Claude Code plugin and a repository install from the same source, with a `team` rule profile; nothing is copied by hand. See [the plugin](../../plugin/README.md) and [install in a repository](../guides/install-in-a-repository.md).
- **Project differences** are data (project maps and bindings), not forks of Core: [project isolation](../architecture/project-isolation.md).

## Seeing what runs

The cockpit is a local web page that reads the run folders and session records and shows live sessions, alerts and the state of each run. Its code map is [tools/cockpit/README.md](../../tools/cockpit/README.md).

Next: [the artifacts a run leaves behind](artifacts.md).
