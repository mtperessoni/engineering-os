# P1 Shape

> Load this when you change how the feature playbook reads the design, maps the impact of a change, or turns the ticket's criteria into acceptance rows with their proofs.

## Purpose

Produce the three inputs of the go-ahead sheet, read-only: the design rows a reviewer would compare, the impact of the change across the project's repositories, and one acceptance row per behaviour with the method, identity, flag and data that will prove it. A gap here becomes a surprise in Build.

## In and out

- **In**: `intake.md`, the design source, the code at the fetched base, the project's knowledge index and conventions map.
- **Out**: `work/design-inventory.md` (when a design is linked), `work/impact-map.md`, `work/acceptance.md`.

## How it runs

```flow
start: Intake read, route chosen
check: Design linked or bound? | design binding | yes
  no -> note: Sheet says "none linked"
step: Design inventory | D-rows from the frames the ticket names
step: Impact map | knowledge, entry points, model, consumers, contracts, flags, tests
check: Does the base already do it? | entry points | no
  yes -> note: Done check finding | the route item decides
step: Acceptance rows | AC-n, states AC-s, adjacent flows AC-r, each with its proof
end: Ready for the go-ahead sheet
```

## Design inventory

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-SHAPE-01 | A design inventory is written only when the ticket links a design or the `design` binding names a source; it lists D-rows, each with its frame link and last-modified time. Without a design the sheet says so. | "Are we 100 % on the layout?" is answered with a count, and a frame that changes mid-run is detected by its time. | `SKILL.md` step 7; `references/design-inventory.md` §1 |
| FEAT-SHAPE-02 | Only the frames the ticket links or names are read. | A whole design file costs a large context and mostly shows other features. | `references/design-inventory.md` §1 |
| FEAT-SHAPE-03 | With no design connector, the ticket's screenshots are used and listed under Defaults; a design that cannot be read at all becomes a "Frame links" item. | The owner decides whether to send links or build without parity. | `references/design-inventory.md` §1 |
| FEAT-SHAPE-04 | A D-row covers one screen, state or element that differs from today, at the level a screenshot shows, with copy quoted exactly; what the change does not touch is not listed. | Parity is about this ticket, not an audit of the screen. | `references/design-inventory.md` §2 |

## Impact map

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-SHAPE-05 | The map covers, in order: the knowledge index (at most three entries, each a lead to check), entry points, the model to copy, consumers, contracts, producers outside the project, flags and permissions, tests and the UI runner. | It feeds the slices, the adjacent-flow rows, the proof setup and the ship order. | `SKILL.md` step 8; `references/impact-map.md` |
| FEAT-SHAPE-06 | The model to copy is the conventions map's canonical screen or helper; without one, the most recently changed sibling, named with its date and no author. Two plausible candidates become a sheet item, never a silent pick. | Modelling on an outdated sibling is the most common reason a feature PR is sent back. | `references/impact-map.md` §3 |
| FEAT-SHAPE-07 | Every consumer of a changed function, query, endpoint, event or type that must keep working becomes an adjacent-flow row (AC-r). | Regressions happen in the callers the diff does not show. | `references/impact-map.md` §4 |
| FEAT-SHAPE-08 | A field or event that crosses a repository boundary names its producer, every consumer, and whether the change is additive or breaking; breaking, or a data-model change, is route L. | A breaking contract needs a rollout order, which only route L plans. | `references/impact-map.md` §5 |
| FEAT-SHAPE-09 | A producer or consumer no project repository holds goes to Outside the project with what the run needs from it; the project's repositories are checked first. | A native build or a client can live in a repository the project owns, and then it is project work. | `references/impact-map.md` §6 |
| FEAT-SHAPE-10 | Each map row names its file with a line reference and has an evidence record; an empty consumer column means "not searched yet"; commits are cited by SHA and date, never by author. | Every fact the sheet states about the impact can be traced and labelled. | `references/impact-map.md` (Format) |
| FEAT-SHAPE-11 | When the entry points already do what the ticket asks, mapping stops: that is the done check's finding. | Building what exists wastes the slice. | `references/impact-map.md` §2 |

## Acceptance rows

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-SHAPE-12 | One row per ticket criterion, in the ticket's order, reworded only to be testable; a criterion or sub-bullet that bundles two behaviours becomes two rows with their own IDs. | The owner approves, changes or cuts each behaviour on its own. | `SKILL.md` step 9; `references/acceptance.md` (Row kinds) |
| FEAT-SHAPE-13 | State rows (AC-s) cover every state in which the changed element looks or behaves differently that the ticket did not list: a gate or flag that hides it, a permission, empty, loading, error. | A copy change behind an existing gate shows up in the wrong place when nobody checks the gate-off state. | `references/acceptance.md` (Row kinds) |
| FEAT-SHAPE-14 | A ticket with no criteria gets rows derived from its description, each marked `derived`, and sheet item 4 becomes required. | The owner, not the ticket, is then the source of the contract. | `SKILL.md` step 9; `references/acceptance.md` |
| FEAT-SHAPE-15 | Each row names its method (a UI-observable row gets e2e with its spec path; others unit or integration) and the identity by env-var name, flag state and data its proof needs. | Verification never stalls on "which user and which flag?". | `SKILL.md` step 9; `references/acceptance.md` (Method, Identity) |
| FEAT-SHAPE-16 | A proof that needs a flag off or a missing permission uses a test double or a listed identity by default; changing a real flag, role or tenant is a safety-net item [R-SAFE-01]. | A shared environment is not the run's to change. | `references/acceptance.md` (Identity, flag and data) |
| FEAT-SHAPE-17 | A criterion that names a viewport or input mode runs its spec there; a check only a real device can make is a separate `probable` note, and the e2e row stays. | The spec proves what it can; the rest is visible, not dropped. | `references/acceptance.md` (Method 3) |
