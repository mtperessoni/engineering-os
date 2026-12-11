# Design: from approved PRDs to TRDs and ADRs (G2.1)

Read when: a PRD goes to design (the owner asks how to build it, or decides a technical question). It turns PRDs into `TRD-000-architecture`, one TRD per PRD and ADRs; `trd-and-adr.md` holds the formats, and `prd.md` §5 the PRD gate.

## 1. Gate and document set

Read the PRDs the owner names (default: every `approved` or `in-review` PRD in the index; the README and every step file of each) and check each against `prd.md` §5. A PRD that fails goes back as a list of missing items and questions; design only the ones that pass, and an `in-review` PRD only when the owner says so. Apply `trd-and-adr.md` §2 to each PRD: full TRD, mini-TRD, ADR only, or none, each with its reason, as one table. In the same message, ask only the design questions whose answer would change the design (stack, hard constraints, deployment, systems it must fit), as `prd.md` §4 says. In an existing repository the design questions need the stack and the boundaries, not the code, so by default read manifests and entry points. Wait for the answer.

## 2. Architecture first, then one TRD per PRD

Each TRD is a folder: write `TRD-000-architecture` from `assets/trd-000.md` (stack, conventions, shared contracts, cross-cutting decisions) and an ADR from `assets/adr.md` for each choice that is hard to reverse. Name the path of each shared contract file; creating the file is the build's foundation (`build.md` §3). Then one TRD per PRD, in skeleton order, from `assets/trd.md` (the README): ownership map first (the plan consumes it), then design, alternatives, targets, tests per `REQ`. Add area files from `assets/trd-area.md` only past the README cap of `product-docs.md` §1. A mini-TRD is a README that keeps only the required sections that apply. What stays out: `trd-and-adr.md` §3.

## 3. Independent review and the hand-back (G2.1)

A reviewer that is not the author, in a fresh context with the TRD folder, its PRD folder and `TRD-000` only (by default one `eos-reviewer`), checks that every `REQ` of the skeleton phase has a module and a test place, that alternatives are real and targets measurable, that contracts agree across TRDs and that nothing is copied from the PRD. Fix Critical and High findings, at most 2 rounds over the TRDs (`shared/review-brief.md` §1, Rounds). Update `INDEX.md` (`title:`, `topics:`, status) and the `TRD:` link in each PRD README header. Hand back one table: each TRD with status `in-review`, its readiness for the plan (`trd-and-adr.md` §6) or the missing items, the ADRs written and the open questions, then the next stage. **G2.1 human**: SKILL.md Hard limits.
