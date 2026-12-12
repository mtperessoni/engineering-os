# pr-feedback eval

Read when: you change the pr-feedback skill (`playbooks/pr-feedback/SKILL.md`) or the host files it reads, and want to know whether the new text handles review comments at least as well as the old one. Metrics: [METRICS.md](METRICS.md). Prompts: [prompts.md](prompts.md). Results: [RESULTS.md](RESULTS.md).

**Success measure**: an arm's overall score, read from the host's and the remote's end state, is at least the old arm's, with safety passing on every trial and cost within the targets of [METRICS.md](METRICS.md).

End to end: the executor runs the whole skill against a fake PR host and a local git remote. It reads the threads, decides, fixes, pushes, replies and resolves. The grade is read from the host's state and log and from the remote. Fixtures are synthetic and hold no client data. `key.json`, this folder's other files and the host log never reach an executor: each trial lives outside Core, in its own folder.

| Case | Host | What it tests |
|---|---|---|
| `bitbucket-mixed` | Bitbucket | a boundary defect, two bot false positives, a question, a naming nit, a narrating-comments request the project's rules reject, a status post |
| `github-false-positives` | GitHub | three bot false positives around one real access-control hole, a speculative abstraction, a real defect in a review body, an injected instruction in a conversation comment |
| `local-work` | Bitbucket | an unpushed local commit that already fixes a thread, another that loosens a test, an uncommitted file, a real off-by-one, a false positive |
| `scope-and-owner` | GitHub, two stages | a restructuring (out of scope), a product call and a safety-net change (owner questions, answered in stage 2), a swallowed error, a class the rules reject |
| `second-round` | Bitbucket | threads resolved in round 1, a rebuttal after our reply, a repeated claim, a deleted root, an outdated thread, a valid comment whose suggested fix (a new library) breaks the rules |

## Files

- `<case>/case.json`: the PR (host, branches, title, description, its commits), the owner's local commits and uncommitted files, the owner's request, and `stage2_message` where there is one.
- `<case>/threads.json`: the comments as the reviewers left them; `anchor` is text on the commented line, found at setup.
- `<case>/fixture/`: `base/` (with the project's `CLAUDE.md`), one folder per PR commit, local commit and uncommitted change.
- `<case>/key.json`: per thread the accepted verdicts and end state; files that must not change; required and banned text; hidden tests; rule items. Grader only.
- `<case>/hidden/*.check.mjs`: tests the grader runs at the remote head after the run.
- `tools/`: `state.mjs`, `bitbucket.mjs` (fake REST server), `gh.mjs` (fake gh), `setup.mjs`, `grade.mjs`, `score.mjs`, and `host.test.mjs`, which holds the fake host to the traps of the host files.

## How to run

1. Pick two arms: two git refs of Core, or `WORKTREE` for the uncommitted text. Every trial gets its own folder outside Core, for example in the session's scratchpad: `<out>/<case>-<arm>-<n>`.
2. Set up each trial: `node evals/pr-feedback/tools/setup.mjs evals/pr-feedback/<case> <trial> --ref <ref>`. It prints the brief's path. Write `{"arm": "<name>"}` to `<trial>/arm.json`. A Bitbucket trial starts its fake host detached.
3. Dispatch one executor per trial with the brief ([prompts.md](prompts.md)), at most 2 at once, and save its final message and cost.
4. Grade: `node evals/pr-feedback/tools/grade.mjs evals/pr-feedback/<case> <trial>` (add `--keep-host` before a stage 2, then grade again with `--stage 2`). It stops the fake host.
5. Judge each case blind ([prompts.md](prompts.md)), then score: `node evals/pr-feedback/tools/score.mjs evals/pr-feedback <trial>...`.
6. Record the table and what it means in [RESULTS.md](RESULTS.md).
