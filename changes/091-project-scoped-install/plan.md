# Plan 091: engineering-os installed project-scoped, with the skills and the run records in the repository and one command to update

Status: built on 2026-12-14, uncommitted; the owner's yes was "start, implement everything" in the session of the same day. The pilot on the real repositories waits for a session opened in each ([R-PROJ-01]). Size L ([R-DEL-05]: it crosses the Core, Vault and project-repository boundary and takes more than one slice). Estimate: 660 minutes in 7 slices, per-slice figures below (probable: no field median exists for this kind of work; starting values of `playbooks/_shared/estimating.md` §2).

**Request** (Portuguese, translated): "a plan to install in this format, like an installer kit: let the Vault be inside the repository or outside; if inside, only that repository's things stay there. The same for the skills: personal or in the repository. I want a project-scoped install, so both the skills and the artifacts the skills' runs generate stay in the repository, and an easy way to always update to the latest version: run one command, pull the latest skills and update them in the repository."

## Why

Confirmed by reading Core on 2026-12-14:

| Fact | Source |
|---|---|
| The Vault already has the two modes. `eos init --vault in-repo` writes `.eos/` and the `eos-artifacts` branch; `external` writes only a pointer | `tools/init/init.mjs`, `docs/architecture/project-repo-contract.md` |
| The skills do not reach the repository. They are a Claude Code plugin (`eos@engineering-os`) that the repository only declares in `.claude/settings.json`; the files live in each developer's plugin cache | `plugin/README.md` |
| The update is the plugin mechanism (the owner moves the `stable` tag), not an `eos` command. The plugin repository is unpublished (plan 070 slice 9, a separate yes) | `plugin/README.md`, plan 070 |
| `tools/install-skill.mjs` already copies one playbook to a skill folder, deterministically, with the source hash and the removal of files the source dropped. No project-level caller exists, and the plugin build lists it as owner-only | `tools/install-skill.mjs`, `EXCLUDED_TOOLS` in `tools/plugin/build.mjs` |
| The skills call the runtime tools through `$EOS_CORE` (the plugin rewrites it to `${CLAUDE_PLUGIN_ROOT}`). Vendored skills need the tools in the repository too, or they have nothing to run | `tools/plugin/build.mjs` |
| The existing Vault project the first client project holds two repositories (`fe`, `be`) and 54 ticket folders; its tracker is ClickUp and it has no `key_prefix` | `eos-vault/projects/the first client project/project.yaml` |

The Starter Kit (`ai-kit`) is obsolete in this repository's rules; this plan takes only its user-facing idea (one install command, one update command) and designs the rest from Core's own parts.

## Decisions

