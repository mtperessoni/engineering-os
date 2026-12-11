# Retrieval suite

Does the folder-index tree (`INDEX.md` files, [context-loading §3](../../docs/architecture/context-loading.md#3-selection-protocol-part-of-the-l0-bootstrap)) help an agent find the right file, and do the targets of plan 070 D2 hold (about 30 lines per index, at most 3 hops)? Ten questions a developer would ask about Core, each with the one file that answers it, asked with and without the generated indexes.

**Arms.** `with-index` is the tree as it is; `no-index` is the same tree minus every generated `INDEX.md` (one holding the generator's markers), curated indexes left. Both drop `evals/retrieval/` so no trial can read an expected answer. The agent is told nothing about indexes: the arms differ only by the files, and the retrieval protocol reaches the agent through `rules/bootstrap.md`, imported by the arm's `CLAUDE.md` like any run. `prepare-arms.mjs` makes the two arms as git refs, so the runner needs no change of kind.

**Case.** `<case>/case.yaml` (`suite: retrieval`, `cwd: core`: a copy of the arm's rules, playbooks, docs and agents), `prompt.md` (the question), `graders/01-found.md` (a code grader: `grade.mjs --expect <file> [--alt <file>]`). It passes when the trial Read the expected file or an alternate; it records the Read, Grep and Glob calls and the tokens up to that Read. Bash and PowerShell are denied to the harness, so the search is Read, Grep and Glob.

**Run** (from the Core repository; needs `CLAUDE_CODE_OAUTH_TOKEN` or `ANTHROPIC_API_KEY`, never a copied credential):

```
node evals/retrieval/prepare-arms.mjs        # prints with-index=<ref>,no-index=<ref>
node tools/eval/runner.mjs run --suite retrieval --arms <that line> --trials 1 --max-turns 30 --max-min 8 --out <dir> --harness "claude --disallowedTools Bash,PowerShell"
node evals/retrieval/summarize.mjs <dir>/results.jsonl
git update-ref -d refs/eos-eval/retrieval/with-index   # and no-index, when done
```

The caps are the skill-case caps of [formats-and-runner §5](../../docs/standards/evaluation/formats-and-runner.md#5-cost-control) (30 turns, 8 minutes); the runner enforces turns and time, not tokens. Results: `results/<date>.md`. Tests: `tools/eval/retrieval.test.mjs`.

**Not here: prompt to skill triggers.** Every Core playbook sets `disable-model-invocation`, so none triggers on its own and there is nothing to measure.

| Case | Expected file | Area |
|---|---|---|
| `c01-publish-core-checks` | `docs/architecture/stores-and-layout.md` | architecture |
| `c02-untrusted-clones` | `docs/architecture/security-and-privacy.md` | architecture |
| `c03-agent-profile-format` | `docs/architecture/agents-and-orchestration.md` | architecture |
| `c04-knowledge-entry-size` | `docs/standards/knowledge-entry.md` | standards |
| `c05-eval-trial-caps` | `docs/standards/evaluation/formats-and-runner.md` | standards, evaluation |
| `c06-loop-five-parts` | `docs/standards/playbook-authoring/loops.md` | standards, playbook-authoring |
| `c07-bug-final-verification` | `playbooks/bug-resolution/references/go-ahead-to-finish.md` | playbook references |
| `c08-review-fresh-refuter` | `playbooks/pr-review/references/phases/p1-p3-find-refute.md` | playbook phases |
| `c09-merged-subject` | `playbooks/_shared/merged-subject.md` | shared |
| `c10-watch-after-push` | `playbooks/_shared/watch.md` | shared |
