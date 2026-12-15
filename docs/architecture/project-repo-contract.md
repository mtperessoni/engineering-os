# Project repository contract

> Read when you install engineering-os in a team repository or check what `eos init` writes there.

The OS **reads** project repos; it writes to them only through the team's normal process (branch + PR). A project is `external` (the default: its `project.yaml` entry lives in the Vault, which the pointing repository never holds) or `in-repo` (plan 070 D6: the repository holds `.eos/`). A team repository chooses twice, independently: where the run records live, `eos init --vault in-repo|external`, and where the skills live, `--skills plugin|repo` ([eos-cli.md](eos-cli.md); the commands and the update are in [the install guide](../guides/install-in-a-repository.md)):

```
<project>/
├── AGENTS.md (or CLAUDE.md)   team bootstrap, team-owned; init appends one pointer line to `.eos/README.md` (in-repo only)
├── CODEOWNERS                 `.eos/` and `.claude/` need the owners' review (or the PR host's own CODEOWNERS location when the repo keeps it there)
├── .claude/settings.json      the `eos` plugin marketplace and plugin at the stable channel (`--skills plugin`) or the install's two hooks (`--skills repo`), deny rules (secrets, force push, a download piped to a shell) and sandbox defaults; init merges into the file, never drops a key
├── .claude/skills/, agents/   `--skills repo` only: the playbooks as skills and the three agent types, installed by `.eos/core/tools/install/install.mjs`
├── .eos/                      engineering-os in this repository, on the main branch
│   ├── README.md              what `.eos/` is and what needs a review (in-repo only)
│   ├── project.yaml           in-repo: id, mode, sensitivity, remote, confidential_terms and the tracker key prefixes; external: only `id` and `mode: external`, a pointer the resolver ignores (the safety fields stay in the Vault)
│   ├── INDEX.md               the tree's root index; every folder below has its own (in-repo only)
│   ├── install.json           `--skills repo` only: version, channel, source and the sha256 of every installed file, which is how an update tells its files from the team's
│   ├── core/                  `--skills repo` only: the runtime tools, the shipped docs and `rules/team.md` (about 1.4 MB); a session sets `EOS_CORE` to it
│   ├── knowledge/             project facts, searched through the indexes (the resolver's `knowledge:` root)
│   ├── method/                how the playbooks run here, loaded by the step that needs it (`method:`)
│   └── evals/                 playbook test cases, never in task context
├── <team rule/skill folders>  whatever the team uses (.claude/skills, .agents/skills, .cursor/rules…)
└── docs/                      team knowledge: architecture, ADRs, runbooks
```

- **Run records** of an `in-repo` project are not on the main branch: they live on the orphan branch `eos-artifacts`, checked out once per clone under the git common directory (`<common dir>/eos-artifacts/`, the `artifacts:` root), so every worktree shares it and no build tool of the project sees it. `init` creates the branch ([tools/artifacts/sync.mjs](../../tools/artifacts/sync.mjs) `init`); an `external` project keeps them in the Vault as before.
- **Safety fields.** `sensitivity`, `remote` and `confidential_terms` of `.eos/project.yaml` are C0: they change only through a pull request that `CODEOWNERS` approve (D11). A `restricted` project is never `in-repo` by default: `init` refuses it until the client confirms that run records may live in its repositories (D13); `--confirm-restricted-in-repo` records that confirmation for the run and the project file keeps `sensitivity: restricted`.
- **`init` never overwrites.** It creates what is missing, merges `.claude/settings.json`, appends one line to `AGENTS.md` and `CLAUDE.md` (a new `AGENTS.md` when neither exists) and to `CODEOWNERS`, and a second run changes nothing. It refuses to change an existing `.eos/project.yaml`'s mode.
- **Skills in the repository (plan 091).** `--skills repo` installs the pack `tools/install/pack.mjs` builds from Core (the plugin build laid out for a repository: one source, R-SSOT-01) and records it in `.eos/install.json`. `node .eos/core/tools/install/install.mjs update` brings it to the source's latest version: a file edited locally is kept and reported, a team skill of the same name is never overwritten, and nothing is committed or pushed. It adds about 2 MB in about 290 files under `.claude/` and `.eos/core/`, all behind the `CODEOWNERS` review; the playbooks' shared files are installed once, in `.claude/skills/_shared/`, which holds no `SKILL.md` and is not a skill (plan 093).
- **The plugin source.** `--plugin-repo` takes `<org>/<repo>` on the code host, a git URL, or a local folder (a pilot before the plugin repository is published); without it the settings hold no marketplace, and `init` says so.
- **Connector writes.** `--mcp-ask <server>,<server>` puts each named MCP server behind a prompt (`mcp__<server>` in `permissions.ask`). A permission rule names one server, so only the repository knows which to list; the playbooks' sheet gates cover the rest.
- **Sandbox on Windows (probable).** Claude Code's sandbox runs on macOS, Linux and WSL2, not on native Windows; there the deny rules and the hooks are the only cover, and `init` warns.
- The deny rules, sandbox and marketplace allowlist move to the managed settings of a Claude Team or Enterprise plan when the team has one (plan 070 Q1); until then they are the project's `.claude/settings.json`.

In personal or solo repos, the project bootstrap can still be generated by `eos init` without `--vault` (successor of the current ai-kit installer; not built).
