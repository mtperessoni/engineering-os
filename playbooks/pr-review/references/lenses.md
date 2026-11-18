# Lens passes

Read when: you start the lens passes of step 14 for the first time in a session, or the boundary pass of two paired PRs.

Each pass reads the change map and the code at the head. Something a pass notices becomes a candidate (step 15) only when you can write its failure path: the input or state, and the wrong outcome it produces.

**Order.** Correctness and tests come first, because a defect there is what the author most needs to hear. Design comes last among the core passes, because its findings rarely block. Run all the passes in one context, so each pass can reuse what the earlier ones read.

## Core passes

What each pass must cover here, beyond a reviewer's usual checks and the areas of `shared/review-standards.md` (correctness takes what its areas 6 and 7 say about behaviour, such as states, contracts, retries and migrations; tests take its area 10; security and performance its areas 8 and 9, and design the rest):
- **Correctness.** Check every acceptance criterion of the ticket, or with no ticket what the description promises, and give each one a state (step 12).
  - A criterion the diff does not touch is `unmet`, not "not reviewed", unless another PR carries it. A sibling PR of the same ticket makes it `covered by sibling PR <n>`. The stacked dependency below the range makes it `delivered by dependency PR <n>`.
  - A conflicting base whose branch-side resolution would revert base work is a candidate of this pass (step 9).
- **Tests.** Each changed behaviour needs a test that would fail if the change were reverted.
  - A loosened assertion, a test skipped or deleted, or a snapshot regenerated to get green ([R-TEST-03]) is at least Medium. It is High when it guards changed logic.
  - A test the diff adds that depends on the machine's time zone, locale or test order is a finding.
- **Security.** Cite a secret by file and line (and SHA for an earlier head), never by value.
  - Read an earlier pushed head the host still serves when step 9 names one.
  - A new dependency is named, with whether it is maintained.
  - Every security observation outside the diff is listed as adjacent, beyond the cap of 3.
- **Performance.** Area 9 of `shared/review-standards.md`, with its bar: a plausible cost on a real path.
- **Design.** Areas 1 to 5 of `shared/review-standards.md`, in the project's terms, weighed as that file says.
  - A design finding is class `improvement`, or `convention` when it breaks a written convention you cite, and never blocks. One whose failure scenario is a defect today (wrong data, a hole, a broken path) is not design: it moves to the pass of that defect, with its severity.

## Project lenses

The project's lens file (`<Vault>/` + the `review.lenses` binding) lists lenses, the paths that trigger each, and the questions each adds.
- Apply every lens whose triggers match a changed path, after the core passes.
- Name the lenses applied on the sheet.
- With no lens file, the sheet says "core passes only" under Defaults taken.

## Open pass

One last pass with no checklist. Ask how this diff fails when it:
- runs twice, arrives late, or runs out of order;
- is called by a caller nobody checked;
- is deployed before its paired PR;
- is rolled back after data was written in the new shape.

## Boundary pass (paired PRs only)

Two PRs pair when they share a ticket key, or one consumes what the other adds. For each field, endpoint or event that crosses between them:
- Does the producer send what the consumer reads (name, type, nullability, error shape)?
- Which PR must merge first?

The answers go in the "Depends on" line of both sheets.

## Not a finding

- **Style**, and anything a linter enforces, unless you cite a written convention of the project. Then it is Low and never blocks. Naming that hides intent and comments that narrate the code are not style: the standards' clean-code area covers them.
- **Unchanged code.** A pre-existing defect next to the change is an adjacent observation. It never blocks, and at most 3 are listed, except security observations.
- **A second finding with the same root cause** (one finding per root cause: `shared/review-standards.md`).
