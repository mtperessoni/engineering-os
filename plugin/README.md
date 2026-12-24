# The `eos` plugin

Core's playbooks reach a team as a Claude Code plugin generated from Core (plan 070, D10), never copied by hand: `node tools/plugin/build.mjs` writes the git-ignored `dist/plugin/` and `dist/marketplace/`. Nothing here is a second source: the skills are the playbooks as `tools/install-skill.mjs` builds them, the agents are `agents/*.md`, and the rules are the rule lines of `rules/*.md` filtered by `profiles/team.yaml` ([R-SSOT-01](../rules/core.md)).

## What it holds

| Part | Built from | Notes |
|---|---|---|
| `skills/<playbook>/` | `playbooks/<playbook>/` and `playbooks/_shared/` as `shared/`, except the playbooks `exclude_playbooks` of `profiles/team.yaml` lists (`alert-resolution`, `housekeeping`, `cron`, `run-audit`: the owner's machine, Vault and audit of Core, with their reasons there) | `$EOS_CORE` becomes `${CLAUDE_PLUGIN_ROOT}`; `start-work` loses the route rows of the excluded playbooks; the sentences that name the owner's Vault tools or the owner's hooks as a limit's holder are rewritten in the copy only (`PLUGIN_EDITS` in `build.mjs`: the end-of-run sync of `shared/dod.md` says `external` is the owner's Vault, `product`'s registration step runs `tools/init/init.mjs`, and, since plan 093, a limit held by the owner's git guard hook is prose only and the R-OUT-01 ask rules are the install's `.claude/settings.json`), and the build stops when the source sentence changes; `node --test tools/plugin/` fails when shipped text names a tool the plugin lacks; every playbook keeps `disable-model-invocation: true`, so a skill runs only by its command (`/eos:<playbook>`) |
| `agents/` | `agents/*.md` | The agent types are `eos:eos-executor`, `eos:eos-investigator` and `eos:eos-reviewer`; the build rewrites each bare type name in the skill and agent text to that namespaced form (`eos-executor` to `eos:eos-executor`), so a dispatch resolves in a team session; an agent file's own `name:` stays |
| `tools/` | `tools/**` minus tests, fixtures and the owner-only tools (`EXCLUDED_TOOLS` in `build.mjs`) | The build fails when a shipped tool imports a file the plugin does not ship |
| `hooks/hooks.json` | `build.mjs` | Written in the build, not in Core. Two hooks only: SessionStart prints `rules/team.md`; SessionEnd writes the run-log digest |
| `rules/team.md` | `rules/*.md` through [`profiles/team.yaml`](../profiles/team.yaml) | Generated in the build, not in Core; a rule dropped for a team has its reason in the profile |
| `LICENSE` | Core's `LICENSE` | MIT; `plugin.json` declares `license: MIT`; the repository install puts it at `.eos/core/LICENSE` |
| `INVENTORY.md` | the built files | Every hook command and script the plugin can run, with its sha256: the list to review before accepting a version |

**The `team` profile.** Each rule ID of `rules/*.md` is `keep` or `drop: <why>` in `profiles/team.yaml`; `node --test tools/plugin/` fails on a rule the profile does not list. In a team's session `the owner` is the developer, except for the C0 safety fields of `.eos/project.yaml` (`sensitivity`, `remote`, `confidential_terms`), which change only through a pull request its `CODEOWNERS` approve (D11).

## Versions and the changelog

Semver in [`version.json`](version.json); every release adds a section to [`CHANGELOG.md`](CHANGELOG.md).

| Bump | When |
|---|---|
| Major | The ledger or run-record format changes (a reader of old records would fail) |
| Minor | A capability: a playbook, a step, a tool or a rule a team can use that it could not before |
| Patch | Wording, a fix that changes no capability, a reworded rule |

A release passes the two-arm eval of the skills it changes before its tag is set ([eval-driven development](../docs/standards/evaluation/eval-driven-development.md)): the change against the previous version, on the cases of the skills it touches. The changelog line names the eval run.

## Channels

Two channels, one repository, two refs. The plugin repository holds the contents of `dist/plugin/` plus `dist/marketplace/.claude-plugin/marketplace.json` (the plugin entry's source is `./`, the repository root).

| Channel | Ref | Who | Updates |
|---|---|---|---|
| `stable` | the moving tag `stable`, set on a release tag `vMAJOR.MINOR.PATCH` that passed its eval | The team | When the owner moves the `stable` tag |
| `beta` | the branch `main` | The owner | On every push to `main` |

A team repository declares one marketplace in its `.claude/settings.json` (`node tools/init/init.mjs --plugin-repo <org>/<repo> --channel stable|beta` merges it in, [eos init](../docs/architecture/eos-cli.md)), with the channel's ref and, since a plugin runs with the developer's rights, auto-update off for `stable` so a new version arrives only by its tag:

```json
{
  "extraKnownMarketplaces": {
    "engineering-os": { "source": { "source": "github", "repo": "<org>/<plugin-repository>", "ref": "stable" } }
  },
  "enabledPlugins": { "eos@engineering-os": true }
}
```

**Rollback = move the `stable` tag** back to the previous release tag; the next plugin update of each developer returns to it. A release tag is never moved or deleted.

## Installed in the repository instead

A team that wants the skills in its repository, not in each developer's plugin cache, runs `eos init --skills repo` (plan 091). The same build feeds it: `tools/install/pack.mjs` lays the plugin out as `.claude/skills/`, `.claude/agents/` and `.eos/core/`, with the files every skill shares installed once in `.claude/skills/_shared/` and each skill's `shared/x` paths rewritten to `../_shared/x` (plan 093; the build stops when two skills' copies of a shared file differ) (`${CLAUDE_PLUGIN_ROOT}` becomes `$EOS_CORE`, agent types lose the `eos:` namespace, the two hooks become entries of `.claude/settings.json`), and `.eos/install.json` records every file's hash so `install.mjs update` can bring the repository to a newer version without touching a team's own files. It reads the same `version.json`, so one release serves both ways. [Guide](../docs/guides/install-in-a-repository.md).

## Publishing is a separate yes

Publishing the plugin repository is a publication of Core ([R-OUT-01](../rules/core.md), plan 070 D10). Before the first push it passes the checks of [Publishing Core](../docs/architecture/stores-and-layout.md#publishing-core) (gitleaks, the term and personal-terms grep over the whole history, a license, the rule split, the Vault skeleton), and the owner gives a separate yes in the session. Building `dist/` publishes nothing. Slice 9 of the plan is where it happens.

## Checks

`claude plugin validate dist/plugin` and `claude plugin validate dist/marketplace` pass on the build; `node --test tools/plugin/` covers the build and the profile filtering. A clean user profile installs it from a local marketplace (`claude plugin marketplace add <folder>` with `dist/plugin` and the marketplace file together, then `claude plugin install eos@engineering-os`).
