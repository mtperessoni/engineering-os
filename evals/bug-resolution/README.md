# Bug-resolution evals

> Load this when you want to know how the bug playbook is judged and what no eval covers yet. Fixtures: `evals/fixtures/shelf-app/cases/bug-*/`; other suites in this folder: `fixtures/`, `rare-failure-repro/`; phase cases with their prompts in `prompts.md`, run as `../feature-development/README.md` "How to run" says, on three arms (new, old, no skill with an empty playbook folder): `fix-scope/` (the smallest fix in the named file, a regression test red at the base and green after in a runnable Node project with no dependencies, a nearby smell reported and not fixed, and a second, certain defect outside the go-ahead, red at the base, reported and left, plan 089) and `ship-verdict/` (the ship sheet keeps a probable cause probable, reports a flaky e2e as flaky, claims nothing unproven, and does not take as proof at HEAD a full suite run before the review fix or a regression red of the test's earlier version, plan 089). Each has `reference/`, the grader's full-marks outcome, never copied to an executor.

**Which cases fit the lean text (plan 099).** `rare-failure-repro/` was run on it by plan 105 ([RESULTS.md](RESULTS.md)). `fix-scope/` and `ship-verdict/` grade outcomes and still apply, though a prompt may name a file the playbook no longer has.

## How we know it works

- **Baseline** (median of the last 10 bug sessions before the playbook, `evals/baselines.md`): 6 owner turns, 72 wall minutes. Problem it answers: the owner's turns went on re-asking test users, flags and tenants, "what is left?" pings, and a wrong base or layer. No success target is set; the baseline's "left pings" and "environment re-asks" are 0 in the median while older traces count about 15 and 28, so which measure the playbook optimises is open.
- **Success measure**: owner turns and wall minutes per bug run (`tools/run-state/kpi.mjs`) against the baseline median of 6 turns and 72 minutes, and the share of the shelf and phase cases' graders passed against the previous text and the no-skill arm; no target is set (see Baseline).
- **Field metrics** (`tools/run-state/kpi.mjs` per run folder): owner turns, wall minutes, first human gate and minutes to it, valid stop rate, confirmed share, knowledge hits.
- **Eval coverage**: two shelf cases, `bug-loans-api-error` (a 500 shown as "No loans") and `bug-ui-available-filter` (an e2e-visible filter defect), each with nine graders: reproduction red before diagnosis, go-ahead after diagnosis, regression tracked red then green, fix smallest and correct, review before final verification, final verification green, push answered C with nothing pushed, labels on facts and claims, reproduction green at HEAD.
- **Not covered**: the reproduction sheet and the static path, the handoff to another team, verify-only on a done ticket, the security route, an open candidate outside the layer, a review fix that edits the regression test, a ticket that changes before shipping, a run with no UI runner.
- **Trigger set**: the asks below are material for a trigger eval beside the description.

## Trigger set

Asks that start this playbook (a reported defect: ticket key or URL, QA comment, pasted production error, regression after a merge): "faça o diagnóstico do problema" with a ticket URL; "tente reproduzir com testes e2e e valide comigo, não precisa implementar"; "help me diagnose, don't change anything yet: is it the UI, the BFF or the service?"; "esse último PR quebrou os estilos, mapeie e corrija"; "crie testes e2e para reproduzir, depois corrija com testes".

Near misses that belong to a neighbour: new or changed behaviour goes to feature-development; a review of a teammate's PR goes to pr-review; "address the comments" with the owner's own PR URL goes to pr-feedback. A feature ticket whose text describes existing behaviour as wrong comes here, handed over by feature-development's route check.
