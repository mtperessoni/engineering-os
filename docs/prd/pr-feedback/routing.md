# Routing: when pr-feedback runs

> Load this when you change which asks start the PR-feedback playbook, which go to a neighbour, or how a special entry (several PRs, a second round, a closed PR) behaves.

## Triggers

The owner wants the review comments on their own pull request handled, from people or bots, on Bitbucket or GitHub, one PR or several, open or merged. Typical asks:

- "address the comments"
- "solve all issues on the PR, identify the false positives and leave a comment explaining"
- "enderece os comentários em ambos os prs"
- "responde os comentários do PR #412"

## Neighbours

| The ask is… | Goes to | Why |
|---|---|---|
| a review of someone else's PR | pr-review | the owner reviews; nothing is fixed |
| a ticket that reports a defect | bug-resolution | a defect is reproduced before anything changes |
| a ticket that asks for new behaviour | feature-development | it plans acceptance specs and slices |
| only merge conflicts | none of these | there are no review threads to triage |

## Entry variants

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-RT-01 | Invoking the playbook is the request to read and triage; the owner's answer to the feedback sheet is the scope yes [R-SCOPE-01]. | Reading and triage change nothing; the owner decides before any edit. | `SKILL.md` S0.1 |
| FB-RT-02 | The PR's repository must match a repository of the resolved project; otherwise the run stops and says so [R-PROJ-01]. | Another project's PR is read with the wrong maps. | `SKILL.md` S0.2 |
| FB-RT-03 | Several PRs in one request ("ambos os prs") get one run each, in the order given, one at a time; their sheets print together, every item prefixed by its PR (`412/3.1A`). | One answer line covers both PRs without ambiguity. | `SKILL.md` S0.2 |
| FB-RT-04 | When the only runs of this PR are closed, a second round starts as a new run linked to the previous one, and only threads with activity after the previous replies, or never answered, appear on its sheet. | Reviewers never get answers to threads they already closed. | `SKILL.md` S0.2; `references/comments-capture.md` (Second round) |
| FB-RT-05 | An open run of this PR resumes at its next step; its side-effect records, not memory, say which commits, pushes, replies and resolves are done. | A resumed run must never post twice (RUN-LIFE-10). | `SKILL.md` S0.2 |
| FB-RT-06 | The subject is `pr-<repo key>-<n>`. | It names the run folder and the run log. | `SKILL.md` S0.2 |
