# Design: `feature-development`

> Load this when you build, review or evaluate the feature playbook (roadmap [Phase 5](../../roadmap/phase-5-feature-development.md)), or need to know which steps it shares with the bug playbook. It is an intent page, not a playbook draft: the 258-line draft was cut on 2026-11-06 (copy in the Vault `os-plan/cut-2026-11-06/designs/feature-development/`), and Phase 5 re-derives the steps from field runs ([R2-D17](../../decisions/ADR-0012-plan-decisions.md)). Rules are cited by ID from [rules/index.md](../../../rules/index.md); decisions `R1-D…`, `R2-D…` are in [ADR-0012](../../decisions/ADR-0012-plan-decisions.md). Open gaps: [gaps.md](gaps.md). Project values: Vault os-plan/designs/feature-development/bindings.md.

**Status: *Candidate*.** A v0 exists as `playbooks/feature-development/` ([Phase 5](../../roadmap/phase-5-feature-development.md)); this page is the intent of v1, built after the bug playbook's v1 (R1-D1). v1 loads the skills the bug playbook extracted, and keeps any method not yet extracted inline (R2-D12).

## 1. Scope

The new or changed behaviour of one ticket (story, task or subtask) in the active project's repositories, delivered in one or more owner-approved slices, with every acceptance criterion, listed UI state and design item mapped to its implementation and proven by confirmed evidence, in reviewed pull requests opened after the owner's ship decision. Routes S (at most 3 ACs, no frame, no contract or data change, one slice), M (default) and L (a contract between repositories, a data model or an integration changes).

Out of scope: defects found on the way (X-SCOPE, then `bug-resolution` as its own delivery, R-DEL-03), sibling or parent ticket behaviour, refactors not needed by a slice, migrations beyond the feature, ticket transitions, merges and deploys.

## 2. Execution model

- Four phases: Shape (design inventory, architecture and reuse map, impact analysis, AC map, decisions, slices; edits no repository), Build (per slice, test-first, scope check against the slice file list), Verify (full suite once against the baseline; every AC, state and parity row proven), Deliver (called review, revalidation, ship sheet, PRs, ticket update).
- Two human gates on the happy path: the go-ahead (G1.9: goal, slices and estimate, PR plan, risks, open decisions; no commit before it, R2-D5) and the ship decision (G4.4). G-SCOPE folds into G1.9 (R1-D11). Nothing outward happens without G4.4 in the acting session (R-OUT-01, R2-D8).
- Roles: the main session executes; `verifier` runs AC, state and parity checks in a browser (optional until its profile exists, the executor stands in); `researcher` (the harness's explorer) reads code only when more than 15 files must be read; `reviewer` does the route L design review and, indirectly, the code review inside the called `code-review` run (model b, R1-D6).
- Review fixes move HEAD, so verification and review stay sequential and S4.2 revalidates (EV-03).
- Route L adds the design review before G1.9, the plan file in `changes/NNN-<slug>/` as the first repository edit, one phase per session, and one PR per repository, producer side first (R-DEL-05, R-CTX-01).
- Slices: PR plan A (one PR for the delivery, the R-DEL-01 default) repeats Build per slice with `G-SLICE`; plan B (one PR per slice) repeats Build to Deliver. Evidence IDs carry the slice; the run state's `slice:` field drives resume.
- Scope and state changes: a ticket change during the run (new or changed AC, comment that changes behaviour, new frame version) reopens G1.9 with the delta; ticket text never changes scope by itself (GT-03).

## 3. Shared steps with bug v0

The feature playbook reuses the bug playbook's skills and extension points ([../bug-resolution/README.md](../bug-resolution/README.md) §4–§5): `playbook-runtime`, `ticket-intake` (`#recheck`), `ac-verification` (`#plan`, matrix and checker), `tdd-loop`, `e2e-reproduction` (`#rerun`), `ticket-communication`, `review-findings` and `code-review`, plus EP-workspace, EP-checks, EP-research, EP-tests, EP-review, EP-pr and EP-media. What is new here: `frame-analysis` (the one owner of frame reading; parity consumes its inventory), `delivery-slicing` (slices with file lists, minutes, tests, out-of-scope list, PR plan) and the AC → implementation → evidence map with state rows (loading, empty, error, disabled, permission denied, flag off).

## 4. Extension points

Beyond the bug playbook's: EP-design (design file per product, page convention per ticket, read order for large files), EP-generate (code-generation commands and their offline fallback), EP-docs (the docs contract updated in the last slice). The playbook names only "tracker", "PR host", "design tool" and "TEST environment"; project deltas come through the variance model in [project-isolation §5](../../architecture/project-isolation.md#5-when-projects-differ--the-variance-model).

## 5. Owner habits encoded

Source: Vault os-plan/research/historical-pattern-analysis.md (pattern IDs stay valid).

| Owner behaviour | Evidence | Encoded as |
|---|---|---|
| "Validate everything with me before implementing", then "go ahead"; numbered answers | P03: ≈34 prompts in 16 of 30 sessions; P25 | One go-ahead sheet (G1.9); no human gate inside Build or Verify except `G-SLICE` |
| "Test AC by AC and check every design item"; "100% green" | P02: 7 sessions, ≈19 prompts | AC map; G3.4 computes AC, state and parity coverage |
| Model new UI on the current canonical screen | P16; history §5 item 3 | Reuse map from `overlay:conventions.md` |
| "Only one PR" | P04; history §6 | G1.9 item 3 (R-DEL-01 default) |
| "Keep only this subtask's scope"; "why are we seeing another ticket's feature?" | P07, P17; history §5 item 4 | ACs scoped to the ticket; scope check; X4 |
| Design fidelity demanded in one period, "don't over-analyse the design" in another | history §5 item 7 | Parity rows only when a frame exists; deviations decided at G1.9 |
| Docs updated with the change (PRD, TRD) | P22: 5 sessions | EP-docs in the last slice |
| Self-critique of the plan | P21: 5 sessions | Slicing step |
| Reviewer before the PR; posts only after the owner's OK | P05, P06 | Ship sheet after review and revalidation |
| Environment facts re-asked; "what is left?" | P09, P14 | `overlay:environment.md` at verification; progress lines (R-PROG-01) |
| Heavy pipelines abandoned; planner, implementer and acceptance agents used in ≤ 1 session | history §8 | One session; `verifier` only at verification |

## 6. Open gap F-GAP-10: one AC-verification step

AC verification in e2e recurs in both bug and feature work. In [use-case-scan](../../research/use-case-scan.md), 5 of 23 feature sessions verified ACs, and e2e ran in 12 feature and 8 bug sessions. Both designs should call one `ac-verification` step through EP-repro-suite, not each write their own. Open: check when roadmap 3.11 is built that both designs reference it. Other gaps: [gaps.md](gaps.md).
