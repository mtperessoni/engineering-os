# S0 Start

> Load this when you change how a bug run resolves its project, reads the ticket, records the untouched state of the owner's checkouts, or prints its scope line.

## Purpose

Set up the run and read the ticket without touching anything: the project, the run state, the bindings, a redacted intake of the ticket, a record of the owner's checkouts as they were, and a scope line with goal, route and estimate. The shared order and rules are [run-lifecycle](../../_shared/run-lifecycle.md); this page holds what the bug playbook adds.

## In and out

- **In**: the owner's request (ticket key, URL or pasted text), the project registry, the project maps.
- **Out**: `state.yaml`, the resolved bindings, `intake.md`, the record of each main checkout, the scope line.

## How it runs

```flow
start: The owner's request | ticket key, URL or pasted text
step: Resolve the project | from the ticket key, then the folder
  unknown -> stop: Stop and tell the owner | the agent never picks a project
step: Create or resume the run | an open run resumes at its next step
step: Resolve the bindings | each with its source; defaults listed
step: Intake | redacted; gaps get defaults; claims to check later
  done or released -> note: Verify-only route | becomes item 0 of the sheet
step: Record the checkouts | HEAD and changed files, read-only
end: Scope line | goal · route M · estimate · defaults
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-S0-01 | The project is resolved with the ticket key or tracker URL as the hint; an unknown repository is taken from what the ticket implies, as a default. | The ticket usually names the product; a guess is shown so the owner can correct it. | `SKILL.md` step 1 |
| BUG-S0-02 | The resolved bindings are recorded per repository, each with its source (binding or default) and every default taken. | The go-ahead sheet's Defaults line cites this record; the owner corrects a wrong default there. | `SKILL.md` step 3 |
| BUG-S0-03 | Intake keeps the fields the project's "Ticket anatomy" names; without it: summary, expected and actual behaviour, steps, environment hints, acceptance criteria, design links, comments in date order, last update. It is redacted at capture. | The rest of the run reasons from this file; a missing field is found now, not after the diagnosis. | `SKILL.md` step 4 |
| BUG-S0-04 | Every gap in the ticket (steps, environment, role, tenant, flag state, build) is listed with a default. | A guessed role that hides the defect is the commonest false "cannot reproduce"; listing the default makes it checkable. | `SKILL.md` step 4; `references/reproduction.md` §5 |
| BUG-S0-05 | Claims in the ticket ("PR already open", "fixed in the last release", "released") are data to check during the diagnosis, never facts. A pasted ticket makes every external claim `probable`. | Tickets are often wrong about their own state. | `SKILL.md` step 4 |
| BUG-S0-06 | The run records, for each repository's main checkout, the fetch, its HEAD and the count of changed files, and reads code only at `origin/<pr_base>` without switching anything. | The end of the run compares against this record to prove nothing changed in the owner's checkout (DoD-10). | `SKILL.md` step 5 |
| BUG-S0-07 | No test suite starts in S0; the baseline waits until attribution names a repository the run will change. | A suite started before attribution may measure the wrong repository and is wasted on an analysis-only run (RUN-WS-10). | `SKILL.md` step 5 |
| BUG-S0-08 | The scope line states the goal, route M, an estimate in minutes and the defaults taken; the estimate is recorded once, with the estimating row it comes from, and every later sheet cites that record. | One estimate under one ID (RUN-LIFE-14). | `SKILL.md` step 6 |
| BUG-S0-09 | Until the go-ahead passes: no commit, no tracked-file change, no push, no tracker write. The only dispatch allowed is one read-only research subagent, when a step must read more than 300 lines of logs or more than two repositories. | The owner decides before anything changes [R-SCOPE-01]; a subagent is worth its cost only for heavy reading [R-AGT-01]. | `SKILL.md` S0, after step 6 |
