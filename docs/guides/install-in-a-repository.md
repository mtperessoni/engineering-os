# Install engineering-os in a repository

> Load this when you install engineering-os in a team repository, choose where its skills and run records live, or update the installed skills to a newer version. What `init` writes is in [project-repo-contract.md](../architecture/project-repo-contract.md).

## Contents

- [The two choices](#the-two-choices)
- [Install](#install)
- [Update](#update)
- [What an update never does](#what-an-update-never-does)
- [Where a run leaves its records](#where-a-run-leaves-its-records)

## The two choices

| | `--skills plugin` (default) | `--skills repo` |
|---|---|---|
| Skills, agent types and tools | The `eos` plugin, declared in `.claude/settings.json` and kept in each developer's plugin cache | In the repository: `.claude/skills/`, `.claude/agents/` and `.eos/core/` (about 2 MB in about 290 files; the files the skills share once, in `.claude/skills/_shared/`), committed with the code |
| Update | The owner moves the plugin's `stable` tag | `node .eos/core/tools/install/install.mjs update` |

| | `--vault external` | `--vault in-repo` |
|---|---|---|
| Run records (state, ledger, report, sheets, evidence) | The owner's Vault, on the owner's machine | The orphan branch `eos-artifacts` of this repository, one checkout shared by every worktree |
| Project knowledge | The Vault | `.eos/knowledge/`, `.eos/method/`, `.eos/evals/` |

The two choices are independent: all four combinations work. "Personal" (the owner's own Core checkout with `~/.claude`) is not installed by this command. With `--vault in-repo` only this repository's records are kept here; a product with two repositories is two projects, each with its own branch, and a ticket worked in both leaves one run folder in each under the same ticket key.

## Install

From a Core checkout, in the repository (on a branch, because the result is reviewed):

```
node <core>/tools/init/init.mjs --vault in-repo --skills repo --prefixes ACM --owners @org/leads
```

- `--prefixes` is the tracker key shape (`ACM` for `ACM-123`); a run's folder is named by the ticket key, which is how an audit finds it. A tracker whose task ids carry no prefix (an opaque id) still works: the id is the folder name, and `log.mjs brief <id>` finds it.
- `--from <Core checkout | git URL | pack folder>` is the source of the skills (default: the Core checkout that runs `init`). `--channel stable|beta` picks a git source's ref (the tag `stable`, or the branch `main`).
- `--dry-run` prints what would change and writes nothing. A second run changes nothing.
- A project with `sensitivity: restricted` is refused for `--vault in-repo` until the client has confirmed that run records may live in its repositories; `--confirm-restricted-in-repo` records that confirmation (the owner's, for that run) and `.eos/project.yaml` keeps `restricted`.
- An existing `.eos/project.yaml` is never rewritten, so a project that must keep the tests, lint, PR and tracker bindings it had in the Vault gets them by writing the file before `init` (the safety fields as they were).
- Commit the result on a branch and open a pull request: `.eos/` and `.claude/` are guarded by `CODEOWNERS` (`--owners` writes the lines).
- `init` never commits, pushes or opens a pull request.

## Update

In the repository, on a branch:

```
node .eos/core/tools/install/install.mjs update --dry-run     # the files that would change, nothing written
node .eos/core/tools/install/install.mjs update               # apply it
```

- A source is a Core checkout, a git repository whose root is a Core checkout or holds the output of `node <core>/tools/install/pack.mjs --out <folder>` (`pack.json` and `files/`), or such a folder; the plugin repository is not one (it holds the plugin layout). Installing from a Core checkout or a git source runs that source's `tools/install/pack.mjs`, so a source is trusted as the plugin is: read its diff before you accept a version.
- The source is the one the install recorded when it is a git URL. An install from a Core checkout records `local`, so pass `--from <core>` once, or run the Core's own installer: `node <core>/tools/install/install.mjs update --root <repository>` (run from a Core checkout, `--from` is that checkout; `git pull` it first).
- `--check` writes nothing and exits 1 when the install differs from the source: for a script or a CI step.
- An update runs the installer the repository already has. When the new version replaces that installer, the command says so: run it once more, so the new installer writes the settings (plan 093). Core's own installer (`--root`) needs one run.
- `status` prints the installed version, channel, source and file count.
- After an update, review the diff, commit it on a branch and open a pull request.

## What an update never does

- It touches only the files `.eos/install.json` lists. A file you edited stays and is reported (`kept`); `--force` replaces it. A file the new version no longer ships is removed only when you did not edit it.
- A skill of yours with the same name as one of ours is never overwritten: the install skips that whole skill and says so (`blocked`).
- It keeps every other key and hook of `.claude/settings.json`. It replaces only the hooks whose command runs `.eos/core/tools/`, and adds deny rules that are missing; it never removes one.
- It refuses a source older than the installed version unless `--force`, and any path outside `.claude/skills/`, `.claude/agents/` and `.eos/core/`, or reached through a link.
- `--force` replaces a file you edited or a file of yours at an installed path; it never deletes a file you edited that a new version stopped shipping.
- It does not commit, push, open a pull request or change `.eos/project.yaml` (the safety fields change only through a reviewed pull request).
- It runs nowhere by itself: no hook, schedule or session-start step updates anything. A session start only prints the installed version and the update command.

## Notes

- The two hooks run `node "$CLAUDE_PROJECT_DIR/.eos/core/tools/..."` and the session-start one exports `EOS_CORE` with a bash `export` line, as Claude Code's default shell on Windows (Git Bash) runs them; confirmed in a real session there, not on PowerShell.
- Moving a repository from `--skills plugin` to `--skills repo` leaves the `enabledPlugins` entry of the plugin in `.claude/settings.json` (an install never removes a key): remove it, or the skills load twice.

## Where a run leaves its records

A session starts with the team rules and sets `EOS_CORE` to `.eos/core` for the shell commands of the skills (the `SessionStart` hook writes it to the env file Claude Code names), so `node "$EOS_CORE/tools/..."` runs this repository's copy, from any folder and any worktree. With `--vault in-repo` a run is created under `<git common dir>/eos-artifacts/tickets/<ticket key>/runs/<playbook>-<date>-<4 hex>/`, and `node "$EOS_CORE/tools/run-log/log.mjs" brief <ticket key>` lists what earlier sessions left. Pushing the branch is a separate step the developer asks for (`tools/artifacts/sync.mjs sync <run> --push`).
