# Lens passes

Read when: you start the lens passes of step 14 for the first time in a session, or the boundary pass of two paired PRs. Each pass asks a few questions of the change map and the code at the head; a question that finds something becomes a candidate (step 15) only when you can write its failure path: the input or state, and the wrong outcome it produces.

The order matters. Correctness and tests come first because a defect there is what the author most needs to hear; design comes last among the core passes because its findings rarely block. Run them in one context, so a pass can reuse what the earlier ones read.

## Core passes

**Correctness.** Does the code deliver each acceptance criterion of the ticket (or, with no ticket, what the description promises)? On every changed path: empty, null and missing values; boundaries (first, last, zero, one, many); time zones, dates and locale; permissions, roles and feature flags; error paths and retries; the state before and after (what a caller sees halfway through). A criterion the diff does not touch is "unmet", not "not reviewed", unless another PR of the same ticket carries it: then "covered by sibling PR <n>" (step 12).

**Tests.** Does each changed behaviour have a test that would fail if the change were reverted? Look for assertions that were loosened, tests skipped or deleted, and snapshots regenerated to get green ([R-TEST-03]); each is at least Medium, and High when it guards changed logic. A test pinned to the machine's time zone or locale, or depending on test order, is a finding when the diff adds it.

**Security.** Secrets in code, config or fixtures (cite file and line, never the value); personal data written to logs, analytics or fixtures; input that reaches a query, a shell, a path or HTML without encoding; a missing authorization check on a new endpoint, resolver or route; data of another tenant or user reachable by changing an id; a new dependency (name it, and say whether it is maintained).

**Performance.** Only with a plausible cost on a real path: a request or query inside a loop, an unbounded list or a missing page limit, work repeated on every render or every request, a new query without an index the data needs, a large payload sent where a field would do. "Could be faster" without a path that hurts is not a finding.

**Design.** A helper that already exists in the codebase and was rewritten; a layer boundary crossed (UI calling the data layer, a domain module importing a framework detail); a public contract (API field, event, exported type) changed without its consumers; dead code or a flag left behind. These are Low, class `improvement`, and never block, unless they break a written convention of the project that you cite.

## Project lenses

The project's lens file (`<Vault>/` + the `review.lenses` binding) lists lenses with the paths that trigger them and the questions they add (a front-end stack, a clinical or financial domain, a data pipeline). Apply every lens whose triggers match a changed path, after the core passes, and name the lenses applied on the sheet. With no lens file, the sheet says "core passes only" under Defaults taken.

## Open pass

One last pass with no checklist: how does this diff fail when it runs twice, arrives late, runs out of order, is called by a caller nobody checked, is deployed before its paired PR, or is rolled back after data was written in the new shape? This pass finds what the lenses miss because nobody wrote a lens for it.

## Boundary pass (paired PRs only)

When two PRs pair (the same ticket key, or one consumes what the other adds): for each field, endpoint or event that crosses between them, does the producer send what the consumer reads (name, type, nullability, error shape)? Which PR must merge first so nothing breaks in between? The answer goes in the "Depends on" line of both sheets.

## Not a finding

- Style and anything a linter enforces, unless a written convention of the project is cited; then Low and never blocking.
- Unchanged code. A pre-existing defect next to the change is at most one of 3 "adjacent observations", never blocking.
- A second finding with the same root cause: one finding per root cause, with every location listed in it.
