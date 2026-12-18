# Lens passes

Read when: you start the lens passes for the first time in a session, or the boundary pass of two paired PRs.

Each pass reads the change map and the code at the head. Something a pass notices becomes a finding only when you can write its failure path: the input or state, and the wrong outcome it produces. Run all the passes in one context, so each can reuse what the earlier ones read. The project's lens file (`<Vault>/` + the `review.lenses` binding) adds lenses, the paths that trigger each and its questions; apply every lens whose triggers match a changed path and name the lenses on the sheet (with no file, "core passes only" goes under Defaults taken).

## Core passes

Beyond a reviewer's usual checks and the areas of `shared/review-standards.md`:

- **Correctness.** Give each acceptance criterion of the ticket (or, with no ticket, what the description promises) a state (`references/finding-and-refuting.md` §3). A criterion the diff does not touch is `unmet`, unless a sibling PR carries it (`covered by sibling PR <n>`) or the dependency below the range does (`delivered by dependency PR <n>`). A conflicting base whose branch-side resolution would revert base work is a candidate here.
- **Tests.** Each changed behaviour needs a test that would fail if the change were reverted. A loosened assertion, a skipped or deleted test, or a regenerated snapshot ([R-TEST-03]) is at least Medium, and High when it guards changed logic. A test that depends on the machine's time zone, locale or test order is a finding.
- **Security.** A secret is cited by file, line and SHA, never quoted (`shared/redaction.md`). Read an earlier pushed head the host still serves when the pin names one. A new dependency is named, with whether it is maintained. A security observation outside the diff is an adjacent observation.
- **Performance.** Area 9 of `shared/review-standards.md`, with its bar: a plausible cost on a real path.
- **Design.** Areas 1 to 5 of `shared/review-standards.md`, in the project's terms. A design finding is class `improvement`, or `convention` when it breaks a written convention you cite, and never blocks; one whose failure scenario is a defect today moves to the pass of that defect, with its severity.

## Open pass

One last pass with no checklist: how does this diff fail when it runs twice, arrives late or out of order, is called by a caller nobody checked, is deployed before its paired PR, or is rolled back after data was written in the new shape?

## Boundary pass (paired PRs only)

For each field, endpoint or event that crosses between two paired PRs: does the producer send what the consumer reads (name, type, nullability, error shape), and which PR must merge first? The answers go in the "Depends on" line of both sheets.

## Not a finding

- Style, and anything a linter enforces, unless you cite a written convention of the project; then it is Low and never blocks. Naming that hides intent and comments that narrate the code are not style.
- Unchanged code: a pre-existing defect next to the change is an adjacent observation and never blocks.
- A second finding with the same root cause.

[R-TEST-03]: ../../../rules/delivery.md
