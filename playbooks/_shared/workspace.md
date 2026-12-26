# Workspace: worktrees, specs, checks and the baseline

Read when: a step makes or reuses a worktree, writes a reproduction or acceptance spec, or a check fails that the base may fail too. A run that only reads never needs it.

### 2a. Worktree recipe

Goal: each subject has one tree at the right commit, nobody else's tree is touched, and the owner's own ticket tree is used when there is one.

0. **The session's own tree first.** After `git -C <main> fetch origin`, from the session's folder (a subagent passes it as `--cwd`), run `node "$EOS_CORE/tools/playbooks/session-tree.mjs" --main <main> --key <subject> --base <ref>`. `reuse`: the owner made this tree for the ticket; use it and make no second one for that purpose. `create`: make one as below; a reason that names another key is told to the owner. A tree the run already reused is in `repos.<key>.worktree`: do not ask again, since the run's own untracked files make the tool say `create`. The `<ref>`:
   - a new branch: `--base origin/<pr_base>`. Work detached there until the go-ahead, then cut the branch in it; when the tree's own branch already has that name and the tool printed `own_commits: 0`, move it in place.
   - a commit under test: `--base <sha> --also origin/<pr_base>`, switched detached. At the end, a clean tree goes back to the branch it had, so the owner's next commit lands there.
   - an existing PR branch: a tree that has it checked out (`git worktree list`) is that tree; else `--base origin/<branch> --also origin/<pr_base>`.
   - Any other branch the owner's tool made stays where it is, never moved or deleted.
1. **Make another** only when a step needs it, and a ticket tree only after intake shows work to do: a ticket tree at the project's second `paths` glob with `*` as the subject in lower case, else `<main>-<subject>`; a detached one, for the base or a commit under test, at `<main>-<subject>-<run>-base-<sha12>`, each run keeping its own, reused only inside that run. Never inside another checkout.
2. **A new branch** starts at `origin/<pr_base>`, never at another branch, named by the conventions map, else `<fix | feat | chore>/<subject>`.
3. **Prepare** each tree once: copy the git-ignored files `.worktreeinclude` lists (never printed), or run the project's environment setup. **Dependencies:** install by default, in the tree. Link the main checkout's dependency folder only when the project's environment map says the project's builds never write into the dependency folder AND the tree's lockfile equals the main checkout's byte for byte. Nothing is installed or generated through a link (it would change the main checkout's dependencies), and the main checkout is never reinstalled.
4. **Record** the path in `repos.<key>.worktree`.
5. **Keep** every worktree: no run, phase or subagent removes one, or a linked folder inside it. They stay until the ticket is done and merged and the owner's cleanup takes them (`alert-resolution`). The final message lists each tree this run made.

### 2b. Reproduction and acceptance specs

- **Bindings**: `repro` (`dir`, `template`, optional `cmd`) is the project's reproduction folder; `e2e` (`dir`, `cmd`) its tracked browser suite; `e2e_kit` (`dir`, `catalog`) its reusable kit, `dir` Vault-relative (`projects/<id>/e2e-kit`), or `e2e` when the tracked suite is the kit.
- **Before the go-ahead** a spec is untracked, never added or committed, and never in the owner's checkout. Where it lives is your choice: the kit's `specs/tickets/<KEY>/` (the default when a Vault kit is bound), `<run>/evidence/repro/`, or the tree's `repro` folder when the runner finds specs only inside a tree. One written in a tree is copied to `<run>/evidence/repro/` and deleted from the tree before a branch is cut or switched there, so no red spec enters a fix commit or a base check.
- **After it**, the lasting regression test is tracked: the spec in the `e2e` folder when the repository has one; with a Vault kit, a unit or integration test that fails for the same reason, at its approved path; when none can, the go-ahead sheet says the regression lives only in the local kit, where CI never runs it, as an item for the owner.
- A test whose form changed is red at the base again, for the same reason, before it counts; a pass that failed before at the same state is flaky, never proof. Never weaken a spec or delete a red one to get green ([R-TEST-03]).

### 2c. Bindings and checks

- **A binding** (`project.yaml`) is one value or a map by repository key. `cmd:` run it; `skill:` invoke it, a team skill before a generic one; `recipe: "<map>, <section>"` follow that section; `kind: none` your own method; `after: <skill>` invoke it once the first is done; `adapter: <path>` is Vault-relative, wins over the skill's own text and never removes a stop. `node "$EOS_CORE/tools/run-state/ledger.mjs" defaults <run>` prints the default of each one the project leaves unbound: list those you take on the go-ahead.
- **Approved files.** The go-ahead's file list is written to `<run>/approved-files.txt` (one path or glob per line) when the go-ahead passes; before each commit and at each slice end, `node "$EOS_CORE/tools/run-state/checks.mjs" files --approved <run>/approved-files.txt --repo <worktree> --base <base sha>` lists every changed file outside it (exit 1), which reopens the go-ahead with the delta ([R-SCOPE-03]).
- **`full_suite: ci:<check>[,<check>]`**: the project's CI is the full-suite proof only when each named check completed SUCCESS at the shipping SHA of a PR that already exists. A run never pushes early to get CI.
- A bound check that does not exist at the commit being checked is never run from a newer tree, which would apply the newer rules: run that commit's own equivalent and say so, or report `not run: absent at <sha12>`.

## 3. Baseline and shared resources

1. **Baseline.** A failing check is the change's only when the base does not fail it the same way: run it once at the base SHA, in a detached tree and never in the edited one, only when it fails at HEAD.
2. **Heavy test work** (a full suite, an e2e run, a local stack, a build) runs one at a time on the machine: no dev server or e2e run starts while a full suite runs, nor a full suite while they run, because the saturated machine fails the server. Runs of one session go side by side and queue only for what one holder can have at a time (such work, a port, a service, a tree the environment map names). A long run is detached, hidden ([R-OPS-03]) and writes to a file.
3. **Machine-wide services** (a database or cache container, the main checkout's dependency folder) belong to every session: start one that is down and leave it up, named in the report (a `process` line `kept`, with its reason, when the run started it); never stop, restart, reinstall or delete one; a broken one is a blocker for the owner ([R-ASK-01]). A port another session's process holds is waited on, then asked about with its PID and command, never taken over.