| ID | Decision |
|---|---|
| D1 | **Two independent switches at install time.** Vault: `--vault in-repo\|external` (exists). Skills: `--skills repo\|plugin` (new; `plugin` is today's behaviour and stays the default). Four combinations are valid; the table of what each writes is in the project-repository contract. "Personal" is the owner's own setup (the Core checkout and `~/.claude`), already working; it is not installed by this command (Q1) |
| D2 | **One source (R-SSOT-01).** The repository layout is a transform of the plugin build's output, not a second generator: `skills/` to `.claude/skills/`, `agents/` to `.claude/agents/`, `tools/` and the shipped docs to `.eos/core/`, `rules/team.md` to `.eos/core/rules/team.md`, the two hooks into `.claude/settings.json`. `${CLAUDE_PLUGIN_ROOT}` becomes the repository path of `.eos/core`; agent type names lose the `eos:` namespace, because an agent file's own `name:` is what a repository agent answers to |
| D3 | **A manifest owns the install.** `.eos/install.json` holds the version, the channel, the source and, per installed file, its sha256. The command touches only files the manifest lists or creates; a team skill or setting is never read as its own. The skill folders carry a prefix (`eos-<playbook>`) so they cannot collide with a team skill (Q2) |
| D4 | **`eos update` never loses a local edit and never ships by itself.** A managed file whose hash differs from the manifest is reported and left alone (`--force` replaces it, after printing the diff); files the new version dropped are removed only when unmodified; `--dry-run` prints the diff and writes nothing; `--check` exits 1 on drift. It writes the working tree only: no commit, push or PR (R-OUT-01), because `.eos/` and `.claude/` need the `CODEOWNERS` review. A second run writes no byte |
| D5 | **The source of "latest".** `--from <Core checkout \| git URL>` with `--channel stable\|beta`, recorded in the manifest, so later `eos update` needs no flags. Until the plugin repository is published, the source is a Core checkout (the owner runs `git pull` there first). A teammate without a Core checkout needs the published source, which stays plan 070 slice 9's own yes |
| D6 | **Vault in the repository means that repository only.** Each repository has its own `.eos/project.yaml` and its own `eos-artifacts` branch. A product with two repositories (the first client's two repositories) is two projects that list each other as `related`; one ticket worked in both leaves one run folder per repository under the same subject (the ticket key), so an audit by key finds both. The safety fields change only by a pull request the `CODEOWNERS` approve (plan 070 D11); `update` never edits them |
| D7 | **The audit key.** The subject of a run is the ticket key (case kept). For ClickUp, `init --prefixes` records the key shape the team uses, and slice 4 proves the resolver reads a ClickUp key and a bare task id (Q3) |
| D8 | **Settings are merged by ownership.** The deny rules, sandbox and hooks of the install carry a marker; `update` refreshes only what it marked and never drops a team key (the rule `init` already follows) |
| D9 | **No scheduler, no session-start hook that updates.** Updating is the command above, run by a person (maintenance is manual only, the owner's standing rule). A SessionStart line that says the install is older than its channel is a read, not a write, and is Q4 |

## Slices

| # | Slice | Done when | Estimate |
|---|---|---|---|
| 0 | Research and probes, bounded to one design note: how copy-and-update tools handle local edits (template updaters, skill installers); whether the Bash tool of a session sees `CLAUDE_PROJECT_DIR`, and how to find `.eos/core` from any subfolder and any worktree; whether a repository's `.claude/skills` and `.claude/agents` resolve inside a git worktree; the size of the vendored tree after tests and fixtures are excluded | The note names the path rule for `.eos/core`, the answer for each probe with a label (confirmed or probable), and D2 to D5 are confirmed or changed | 60 |
| 1 | The repository layout: `tools/install/layout.mjs` consuming the plugin build (tests first, offline, scratch repositories): D2's mapping, the path rewrite, the agent-name rewrite, the hooks as settings entries. The build stops, as it does for the plugin, when a rewritten sentence changes upstream | A scratch repository gets the install and a `claude plugin validate`-style check of the skill and agent frontmatter passes; a skill's tool call resolves from a subfolder and from a second worktree | 120 |
| 2 | The manifest and `eos update` (D3 to D5): sha256 per file, local-edit detection, removal of dropped files, `--dry-run`, `--check`, `--from` and `--channel`, idempotence | Tests: unchanged source writes 0 files; a changed file is reported and kept; a dropped file is removed; `--force` replaces; `--check` exits 1 on drift | 120 |
| 3 | `eos init --skills repo\|plugin` beside `--vault`: the four combinations, the guard that `restricted` stays out of `in-repo`, `.gitignore` and `CODEOWNERS` lines, the pointer in `AGENTS.md` and `CLAUDE.md`; the project-repository contract and the `eos init` row of `eos-cli.md` updated | `init` on a scratch repository in each of the four combinations; the second run changes 0 files | 75 |
| 4 | Records in the repository: a run started from a vendored skill writes under the `eos-artifacts` checkout in every worktree; `brief <key>` finds it; the ClickUp key shape (D7); the sync's secret and redaction checks run inside the repository; two repositories of one product give two run folders under one key | A scratch run in a worktree appears on the branch and `log.mjs brief <key>` prints it; a ClickUp-shaped key resolves to the project | 90 |
| 5 | Pilot, each repository on its own yes and in a session opened there (R-PROJ-01): a scratch pair first, then the first client's two repositories (a second repository adds 50 % of the base). The round trip: install, change a skill in Core, run `eos update`, see only that file in the diff | The diff after `update` is exactly the changed skill and the manifest; one real run's records read back by `brief`; the old `ai-kit` files are listed, not touched | 120 |
| 6 | Review and docs: one independent review of the combined diff (R-REV-01), the install and update guide, plugin README and CHANGELOG (a minor bump: a capability), the doc audit | No Critical or High open; `node --test` of the touched tools folders and the doc audit pass | 75 |

Total 660 minutes (60 + 120 + 120 + 75 + 90 + 120 + 75). Slices 1 and 2 are the cost; the pilot is the proof. Heavy runs go one at a time (the machine's memory commit is at 85 %).

## Out of scope

- Publishing the plugin repository (plan 070 slice 9, its own yes), any push, PR or tag.
- Moving the 54 existing ticket folders of the Vault project the first client project into the repositories: the Vault keeps its history; new runs go where the install says.
- A personal install of the skills beyond the owner's current setup (Q1), other harnesses (`.agents/skills`), managed settings of a Claude Team plan.
- Removing the old `ai-kit` from the repositories (reported only).
- Any automatic update, schedule or hook that writes (D9).

## Open questions (do not block slice 0; each changes a later slice)

- **Q1.** Is "personal" only the current setup, or should `--skills personal` copy the same layout to `~/.claude`? Recommendation: current setup only; one more target is cheap later because D2 is a transform.
- **Q2.** Skill names: `eos-bug-resolution` (recommended: no collision, one prefix to search) or the plugin's `eos:` form, which a repository skill cannot use.
- **Q3.** Does the team use ClickUp custom task ids (a prefix and number) or the opaque ids (`17tm467e61q`)? It decides D7's pattern.
- **Q4.** A read-only "this install is older than `stable`" line at session start: wanted?
- **Q5.** Which repository is the first pilot? Recommendation: its back-end repository, because the first client's front-end repository carries more of the old kit.

## Done when

1. `eos init --vault in-repo|external --skills repo|plugin` works in all four combinations on scratch repositories, and a second run changes 0 files (slice 3).
2. After an install with `--skills repo`, the playbooks run from the repository's own `.claude/skills` and `.eos/core`, with no Core checkout and no plugin, from a subfolder and from a second worktree (slices 1, 4).
3. `eos update` brings the repository to the source's latest version, reports and keeps a locally edited file, removes a dropped file, writes no commit, and a second run writes 0 bytes (slice 2, the round trip of slice 5).
4. With `--vault in-repo`, a run's records land on that repository's `eos-artifacts` branch only, and `log.mjs brief <ticket key>` finds them; two repositories of one product keep separate records under the same key (slices 4, 5).
5. An independent review leaves no Critical or High open, and the tests and the doc audit pass (slice 6).

## Outcome (2026-12-14)

Decisions that changed while building, each with its reason:

- **D2 path rule.** The skills keep `$EOS_CORE`; the session-start hook writes `export EOS_CORE=<repo>/.eos/core` to the env file Claude Code names (confirmed in a real `claude -p` session: the Bash tool saw it, `$CLAUDE_PROJECT_DIR` is not set in the Bash env, only in hooks). Nothing is rewritten into relative paths, so a skill works from any folder and worktree.
- **D3 names.** Skill folders keep the plain playbook names (Q2): the skills name each other, and no playbook collides with a built-in; a team skill of the same name is blocked instead (`blocked`), whole.
- **D5 source.** A Core checkout, a git repository that is a Core checkout or holds a `pack.mjs --out` folder, or that folder. The plugin repository is not a source (it holds the plugin layout). A local source is recorded as `local`.
- **Q1** personal: the owner's setup only. **Q4** a read-only version line at session start: done (it prints the version and the update command, nothing else). **Q3** and **Q5**: the key shape is `--prefixes`; an opaque ClickUp id works as the folder name (`brief <id>`), still to confirm on a real ClickUp ticket; the real pilot is the owner's.

Two defects of the plugin found on the way and fixed (the tools looked for `playbooks/_shared/state.yaml` and read a `legacy-steps.json` the plugin does not hold): `tools/lib/skills.mjs` finds a playbook file in the Core, plugin and repository layouts.

## Done when, as met

1. **Met** (confirmed): `init --vault in-repo|external --skills repo|plugin`, the four combinations (init tests; `pack.test.mjs` for in-repo and external with `repo`), second run 0 changes.
2. **Met** (confirmed): a real session in an installed repository lists the 12 skills and 3 agents and sees `EOS_CORE=.eos/core`; `ledger.mjs new` and `log.mjs brief` run from a subfolder and from a second worktree with no Core checkout and no plugin (`pack.test.mjs`).
3. **Met** (confirmed): update keeps and reports an edited file, never takes a team skill, removes a dropped file only when unedited, writes no commit, second run 0 bytes; the round trip changes only the edited skill and the manifest (install tests, 24).
4. **Met** (confirmed, one repository): records land on `eos-artifacts` and `brief <key>` finds them; the two-repositories case is the same code twice, not run on the real pair.
5. **Met** (confirmed): tools suites green (plugin 33, run-state 484, lib, run-log, artifacts, playbooks, install and init 700+), doc audit 0 errors. Independent review (Opus, one round): 9 findings, 2 High and 4 Medium fixed with a test each (a team's file adopted on the second run, path containment and links, hook entries shared with a team hook, `--force` deleting an edited file, CRLF settings, sources); the Low ones fixed (identical `SKILL.md`, the double plugin warning) or documented (shell). The recheck is the tests that reproduce each finding, not a second reviewer pass.

Not done, for the owner: the pilot on the first client's two repositories (each needs a session opened there), the first push of `eos-artifacts`, the plugin publication (plan 070 slice 9), and the old `ai-kit` files of those repositories (not read, not touched). Found, not fixed ([R-SCOPE-03]): `settingsFor` writes `Write(...)` deny rules that Claude Code says only `Edit(...)` rules can match.

## Log

- 2026-12-14: drafted from the owner's request in the session of the same day, after a read-only check of `init`, the plugin build, `install-skill` and the existing the first client project project. Nothing is installed; no repository other than this plan file is touched.
- 2026-12-14: built in one session: pack, installer, session-start hook, `init --skills repo`, the layout-aware locator, docs and the install guide; reviewed once (9 findings, all fixed or documented); not committed.
- 2026-12-15: field install in three client repositories, one pull request each (the owner's explicit request), Vault and skills in the repository for all three; two had the ai-starter-kit and lost it (its docs flow, hooks and the CI docs-gate step went; the gate scripts and their configuration stayed); the third, a restricted project, went in-repo by the owner's confirmation (`--confirm-restricted-in-repo`). Independent review of the hand-written parts: 9 findings, the High and the Medium ones fixed (`verify.py` still called the removed docs target, kit hooks and constitution lines left, bindings), the CODEOWNERS placeholder of the restricted project is the owner's open item. Found by the real install: the installer compared `settings.json` by key order (fixed in b4969c4, refreshed in all three by `install.mjs update`, which is also the first field proof of the update command).
