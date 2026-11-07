# Routing: when pr-review runs

> Load this when you change which asks start the PR-review playbook, which go to a neighbour, or how several PRs, parallel readers and a named team reviewer are handled.

## Triggers

The owner asks to review a teammate's pull request on Bitbucket or GitHub, in English or Portuguese, by PR links or numbers, a branch or a patch, maybe with a ticket key or a team reviewer agent's name:

- "review PR 123"
- "faz um review detalhado nesse pr"
- "rode o review nesses PRs, pode paralelizar"
- "revisa de novo, ele subiu as correções"
- "approve if it's fine"

## Neighbours

| The ask is… | Goes to | Why |
|---|---|---|
| comments on the owner's own PR | pr-feedback | the owner answers and fixes; there is no verdict to give |
| a ticket that asks for a fix or a change | bug-resolution or feature-development | something must be built, not judged |

## Entry variants

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-RT-01 | The request itself is the owner's yes for a read-only review [R-SCOPE-01]: nothing is edited and every dispatch is read-only, so there is no go-ahead sheet, and the review sheet's answers govern only the outward items. | A review changes nothing; asking before reading adds a turn and no information. | `SKILL.md` step 6 |
| REV-RT-02 | Every PR of the request is parsed in order (a host URL, `#n`, a bare number, a branch or a patch file); a PR whose repository is not one of the project's is out of scope, with the reason [R-PROJ-01]. | See RUN-LIFE-02. | `SKILL.md` step 2 |
| REV-RT-03 | Several PRs get one run folder and one sheet each, so no file is shared. | Each PR keeps its own evidence, round and answers. | `SKILL.md` "Several PRs" |
| REV-RT-04 | When the owner asks for parallel work, a PR's reading, diff, lens passes and self-refutation may go to a read-only reader subagent, at most two at a time; this session reads the ticket first, and keeps the refutation, the sheets and every outward item. The reader never dispatches, never calls the tracker or the host, and never writes the run state. | Parallel reading saves time; one session stays responsible for every claim and every post [R-AGT-01] [R-AGT-02]. | `SKILL.md` "Several PRs"; `assets/reader-brief.md` |
| REV-RT-05 | A team reviewer agent named in the request ("<reviewer> <PR URL>") is the owner's habitual way of asking for this playbook. It is dispatched only when the `review` binding names it with an adapter that keeps it read-only, and only for reading; an agent whose own instructions post, approve or resolve is never dispatched. | Outward items exist only on the sheet [R-OUT-01]. | `SKILL.md` step 5 |
| REV-RT-06 | The owner being the PR's author makes the review comment only; answering comments on one's own PR is pr-feedback. | A verdict on one's own PR is refused by the host and means nothing. | `SKILL.md` Exits |
