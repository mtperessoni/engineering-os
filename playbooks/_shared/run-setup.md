# Run setup: several subjects, roots by mode, missing-binding defaults

Read when: the request names more than one subject (§1a), the resolver printed no root line or a root's path is in question (§1b), or a binding the run needs is missing (§2d).

Part of the run contract: §1a, §1b, §2d.

## 1a. Several subjects in one request

Read when: the request names more than one subject (several tickets or PRs).

Several subjects (several tickets) are one run each, all driven from the main thread (§1). Each run hands its phases to subagents as its playbook says, independent ones in parallel within the project's `overrides:` width (`$EOS_CORE/docs/standards/working-defaults.md` §3), and the runs go side by side. Two runs queue only for a resource both need that one holder can have at a time: a port, service or tree the environment map names as single-holder (`shared/workspace.md` §3 item 8), or a local stack at a commit the other run serves. Work that loads this machine queues across the session's runs the same way: a local stack, a local build and a full suite never overlap the way `shared/workspace.md` §3 item 6 forbids, two local stacks never bind one port, and at most two local stacks run at once unless the environment map names another number for this machine. A run against a deployed environment holds none of these, so it never waits for another run.

## 1b. Named roots by mode

Read when: the resolver printed no root line, or a root's path is in question.

`external` mode (the default): `<knowledge>` and `<method>` are `<Vault>/projects/<id>/`, `<artifacts>` is `<Vault>/projects/<id>/tickets/`, `<project_file>` is its `project.yaml`. `in-repo` mode (the repository holds `.eos/project.yaml` with `mode: in-repo`; no Vault is needed): `<knowledge>` is `<repo>/.eos/knowledge/`, `<method>` is `<repo>/.eos/method/`, `<artifacts>` is `<git common dir>/eos-artifacts/tickets/` (shared by every worktree of the clone), `<project_file>` is `<repo>/.eos/project.yaml`.

## 2d. Missing-binding defaults

Read when: a binding the run needs is missing (the project binds none, or no entry for the repository key).

The default per binding, taken instead of a stop (§2). `node "$EOS_CORE/tools/run-state/ledger.mjs" defaults <run>` prints each one that applies, per repository, with the fact it rests on (a binding the project leaves unbound, limited to the ones bug-resolution uses for its runs and all of this list for any other playbook; `none` when all are bound); the go-ahead's Defaults taken line copies those items, so the agent never works them out:
  - `tracker`: `kind: none`; the owner pastes the ticket (external claims `probable`); no ticket comment is drafted.
  - `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`: the project binds its commands, per repository; a missing one comes from `bindings.check_defaults` when the project keeps one, never from a guess at its tooling. None: the tool prints the row `not run: no <check> bound`, the ship sheet lists it as a default, and a command the repository's `AGENTS.md`, `CLAUDE.md` or README names is proposed to the owner to bind, not run as if bound. `lint_files` (optional): a pattern, or one per repository, of the changed files the lint command can read; `verify.mjs` hands the linter only those, so a changed stylesheet or image never fails it (plan 082). `build_cmd`: none; the build runs only when bound. `env_traps` (optional): a list, or one per repository, of texts or patterns the runner prints when the environment failed; with `verify.mjs`'s built-in signs (a refused connection, a name that does not resolve), a match stops the batch as environment (working-defaults §8 T-B8). None: the built-in signs only. `output_dirs` (optional): folders the runner writes into inside the tree, beyond `test-results`, `playwright-report`, `blob-report`, `coverage` and `.nyc_output`; their untracked files do not make the tree unclean (T-B3), while any other untracked file does.
  - `lib_manifests`: a list of file names that mark a library's folder. `<lib>` in a check command fills with the nearest folder of the changed file that holds one, else the file's first folder; across two libraries it stays unfilled and the check is refused.
  - `workspace`: §2a. `repro`: `kind: none`, drafted under `<run>/evidence/repro/` and placed untracked in the detached tree when its runner needs it there (§2b). `e2e`: the repository's own browser suite, found by its runner config (for example the test folder of the runner's config); none found means no UI runner is bound (§2b). `design`, `ac_verify`: `kind: none`. `review` lenses: none, core passes only.
  - `plan_dir`: none; the plan stays `<run>/work/plan.md`. Never create a `changes/` folder in a team repository: the plan location is the team's choice, not the playbook's.
  - `pr`, or `pr_api.ep` for `route: rest`: every PR-host write stops at its sheet as `X-DEP`; reads still run with the host procedure.
  - `pr_base`: the remote's default branch (`git symbolic-ref refs/remotes/origin/HEAD`), marked as a default on every sheet that shows it, because a wrong base is the most expensive mistake of a PR. When that ref cannot be read, the tool prints `unknown` and the go-ahead sheet asks the owner; it is never guessed.
