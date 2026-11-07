# ADR-0013 — Packaging skills with the scripts and hooks they call (option note)

> Load this when you weigh how playbooks, their scripts, hooks and agent briefs are installed and versioned together, or someone proposes a Claude Code plugin.

**Status:** proposed (2026-11-07): an option note; the owner chooses A, B or C · **Date:** 2026-11-07 · **Principles:** P2, P8, P9

**Context.** Audit F07 (`changes/005-skill-best-practices/audit/project.md`). Labels: C = confirmed on disk or in the cited docs, P = probable.
- An installed playbook is pinned: `tools/install-skill.mjs` copies `SKILL.md`, `assets/`, `references/` and `_shared/` (as `shared/`) and writes `metadata.eos-source-sha256`; `--check` reports drift. Since commit `75b4b21`, `hooks/post-commit` and `hooks/post-merge` reinstall the playbooks from the committed tree after a commit or merge on `main` that touches `playbooks/` (C).
- The scripts are not pinned. Eight files the playbooks ship (`SKILL.md`, references and `_shared/`, `state.yaml` included) name a `$EOS_CORE/tools/` script 15 times (ledger, checks, resolver, knowledge index, Vault sync, doc audit), so a run executes whatever the Core working tree holds, uncommitted edits included, while two sessions may be editing `tools/` (C for the count; P for how often it bites).
- Hooks, agent briefs and skills reach the harness by three routes. The `guard`, `session-context` and `route-hint` hooks are built but not wired, and wiring them needs its own owner sheet (plan 005 D4, [R-SAFE-01]) (C).
- [ADR-0005](ADR-0005-generated-adapters.md) generates adapters through the unbuilt `eos sync`. [stores-and-layout.md](../architecture/stores-and-layout.md) names a plugin marketplace only as a later distribution option. No ADR weighs plugins for our own use (C).

Claude Code plugin facts, as the docs state them on 2026-11-07 (C):
- `.claude-plugin/` holds only `plugin.json`; `skills/`, `agents/` and the hooks file `hooks.json` (in its own folder) sit at the plugin root ([manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference.md)).
- `${CLAUDE_PLUGIN_ROOT}` resolves in hook commands and inline in skill and agent bodies, as text substitution; it is not set in shell commands ([components](https://code.claude.com/docs/en/plugins/components.md)).
- Files in a plugin's `bin/` folder are on the Bash shell's PATH while the plugin is enabled, after the user's own entries; on PowerShell's only outside its sandbox (same page, "Executables"). On Windows a `.mjs` script called by bare name probably needs a `.cmd` shim (P).
- A copied plugin leaves out every file outside its own folder, and paths that escape it are rejected, so it must bundle every file its scripts import ([loading](https://code.claude.com/docs/en/plugins/loading.md)).
- A marketplace added from a local path loads its plugins in place: edits apply at the next session with no version bump. Git, URL and package sources are copied to a cache per version ([loading](https://code.claude.com/docs/en/plugins/loading.md)).
- `version` decides whether an update is available; a set version pins users until it changes (same page).
- One switch per plugin, `enabledPlugins` in a settings file, turns its skills, agents and hooks on or off together; there is no per-component switch ([install](https://code.claude.com/docs/en/plugins/install.md)).
- Plugin skills are namespaced: `bug-resolution` in plugin `eos` is invoked as `eos:bug-resolution` ([components](https://code.claude.com/docs/en/plugins/components.md)).

**Options.**

| | A) Local plugin | B) Scripts inside the installed skill | C) Keep as is |
|---|---|---|---|
| What | A generated plugin folder (or a git source pinned by version) bundling the playbooks as `skills/`, the three hooks in the plugin's `hooks.json`, the agent briefs, and the scripts at the plugin's version in its `bin/` folder, called by name. `${CLAUDE_PLUGIN_ROOT}` alone would not do: it is not set in the shell, and its substitution in the reference files a run reads later is not documented (P) | `install-skill.mjs` also copies each script a playbook calls, with its imports, into the skill's `scripts/`; the contract calls them by a path relative to the skill | Scripts run from `$EOS_CORE/tools/` |
| Closes the script gap | Yes, if the source is copied per version and bundles each script's imports (C); **no** if the marketplace points at the Core tree, which loads in place (C) | Yes, if each script's imports are copied too (P) | No |
| Hooks and agents | One enable switch for all three (C) | Unchanged: separate routes | Unchanged |
| Cost | A build step and a version bump per release; every skill is renamed `eos:<name>`, so routing lines, eval prompts and the install hooks change; the switch lives in a settings file, so enabling it is an [R-SAFE-01] sheet | Edits to `install-skill.mjs`, its test, and every playbook file that calls a script (`playbooks/**`, plan 004's until it closes) | None |
| Principles | P9 (harness-native), P2 (one route) | P8 (smallest mechanism) | P8 |

**Decision.** None yet. The owner chooses. Whichever option is chosen, the hooks are wired only through their own R-SAFE-01 sheet.

**Consequences.** The owner's choice is recorded as a dated note below, with the Status line updated, as ADR-0004 does. If A: ADR-0005's adapter route gains a plugin target, and that note supersedes the affected part of ADR-0005. If B: the run contract's script paths change in the same release as the installer. If C: F07 stays open as a recorded, accepted risk.

[R-SAFE-01]: ../../rules/core.md
