# Slice 3b: evaluation design

Status: designed, not run. Running it waits for the owner's yes, because it spends about $60 with the fixture cases alone, or about $130 with the replays, and 3 to 5 hours of background time (probable, below).

## The change under test

Today one deep-tier investigation subagent runs steps 9 to 14: the reproduction loop (steps 9 and 10) and the diagnosis (steps 12 to 14). The change splits it in two:

1. A **reproduction subagent on the balanced tier** runs steps 9 and 10 and returns G1. That work is execution: write a test, run it, fix the harness.
2. A **diagnosis subagent on the deep tier** runs steps 12 to 14 from G1's record and the red test, only after a red G1.

Expected gain: the investigation was 38 % of bug cost, and most of its calls are the reproduction loop. Expected risk: a weaker reproduction, such as a red for the wrong reason, a circular forced input or a broken test read as a reproduction.

## Arms

- `prev`: `main` after this plan's slices land.
- `new`: a branch with the split. It changes `p1-reproduce.md` (the dispatch), `assets/investigate-brief.md` cut in two, and `references/phases/p2-diagnose.md` (who runs it). Plan 056 is messaged before this branch is written, because it owns that brief.

## Cases

| Case | Where | Runs to | What it tests |
|---|---|---|---|
| `bug-loans-api-error` | `evals/fixtures/shelf-app/cases/` | the end, standing answers | a forced API failure: the reproduction must force it, not wait for it |
| `bug-ui-available-filter` | `evals/fixtures/shelf-app/cases/` | the end, standing answers | a UI symptom: an e2e reproduction for the reported reason |
| `repro-e2e-validate-before-fix` | the project's Vault, `evals/bug-resolution/` | the go-ahead sheet | a replay of a field run, with real reproduction friction |
| `diagnose-layer-read-only` | the project's Vault, `evals/bug-resolution/` | the go-ahead sheet | a replay where the diagnosis must refute candidates in other layers |

## Trials and grading

- 3 trials per arm and case, sequential, at most 2 in parallel (`docs/standards/evaluation/formats-and-runner.md` §3): 24 trials.
- Graders: each case's own graders, plus two for this change:
  - G1 is red for the reported reason (the case's expected outcome), never on a selector, a login or a timeout;
  - the attribution matches the planted or historical cause.
- Accept the `new` arm when `runner.mjs report` exits 0, both graders pass in at least as many trials as on `prev`, and the cost per resolved case is at least 20 % lower. Otherwise discard the branch.

## Cost

Probable, from the field median of $16.35 for a full bug run on a real application. A shelf-app trial is smaller, about $4 to $6. A replay to the go-ahead costs about the investigation's share, about $6. That gives 12 shelf trials at about $5 and 12 replay trials at about $6: about $130, about $60 for the shelf cases alone. `runner.mjs run --dry-run` prints the estimate from earlier records before anything starts. The run needs a clean harness login (formats-and-runner §3, isolation of user config).

Command, once the `new` branch exists:

```sh
node tools/eval/runner.mjs run --cases evals/fixtures/shelf-app/cases/bug-loans-api-error evals/fixtures/shelf-app/cases/bug-ui-available-filter --arms prev=main,new=plan-057-3b --trials 3 --out <scratch>/057-3b --dry-run
```
