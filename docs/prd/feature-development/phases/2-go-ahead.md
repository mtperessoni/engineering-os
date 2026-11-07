# P1 Go-ahead

> Load this when you change the feature playbook's go-ahead sheet: what it states, how slices and the PR plan are proposed, which choices it offers, or what the run writes when it passes.

## Purpose

One page the owner answers in one line. Facts are stated, with their evidence; only real choices are numbered. The owner's habit is numbered replies ("2 - leave it open, 3 - ok"), so everything the plan should settle is settled here, and the run then works without asking until the ship sheet.

## In and out

- **In**: `work/design-inventory.md`, `work/impact-map.md`, `work/acceptance.md`, the bindings and defaults.
- **Out**: `sheets/go-ahead.md` (the sheet), `work/design-review.md` and `work/plan.md` on route L; once answered, the recorded answers, `stop_at_min` and `approved-files.txt`.

## How it runs

```flow
start: Shape done
check: Route L? | | no
  yes -> step: Design review | every boundary field from both sides, rollout order
step: Slices and PR plan | vertical, producer first, each with its file list
step: Write the sheet | facts with labels, then real choices only
step: Self-critique | every AC has a slice and a proof; every fact labelled
owner: The owner answers | G1.9 | 1A 2A 3A 4A
  B -> loop: Apply, reprint with changes marked, ask again
  1C -> end: Finish with the impact map as the deliverable
end: Stop point and approved files written
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-GO-01 | The sheet states facts and numbers only real choices, consecutively; each criterion's proof method stands beside it. | The owner judges the proof on the sheet and opens no other file. | `SKILL.md` step 10 |
| FEAT-GO-02 | The proof-setup fact names the UI runner and its folder (the `e2e` binding, else the `repro` binding named as such, else the runner config's folder as a default), whether the folder is tracked, and the command; the red and green runs are worded as planned, never labelled as done. | "Which runner and where do the specs go?" was a repeated question, and a planned run must not read as proof. | `SKILL.md` step 10; `assets/go-ahead.md` |
| FEAT-GO-03 | When the spec folder is git-ignored or the team does not commit specs, the specs stay evidence (run from the tree, copied with their output) and the sheet offers that against a tracked folder. | Where specs live is the team's choice. | `SKILL.md` step 10; `_shared/workspace.md` §2b |
| FEAT-GO-04 | A question the request asks ("how does it work today?") is answered in Facts with file and line references. | References inside `work/impact-map.md` never reach an owner who reads only the sheet. | `SKILL.md` step 10 |
| FEAT-GO-05 | The Impact line names, for each touched or reused contract, what it does today with its file and line. | The owner sees what the change builds on before approving it. | `SKILL.md` step 10; `assets/go-ahead.md` |
| FEAT-GO-06 | A flag, role or tenant change the proof needs is its own item [R-SAFE-01]; a new flag carries its rollback reason [R-DEL-04]; a documented rule that changes is shown as today against proposed [R-DEL-06]; a risk with more than one reasonable handling is an open decision with its default. | Each of these is the owner's call, not a silent step. | `SKILL.md` step 10 |
| FEAT-GO-07 | Slices are vertical (a behaviour a test can prove, not a layer), within one slice of [R-DEL-01], producer before consumer, each leaving the product working; each lists its files with its specs, its criteria, minutes, test level and what it leaves out. | The file list becomes `approved-files.txt`, the check every commit is held to. | `references/routes-and-slices.md` (Slicing) |
| FEAT-GO-08 | Plan A (one PR per repository for the delivery) is the default; plan B (one PR per slice) gives each slice its own branch, review and ship sheet, and a slice that needs an unmerged earlier slice waits for that merge. | The owner chose one PR per delivery; plan B's wait can stall a run for days and must be visible. | `references/routes-and-slices.md` (PR plan) |
| FEAT-GO-09 | Route L writes a design review before the sheet: every field that crosses a repository boundary, read from both sides, with its rollout compatibility and proof; the plan (`work/plan.md`, never the sheet, so the owner's answers never reach a team repository) stays in the run folder and is copied to `plan_dir` only after the answer. | A breaking rollout is found on paper, not in production. | `references/routes-and-slices.md` (Route L) |
| FEAT-GO-10 | Before printing, the plan is critiqued once: every criterion has a slice and a proof, every slice stays inside its file list, everything left out is named, every fact line ends with its label. | A gap the owner approves becomes a surprise in Build. | `SKILL.md` step 10 |
| FEAT-GO-11 | Choices keep fixed numbers: 1 goal, 2 slices, 3 estimate and PR plan, 4 criteria; from 5 on, only when real and in this order: frame links, model on, design deviation, safety net or flag, outside the project, spec folder, open decision. On the done-check form, item 1 is the route. | An answer by number means the same item in every run. | `assets/go-ahead.md` |
| FEAT-GO-12 | The sheet is printed as written in `sheets/go-ahead.md`, in the owner's language, labels and file references kept. | A shorter retelling drops exactly what the owner needs to check. | `SKILL.md` step 10 |
| FEAT-GO-13 | Items 1 to 3 (and 4 when its rows are derived) must be A, or B applied and answered A; an unanswered item from 5 on blocks only the slices that depend on it. When the gate passes, the stop point and `approved-files.txt` are written before any branch is cut. | The scope, budget and file list are fixed by the answer (RUN-LIFE-16, RUN-WS-07). | `SKILL.md` step 10 (G1.9) |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G1.9 | human | items 1 to 3 answered A (or B applied and answered A), item 4 too when derived; on the done-check form item 1 A or B; the stop point and approved files written | C ends at Finish with the impact map as the deliverable; an open item blocks only what depends on it | 1 goal · 2 slices · 3 estimate and PR plan · 4 criteria · 5+ frame links, model on, design deviation, safety net, outside the project, spec folder, open decision |
