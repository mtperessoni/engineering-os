# Gaps: `feature-development`

> Load this when you check what the feature design exercised in the architecture, which of its gaps are still open, and which file closed the others. Status is `open` (with the file where the fix belongs) or `resolved-by <file>`, as of round 2. Decisions `R1-D…` and `R2-D…` are in [ADR-0012](../../decisions/ADR-0012-plan-decisions.md).

**Status: *Candidate*** — re-derived from field runs when its phase starts; not maintained until then, except status updates ([R2-D17](../../decisions/ADR-0012-plan-decisions.md)).

## 1. Architecture exercised

Conditional loads (`frame-analysis` only with a frame: the feature-side counterpart of LL-02); a phase that repeats per slice, with slice-suffixed evidence IDs and a `slice:` field for resume; three roles (`verifier` for independence, optional until its profile exists, with the executor as stand-in, R2-D12; `researcher` for isolation through EP-research, `reviewer` for the route L design review and inside `code-review` under model b, R1-D6); verification and review stay sequential because review fixes move HEAD and would make verification evidence stale (EV-03), so the standard's parallel notation is not used and S4.2 revalidates; a project choice ("one PR") read from R-DEL-01 and recorded as a G1.9 answer; two human gates on the happy path (go-ahead G1.9, ship G4.4, R1-D11); overlays only at S1.2, S2.1, S3.2 and S4.5; native search at S1.2 (R1-D9).

Naming: the dated roadmap ([phase-3-bug-resolution.md](../../roadmap/phase-3-bug-resolution.md), [phase-5-feature-development.md](../../roadmap/phase-5-feature-development.md)) called the frame-reading skill by an earlier name; `frame-analysis` here is that same skill.

Gaps shared with the bug design are in [../bug-resolution/gaps.md](../bug-resolution/gaps.md): B-GAP-7 (`overlay:` syntax for a related repository), B-GAP-9 (media evidence) and B-GAP-10 (extension points naming project skills) are open; B-GAP-5, B-GAP-8 and B-GAP-13 are resolved.

## 2. Gaps specific to this use case

| ID | Where the fix belongs | Issue | Status |
|---|---|---|---|
| F-GAP-1 | `roadmap/phase-3-bug-resolution.md` vs `phase-5-feature-development.md` 5.1 | Frame reading was split between `ac-verification` (parity) and `frame-analysis` | resolved-by [phase-3-bug-resolution.md](../../roadmap/phase-3-bug-resolution.md) 3.11, [phase-5-feature-development.md](../../roadmap/phase-5-feature-development.md) 5.1 and [README.md](README.md) §3 (one reader; parity consumes its inventory) |
| F-GAP-2 | `standards/playbook-authoring/branching-and-exceptions.md` BR-09 | The slice rule bundled "own PR" with the slice stop point; the owner's "one PR per delivery" had no declared form | resolved-by [rules/delivery.md](../../../rules/delivery.md) R-DEL-01, [branching-and-exceptions.md](../../standards/playbook-authoring/branching-and-exceptions.md) BR-09 and [README.md](README.md) G1.9 item 3 |
| F-GAP-3 | `architecture/agents-and-orchestration.md` §3; `code-review` references | No skill or entry defined a design review for size L | resolved-by [../code-review/README.md](../code-review/README.md) §5 (Design lens card), [phase-5-feature-development.md](../../roadmap/phase-5-feature-development.md) 5.2 and [README.md](README.md) S1.7 |
| F-GAP-4 | `branching-and-exceptions.md` §10 vs `gates-and-evidence.md` GT-04 | The "≤ 5 clarification questions per batch" cap does not say whether it applies to a decision sheet; G1.9 carries slices, PR plan, risks, decisions and intake questions | resolved-by [branching-and-exceptions.md](../../standards/playbook-authoring/branching-and-exceptions.md) §4 (`X-INFO` row: ≤ 5 per batch of `X-INFO` questions; sheet items are GT-04 decisions, not `X-INFO`) |
| F-GAP-5 | `templates/run-state.md.tmpl` (Acceptance, Steps) | The Acceptance table has no implementation column and no state or parity rows | open: standards (RC-15, AG-16); the `slice:` field now exists in the template |
| F-GAP-6 | roadmap Phase 3 | No slice built `ticket-intake#recheck` or `ac-verification#plan` | resolved-by [phase-3-bug-resolution.md](../../roadmap/phase-3-bug-resolution.md) 3.8 and 3.11 (AG-11) |
| F-GAP-7 | `standards/playbook-authoring/writing-steps.md` SW-21, SW-22 | A phase repeated per slice was undefined: evidence suffixes, which steps repeat, how resume finds the slice | open: standards (AG-16); the design rule is in [README.md](README.md) §2.4 (Slices) and should be generalised there |
| F-GAP-8 | `roadmap/phase-5-feature-development.md` | The new elements (architecture map, impact analysis, build check, EP-design page lookup, revalidation after review fixes, ship sheet) were in no acceptance item | resolved-by [phase-5-feature-development.md](../../roadmap/phase-5-feature-development.md) 5.1 and 5.3 (RC-02) |
| F-GAP-10 | `roadmap/phase-3-bug-resolution.md` 3.11 (`ac-verification`) and this design's S3 | AC verification in e2e recurs in both bug and feature work: 5 of 23 feature sessions verified ACs, and e2e ran in 12 feature and 8 bug sessions ([use-case-scan](../../research/use-case-scan.md)). Both designs should call one `ac-verification` step through EP-repro-suite, not each write their own | open: check when 3.11 is built that the bug and feature designs both reference it |
| F-GAP-9 | owner decision OD-4 | Route L dispatches the design reviewer (read-only) before G1.9; OD-4 names only the built-in explorer | open: owner (OD-4); same as B-GAP-14. The `reviewer` exists from Phase 4, so no stand-in is needed here |
