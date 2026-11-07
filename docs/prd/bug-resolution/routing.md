# Routing: when bug-resolution runs

> Load this when you change which asks start the bug playbook, which go to a neighbour, or how a special entry (analysis only, a ticket already done, a resumed run) behaves.

## Triggers

The owner hands over a reported defect: a ticket key or tracker URL, a QA comment, a pasted production error or alert, or a regression after a merge. Typical asks, in the owner's words:

- "faça o diagnóstico do problema" followed by a ticket URL
- "tente reproduzir com testes e2e e valide comigo, não precisa implementar"
- "help me diagnose, don't change anything yet: is it the UI, the BFF or the service?"
- "esse último PR quebrou os estilos, mapeie e corrija"
- "crie testes e2e para reproduzir, depois corrija com testes"

The playbook is a draft: it is reached by its command, not invoked by the model on its own (`disable-model-invocation`, set at install by `tools/install-skill.mjs`).

## Neighbours

| The ask is… | Goes to | Why |
|---|---|---|
| new or changed behaviour | feature-development | it plans acceptance specs, not a reproduction |
| a review of a teammate's PR | pr-review | the owner reviews, nothing is fixed |
| "address the comments" with the owner's own PR URL | pr-feedback | the fixes answer review threads on an existing branch |
| a feature ticket whose text describes existing behaviour as wrong | bug-resolution, handed over by feature-development's route check | a defect is reproduced before anything changes |

## Entry variants

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-RT-01 | Invoking the playbook is the owner's request to investigate: every step up to the go-ahead sheet runs without asking, and the answer to that sheet is the scope yes [R-SCOPE-01]. | The owner's most repeated instruction is "reproduce, diagnose, validate with me"; asking again before the sheet adds turns and no information. | `SKILL.md` step 6 |
| BUG-RT-02 | An analysis-only request ("don't change anything yet, just tell me where it is") runs the same steps, the reproduction included, and ends at the go-ahead or handoff sheet, which is the analysis. | "Don't change anything" forbids tracked changes, not the untracked reproduction that makes the analysis trustworthy. | `SKILL.md` S0, last paragraph |
| BUG-RT-03 | A ticket that is done, resolved or released while the bug is still reported gets a verify-only reproduction first, and the route (fix again, or stop with the facts) becomes item 0 of the go-ahead or handoff sheet. | Reopened bugs and old links are common; fixing them as if new wastes the run, and "released" is a claim to check. | `SKILL.md` step 4; `_shared/merged-subject.md` §2 |
| BUG-RT-04 | An open run of the same ticket resumes at its recorded next step; the ledger and git win over recollection. | See RUN-LIFE-07. | `SKILL.md` step 2 |
| BUG-RT-05 | The run's subject is the ticket key, else a slug of the symptom. | The subject names the run folder, the run log and the branch. | `SKILL.md` step 2 |
