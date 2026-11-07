# S0 Scope

> Load this when you change how a doc audit sets its scope and estimate.

## Purpose

Settle what is audited and how long it should take, before any check runs. The scope rules are on [routing.md](../routing.md); this page holds the estimate and the scope line.

## How it runs

```flow
start: The request
step: Project or Core | Core's "unregistered" exit is expected
step: The run | subject is a slug of the scope
step: The scope | from the request, else the default
  outside the project -> note: Listed as out of scope, with the reason
end: Scope line | paths, document count, estimate with its drivers
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-S0-01 | One evidence record holds the scope's paths, the document count, the estimate with its drivers and the budget output; the scope line and the report cite it. | One estimate under one ID (RUN-LIFE-14). | `SKILL.md` step 4 |
| DOC-S0-02 | The estimate starts from about 1 minute per document for the mechanical triage and about 4 per document read in the judgment pass, plus the fixes the sheet estimates, until field runs recalibrate them. | The stop point needs a number tied to the scope's size. | `SKILL.md` step 4; `_shared/estimating.md` |
| DOC-S0-03 | The scope line prints the goal, the scope, what is out of scope, the estimate and the defaults, each fact labelled. | The owner can correct the scope before any reading is spent. | `SKILL.md` step 4 |
