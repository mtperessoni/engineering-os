# Routing: when ticket-tester runs

> Load this when you change which asks start the ticket-tester playbook, which go to a neighbour, or how a special entry (a partial test, a merged PR, a resumed run) behaves.

## Triggers

The owner hands over a ticket whose implementation exists and asks for it to be tested: a ticket key or tracker URL, often with a PR or branch, sometimes a design link. Typical asks:

- "testa a ABC-123 e garante que todos os ACs estão implementados"
- "roda os e2e e confirma que build e testes estão verdes para esse PR"
- "valida a API dessa tarefa e vê se os testes do projeto batem com os ACs"
- "confere se o layout está igual ao design"
- "QA this PR against its ticket", "/ticket-tester ABC-123"
- "retesta a ABC-123", after a fix of the findings of an earlier run (TT-RT-06)

Like the other playbooks while in draft, it is reached by its command, not invoked by the model on its own (`disable-model-invocation`, set at install by `tools/install-skill.mjs`).

## Neighbours

| The ask is… | Goes to | Why |
|---|---|---|
| build or change the behaviour the ticket asks for | feature-development | it plans, builds and proves; its own final verification covers the criteria of its own change |
| a defect: a failed QA check, a regression, a production error | bug-resolution | a defect is reproduced, diagnosed and fixed; a ticket-tester `FAIL` finding is handed there on the owner's answer |
| read a teammate's PR and comment on it | pr-review | it reads the code and drafts comments; the tester executes the behaviour. Both may run on the same PR |
| answer review comments on the owner's own PR | pr-feedback | the work is replying and fixing on an existing branch |
| a feature run of the same ticket is still open | that run's final verification | it already proves every criterion at its HEAD; the tester adds an independent pass only when the owner asks for one |

## Entry variants

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-RT-01 | Invoking the playbook is the owner's request for a read-only test run: every phase up to the final sheet runs without a go-ahead, and nothing tracked changes in the run at all [R-SCOPE-01]. | Testing changes nothing the owner owns, like pr-review; asking for permission to test adds a turn and no information. | `SKILL.md` step 7 |
| TT-RT-02 | A partial ask ("só o layout", "só a API") runs the named phase and still runs P2; the verdict carries `(partial: <phases not run>)`. | A layout or API verdict on code that does not build would mislead; the label stops a partial pass from reading as a full one. | `SKILL.md` steps 2, 22 |
| TT-RT-03 | A ticket whose PR is already merged is tested at the merge commit on the fetched base, and the scope line says so. | QA after the merge is common, and the merge commit is what ships. | `SKILL.md` step 5; `_shared/merged-subject.md` |
| TT-RT-05 | The run's subject is the ticket key, else a slug of the PR or branch name. | The subject names the run folder and the run log. | `SKILL.md` step 2 |
| TT-RT-06 | An ask to test again ("retesta", "re-test") when the last closed ticket-tester run of the subject ended `FAIL` or `BLOCKED` starts a re-test of it: a new run with `previous:` set, planned as TT-P1-11 says. | After a fix the owner wants to know whether the findings are gone, at the cost of what changed, not of a whole new run. | `SKILL.md` step 2; `references/test-plan.md` §7 |
| TT-RT-07 | An ask to test when the last closed ticket-tester run of the subject closed `partial` or `abandoned` continues it, unless the owner asks for a run from zero: a new run with `previous:` set, whose checks and rows confirmed at an unchanged commit are reused. | A run stopped by its budget or by a hand-back had already proved part of the ticket; planning from nothing paid for that twice. | `SKILL.md` step 2; `references/test-plan.md` §7 |

An open run of the same subject resumes at its recorded next step, as RUN-LIFE-07 says for every playbook; the tester adds nothing to it.
