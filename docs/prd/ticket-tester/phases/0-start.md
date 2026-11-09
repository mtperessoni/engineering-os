# S0 Start

> Load this when you change how a ticket-tester run resolves its project, reads the ticket, decides what surface it tests, fixes the commit under test, or prints its scope line.

## Purpose

Set up the run and read the ticket without touching anything: the project, the run state, the bindings, a redacted intake, the surface the change reaches (front-end, back-end or both), the exact commit under test, and a scope line. The shared order and rules are [run-lifecycle](../../_shared/run-lifecycle.md); this page holds what the tester adds.

## In and out

- **In**: the owner's request (ticket key, URL or pasted text; optionally a PR, a branch or a design link), the project registry, the project maps.
- **Out**: `state.yaml`, the resolved bindings, `intake.md` (with its `Sources`), the subject commit per repository, the surface, the scope line.

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| TT-S0-01 | Intake keeps the fields the project's "Ticket anatomy" names; without it: summary, description, the acceptance criteria as written and in their order, business rules stated anywhere (description, comments, subtasks, linked documents), design links, linked PRs and branches, comments in date order, last update. It is redacted at capture (RUN-SAFE-01). | Criteria often live in comments or subtasks; the tester can prove only what intake captured. | `SKILL.md` step 4 |
| TT-S0-08 | Intake also reads the other requirement sources when they exist: the approved acceptance items and out-of-scope item of the last closed feature-development run of the subject, the my-* grooming state (criteria, Scope Out, pendencies), and the documents the ticket links. Each is listed with its path and date, or `none`. | "Everything that was asked" is spread over the ticket, the approved plan and the grooming; a tester that reads only the ticket can pass a change that misses an approved item. | `SKILL.md` step 4; `references/test-plan.md` §0 |
| TT-S0-02 | The subject under test is one commit per repository: the PR head named in the ask, else the PR linked from the ticket, else the branch named; it is fetched and read in a detached tree at that commit (RUN-WS-01, RUN-WS-02). No candidate, or several, is a G-ASK item. | A result is worth something only for the commit that ships; testing a moving branch or the owner's checkout proves nothing reproducible. | `SKILL.md` steps 5, 14 |
| TT-S0-03 | The run classifies the surface from the diff's paths and the ticket: front-end when a screen a user sees changes, back-end when an endpoint, job or rule changes without a screen, or both. The surface decides which P3 methods run and whether P4 runs. | A layout check on a back-end change, or an API pass on a styling change, spends the run on nothing. | `SKILL.md` step 6 |
| TT-S0-04 | Each claim the ticket or the PR makes about its own quality ("tested", "all green", "matches the design", "done") becomes a row or a check of the plan, and the report says whether it held. | Checking those claims is the reason the tester exists; a claim left unchecked would read as endorsed. | `SKILL.md` steps 4, 8; `references/test-plan.md` §1 |
| TT-S0-05 | The scope line states the goal, the surface, the subject commit per repository, the number of criteria found, whether a design link was found, the estimate and the defaults taken. | The owner sees at once what will be tested and can correct a wrong subject before minutes are spent. | `SKILL.md` step 7 |
| TT-S0-06 | The run never commits, changes a tracked file or pushes; the only writes outside the run folder and the detached trees are the final sheet's answered items. | The run is read-only by request (TT-RT-01); anything that changes a repository is its own delivery (TT-P5-05). | `SKILL.md` Never; step 25 (DOD-6) |
| TT-S0-07 | Before P1 the only dispatch allowed is one read-only research subagent, when a step must read more than two repositories or long logs [R-AGT-01]. From P1 on, the plan, proof and fix phases each run in one subagent at a time, with the type its phase file names. | A subagent is worth its cost only for heavy reading, and the phases from P1 on are the run's heaviest. | `SKILL.md` step 7; `references/phases/p1-plan.md`, `p2-p4-prove.md`, `p6-fix.md` |
