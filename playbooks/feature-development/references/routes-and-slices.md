# Slices, PR plan and the route-L design review

Read when: you write the slices of the go-ahead sheet (step 10); on route L, read the design-review section before the sheet. The routes are defined in SKILL.md step 6, and estimates in `shared/estimating.md`.

## Slicing

- A slice is vertical: it delivers a behaviour a test can prove, not a layer. "API filter" and "web filter" are slices; "all the types" is not.
- Size per [R-DEL-01]: about 30 files or 2 hours. Count the test files and the e2e specs.
- Order: producer before consumer, and each slice leaves the product working (a flag hides a half-built UI).
- Each slice line names its files, ACs, minutes, test level and what it leaves out. The file list becomes `approved-files.txt`, which the diff is checked against at every commit and slice end, so it includes every spec path of its e2e rows; a folder is fine when every file in it belongs to the slice.
- A slice's estimate includes writing its specs, the red run at its start commit, and the N-of-N runs at HEAD.
- **Verify-only** (the work is already on the base): one slice, files none, every AC, the methods, no branch and no PR. A gap it finds is a follow-up delivery with its own go-ahead.
- The estimate is the sum of the slices plus verification and review, written as `shared/estimating.md` says.

## PR plan A or B

- **A** (default): one PR per repository for the delivery. Slices are commits on one branch; the owner reviews one PR per repository.
- **B**: one PR per slice. Each slice gets its own branch cut from `origin/<pr_base>`, its own AC-V, review and ship sheet. A slice that needs an unmerged earlier slice waits for that merge; say so on the sheet when it applies, because it can stall the run for days.

## Route L: design review and plan

Before the go-ahead sheet, write `work/design-review.md` in `<run>`; the sheet carries its summary line.

```markdown
# Design review: <ticket key>

| Field or event | Producer (repo, file) | Consumers (repo, file) | Change | Compatible during rollout? | How proven |
|---|---|---|---|---|---|
| invoice.status | api invoices/model.ts | web list, CSV export, reminder job | new enum value "void" | yes: consumers ignore unknown values | AC-r1..3 |

Rollout order: <producer first, flags, migrations>.
Outside the project: <producers no project repository holds, or none>.
Open questions: <each becomes a sheet item>.
```

Every field that crosses a repository boundary gets a row read from both sides; a consumer that would break during the rollout is a sheet item. A producer outside the project gets a row too, read from its published contract, and goes to the "Outside the project" slot (contract §7).

The plan is `<run>/work/plan.md`: the go-ahead's goal, slices with their file lists, design review and rollout order, written as approved and without the owner's answers; the sheet the owner answers is `sheets/go-ahead.md`. Its lasting copy follows the `plan_dir` binding (contract §2c): copied after the go-ahead when the binding names a folder, else it stays in the run folder. Never create a `changes/` folder in a team repository. Write the plan's path to `plan:` in `state.yaml`. Route L stops at every phase end with the context handoff and continues in a fresh session.
