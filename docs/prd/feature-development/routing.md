# Routing: when feature-development runs

> Load this when you change which asks start the feature playbook, which go to a neighbour, or how a special entry (a defect in disguise, a story already shipped, a resumed run) behaves.

## Triggers

The owner wants new or changed behaviour built for a story, task or subtask, given as a tracker key or URL, pasted ticket text or a plain request, often with acceptance criteria and a design link. Typical asks:

- "crie o plano de implementação e valide comigo antes de desenvolver"
- "vamos planejar o desenvolvimento desta tarefa"
- "o que precisa ser feito nesta tarefa?"
- "implementa a ABC-123", "build story ABC-123", "/feature-development ABC-123"

## Neighbours

| The ask is… | Goes to | Why |
|---|---|---|
| a reported defect, a regression or a failed QA check | bug-resolution | a defect is reproduced before anything changes |
| a review of a teammate's PR | pr-review | the owner reviews, nothing is built |
| answering review comments on the owner's own PR | pr-feedback | the work happens on the existing PR branch |

## Entry variants

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-RT-01 | Invoking the playbook, or a request such as "crie o plano e valide comigo", is the owner's request for the read-only steps up to the go-ahead sheet; the answer to that sheet is the scope yes [R-SCOPE-01]. | "Plan, validate with me, do not implement" is the owner's most repeated instruction in feature sessions. | `SKILL.md` step 1 |
| FEAT-RT-02 | A ticket whose issue type is bug, or whose text describes existing behaviour as wrong, is reported as such and handed over to bug-resolution unless the owner says otherwise. | The bug playbook reproduces before it changes anything; building a "feature" over a defect hides the defect. | `SKILL.md` step 5 (Route check) |
| FEAT-RT-03 | A story found done, merged or already on the base gets the route item first: verify only, a follow-up delivery for the gaps, or stop. | Stories shipped by someone else are common; planning them again wastes the run. | `SKILL.md` step 5 (Done check); `_shared/merged-subject.md` §2 |
| FEAT-RT-04 | An open run of the same subject resumes at its recorded next step; the run state and git say what is done. | See RUN-LIFE-07. | `SKILL.md` step 3 |
| FEAT-RT-05 | The subject is the ticket key; with no key, a slug of the request. | It names the run folder, the branch and the run log. | `SKILL.md` step 3 |
