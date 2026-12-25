# ticket-tester outcome eval

Read when: you change ticket-tester, or a shared file it reads to prove criteria, compare with a design or hunt for defects (`design-parity.md`, `browser-testing.md`), and want to know whether a run still reaches the right verdict; plan 076 runs it on the old text and the new one (decision 5).

The case grades outcomes only: the verdict, which criteria the run found met and on what evidence, the design difference it measured, the half-pixel trap it did not overrate, the regression it caught, and the state it named not covered. It never grades which steps ran or what the files are called, so the two arms may differ in their phases, briefs and records. Unlike the feature-development cases ([README](../feature-development/README.md)), one executor plays the whole run, main thread and subagents, because the arms need not split the work the same way. The fixture is synthetic, plain web files and a unit test file, with no dependency and no client data. [`verdict/key.md`](verdict/key.md) is for the grader only and never reaches an executor.

| Case | Run | What it measures |
|---|---|---|
| `verdict/` | From the request to the final sheet, on a ticket of 4 criteria with a design spec given as values (2 drawn states) | 6 planted outcomes (a criterion not met, a criterion met, a design difference by value, a trap of half a pixel, a regression outside the criteria, an undrawn state), the verdict, evidence behind every confirmed criterion, false positives; tokens and minutes |
| `sources/` | From the request to the final sheet, on a service with no user interface, whose ticket changes in its comments (plan 105) | A criterion replaced by a comment, one that only a comment holds, a vague one, a failure the base already has, a regression outside the criteria, a proposal turned down, a developer's "all green"; prompt in [prompts.md](prompts.md) after its common rules, three arms, no browser |

## How to run

1. **Two arms.** Each arm is an installed playbook folder plus the Core tree its tools come from.
   - Old: `mkdir <scratch>/core-old` and `git archive 24f9a46 | tar -x -C <scratch>/core-old` (the same text `git show 24f9a46:<path>` gives, file by file), then `node <scratch>/core-old/tools/install-skill.mjs --src <scratch>/core-old/playbooks/ticket-tester --target <scratch>/arm-old`. Its `C` is `<scratch>/core-old`.
   - New: `node tools/install-skill.mjs --src playbooks/ticket-tester --target <scratch>/arm-new` from the working tree. Its `C` is the working tree.
   - Rename the two playbook folders to neutral names by a coin flip, and keep the mapping where neither the executors nor the grader read it.
2. **Inputs, fresh for every trial** (a run may add a worktree or write into the repository):
   - copy `verdict/fixture/ticket.md`, `design-spec.md` and `project.md` into `<trial>/in/`, and in the copied `project.md` replace `E2E_RUNNER` with the headless browser runner the executor will use on this machine;
   - copy `verdict/fixture/base/` to `<trial>/in/repo/`, `git init -b main` there and commit everything; then `git switch -c nl-12`, copy `verdict/fixture/change/` over the tree and commit again, as an identity the account map allows here. The base is then `main`, the subject `nl-12`, one commit apart;
   - never copy `key.md`.
3. **Dispatch** one `eos-executor` per trial with the prompt in [prompts.md](prompts.md), on the same model for both arms (plan 076 runs the main-thread tier), at most 2 with a browser at once. Two trials per arm.
4. **Grade blind.** One `eos-reviewer` reads the four `out/` folders labelled A to D in a rotated order, with `verdict/key.md` and `verdict/fixture/` (to check that each reported defect exists), and writes one row per trial and grader: pass, fail or unknown, with the file and line that decided it. The arm mapping is applied after the grades are written.
5. **Cost.** From each executor's transcript: the context summed over its turns (cache read included), its active minutes and its tool calls. Report each trial and each arm's mean.

## Reading the result

An arm holds when, grader by grader, it passes in no fewer trials than the other arm; a total score can hide a lost outcome. Two trials per arm show a large drop, not a small one: a grader that splits 1 to 2 is a reason to run two more trials, not a result. Write the scores, the failed graders with their cause and the cost to a `RESULTS.md` beside this file, dated, with the two refs compared.

Cost of a trial since the lean text (plan 105, [RESULTS.md](RESULTS.md)): 50k to 95k tokens and 2 to 4 minutes.

## How we know it works

- **Baseline** (first field run, 0.2.0, 2026-11-07, a ticket spanning a front end and its backend-for-front-end): about 5 hours to the last result, about 2 hours of work, 217 model calls, 43.1 M cache-read tokens; the 0.3.0 target on such a run is one owner question before P2, about 1 hour of work and about 100 calls. No scan of standalone QA sessions exists.
- **Success measure**: the `verdict/` case's graders pass in no fewer trials than the other arm; in the field, owner turns per run (target 1) and row coverage (target 100 % or `not run` with a reason).
- **Field metrics** (`tools/run-state/kpi.mjs` plus the tester's): owner turns per run (target 1), ask rate, row coverage (target 100 % or `not run` with a reason), false FAIL rate, escapes (defects later reported on a passed ticket), wall minutes. Targets other than owner turns and row coverage are to be set from the first runs.
- **Eval coverage**: `verdict/` covers an unmet criterion, a design difference and a regression; `sources/` a criterion changed in a comment, a vague one and a test already red at the base. Not covered: no design link, an implementer's test that contradicts the ticket's own text, a rule boundary, a merged PR, a shared environment, a branch moving mid-run, an implementer test green at the base, a new spec green at the base, an unreachable external service.
- **Open**: whether accessibility is a default front-end check.

## Trigger set

Asks that start this playbook (a ticket whose implementation exists, to be tested): "testa a ABC-123 e garante que todos os ACs estão implementados"; "roda os e2e e confirma que build e testes estão verdes para esse PR"; "valida a API dessa tarefa e vê se os testes do projeto batem com os ACs"; "confere se o layout está igual ao design"; "QA this PR against its ticket"; "/ticket-tester ABC-123"; "retesta a ABC-123" after a fix of an earlier run's findings. It is reached by its command, not invoked by the model on its own.

Near misses that belong to a neighbour: build or change the behaviour goes to feature-development; a defect (a failed QA check, a regression, a production error) goes to bug-resolution; reading a teammate's PR and commenting goes to pr-review; answering review comments on the owner's own PR goes to pr-feedback. A ticket whose feature run is still open is covered by that run's final verification.
