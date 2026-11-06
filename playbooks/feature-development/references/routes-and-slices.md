# Routes, slices and the route-L design review

Read this when the route is M or L (step 5), and again when you write the slices on the go-ahead sheet (step 10).

## Routes

| Route | When | What changes in the run |
|---|---|---|
| S | at most 3 ACs, no design frame, no contract or data change, one slice | one slice, no G-SLICE; the sheet may be short, the gates are the same |
| M | the default: anything that is not S or L | slices as below, G-SLICE between them |
| L | a contract between repositories, a data model or an integration changes | the design review below, a plan in `changes/NNN-<slug>/`, one phase per session ([R-DEL-05], [R-CTX-01]) |

A route chosen at S0 can still change at the go-ahead: the impact map is what shows a contract change. Say so on the sheet.

## Slicing

- A slice is vertical: it delivers a behaviour a test can prove, not a layer. "API filter" and "web filter" are slices; "all the types" is not.
- Size per [R-DEL-01]: about 30 files or 2 hours. Count the test files.
- Order: producer before consumer, and each slice leaves the product working (a flag hides a half-built UI).
- Each slice line names its files, ACs, minutes, test level and what it leaves out. The file list is what step 14 checks the diff against, so make it complete; a folder is fine when every file in it belongs to the slice.
- The estimate is the sum of the slices plus verification and review. `stop_at_min` is 1.5 times the approved total (contract §6).

## PR plan A or B

- **A** (default): one PR per repository for the delivery. Slices are commits on one branch; the owner reviews one PR per repository.
- **B**: one PR per slice. Each slice gets its own branch cut from `origin/<pr_base>`, its own AC-V, review and ship sheet. A slice that needs an unmerged earlier slice waits for that merge; say so on the sheet when it applies, because it can stall the run for days.

## Route L: design review and plan

Before the go-ahead sheet, write `design-review.md` in `<run>`:

```
# Design review: <ticket key>

| Field or event | Producer (repo, file) | Consumers (repo, file) | Change | Compatible during rollout? | How proven |
|---|---|---|---|---|---|
| invoice.status | api invoices/model.ts | web list, CSV export, reminder job | new enum value "void" | yes: consumers ignore unknown values | AC-r1..3 |

Rollout order: <producer first, flags, migrations>.
Open questions: <each becomes a sheet item>.
```

Every field that crosses a repository boundary gets a row read from both sides; a consumer that would break during the rollout is a sheet item. After the go-ahead, the first repository edit is the plan file `changes/NNN-<slug>/plan.md` in the producer repository, where NNN is the highest existing number there plus one ([R-DEL-05]). Write its path to `plan:` in `state.yaml`. Route L stops at every phase end with the handoff of the Context exit and continues in a fresh session.
