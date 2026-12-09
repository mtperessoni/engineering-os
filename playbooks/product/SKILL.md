---
name: product
description: >-
  Use when the owner narrates a product or more of one, asks what comes next on it, wants its technical design or its build: "vou te contar o produto", "e agora?", "implemente o PRD-001". Do not use when the subject is a ticket or a defect in existing code (feature-development, bug-resolution).
compatibility: "Needs a shell, git and Node; works in the project's own repository; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.4.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Owner request 2026-11-16 (plan 053): a new product has no way from a narration to documents to built code; baseline eval, 10 cases: without the playbook 49.1 % of the assertions held (PRDs with no metrics, a contradiction resolved on the owner's behalf, a full TRD for a one-line PRD, a prose plan with no model or dependency per task, no independent review, 24 files written before any choice of where to start). v0.4 (plan 078): outcome contract; the build holds the three proof bars over the combined diff."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "test_cmd, lint_cmd, typecheck_cmd, build_cmd, e2e, full_suite, design"
  eos-review-by: "2027-05-16"
---

# product

From the owner's narration to built code in the project's own repository: PRDs, then TRDs and ADRs, each approved by the owner on its content, then the skeleton built with every requirement proved. The owner decides what is built, document by document, and receives working software with the same proof as any other change. The documents live in the target repository's `docs/product/` and carry the state, so any session finds where the product is; no run folder is kept, and the Vault holds only the registration and the run note.

## Done when

Each stage ends with its hand-back table and the next stage named, and:

1. **Define.** Each PRD written passes `references/prd.md` §5 except its approval item and is `in-review`, or is `draft` with its missing items listed; `INDEX.md` lists every document with `title:` and `topics:`. The approval item is the owner's (Hard limits), so the run ends at the hand-back that asks for it.
2. **Design.** Each TRD passes `references/trd-and-adr.md` §6 except its approval item and is `in-review`, or lists what it lacks, after an independent review with no Critical or High open; its approval is G2.1.
3. **Build**, over the combined diff from the base branch to the integration HEAD the owner receives (the shipping HEAD), graded as `references/phases/p3-build.md` says ([R-PROOF-01]):
   - **P-AC.** Every `REQ` of the phase built maps to a test or acceptance command green at the shipping HEAD, or to the owner's recorded manual check; a `REQ` with neither leaves the bar unmet.
   - **P-DESIGN.** When the build touches a user-facing screen, the parity check of `shared/design-parity.md` is green at the shipping HEAD against the design source the PRD, the TRD or the `design` binding names; with none, "no design source" is said on the plan sheet and in the hand-back.
   - **P-REGRESSION.** Each `REQ`'s test was red before its change ([R-TEST-01]); the related tests, lint, types and build green at the shipping HEAD; the e2e of the touched flows green; the `full_suite` binding once there, in the background, every failure also present at the base; one independent review of the combined diff, not only of each wave, with no Critical or High open.

## Hard limits

- A PRD, TRD or ADR becomes `approved` only on the owner's own word about that document's content, never on a blanket yes, because the owner decides what is built (`references/product-docs.md` §5). Prose only.
- Nothing is written to `docs/product/` but `intake.md` before the decomposition sheet is answered (G1.9), because the baseline wrote 24 files before any choice of where to start (plan 053); no executor is dispatched before the plan sheet is answered (G3.1). Prose only; a plan checker proposed.
- Two tasks of one wave never own the same path (`references/orchestration.md` §2), a worker never changes a frozen contract (§3 there), and a task is `done` only on its acceptance command's evidence, because parallel writers overwrite each other and an executor's "done" is a claim. Prose only; a checker over `PLAN-NNN.yaml` (disjoint `owns` per wave, every `REQ` covered, an `acceptance` per task, `done` only with `evidence`) proposed.
- Worktrees are kept as `shared/workspace.md` §2a step 5 says, because a task branch may hold unmerged work. `tools/hooks/guard.mjs` holds a forced removal; prose only otherwise.
- The Define and Design documents stay uncommitted unless the owner asks, because the owner edits them before approving; the build commits only to its own integration and task branches. Prose only; a push or PR (Stop 4) is held by the [R-OUT-01] ask rules `rules/index.md` lists.

## Gotchas

- The baseline resolved a contradiction on the owner's behalf and wrote a full TRD for a one-line PRD: a contradiction is asked (`references/prd.md` §4), and `references/trd-and-adr.md` §2 decides full TRD, mini-TRD, ADR only or none per PRD. Origin: plan 053 baseline.
- The baseline's PRDs had no metrics and its plan was prose with no model or dependency per task: the PRD gate (`references/prd.md` §5) and the plan schema (`references/orchestration.md` §2) hold both. Origin: plan 053 baseline.
- A merge conflict between tasks means the plan's `owns` were wrong: replan, because resolving it by hand hides the overlap the next wave repeats. Origin: plan 053.

## Stops

1. **G1.9, the decomposition sheet**: which documents the narration becomes, before any is written; an extra standing stop for the plan 053 baseline's 24 files (Hard limits).
2. **G2.1, each TRD and ADR**, approved on its content: an extra standing stop because the plan and every task derive from it (plan 053).
3. **G3.1, the plan sheet**: the go-ahead for the build; its yes covers each wave of that plan (`rules/index.md`, R-AGT-01).
4. **Ship: the build's hand-back**, with each bar met or not and `review: N/M`; a push or PR only on the owner's request ([R-OUT-01]).

Ask at once ([R-ASK-01]) when: the narration cannot be understood; a design question would change the design (`references/prd.md` §4); a build is asked on a TRD that is not `approved` (`references/phases/p3-build.md` step 10); an escalation of `references/orchestration.md` §4 needs the owner; the repository is no registered project and the owner does not register it ([R-PROJ-01]). It ignores `--hyper` (`shared/hyper.md` §1).

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| S0 Where the product is | the project, the stage | none | read at entry: `references/phases/s0-start.md` (start), `references/product-docs.md` |
| P1 Define | notes, vision, PRDs | G1.9 human | read at entry: `references/phases/p1-define.md`, `references/prd.md`, `assets/decomposition-sheet.md` |
| P2 Design | TRDs, ADRs | G2.1 human | read at entry: `references/phases/p2-design.md`, `references/trd-and-adr.md` |
| P3 Build | a plan, then waves of executors | G3.1 human | read at entry: `references/phases/p3-build.md`, `references/orchestration.md`, `assets/plan-sheet.md` |
| Finish | the run note | none | nothing beyond this file |

## S0 Where the product is

0. Contract
1. Project
2. Where the product is, and what the owner said

## P1 Define (G1.9)

3. Listen and take notes
4. Organize, and the decomposition sheet (G1.9)
5. Write the documents
6. Close the gaps and hand back

## P2 Design (G2.1)

7. Gate and document set
8. Architecture first, then one TRD per PRD
9. Independent review, hand back (G2.1)

## P3 Build (G3.1)

10. Gate and size
11. Plan, coverage check, plan sheet (G3.1)
12. Foundation, then waves
13. Proof over the combined diff, slice end and hand back

## Finish

14. Run note ([R-LEARN-01]) with subject the product's slug, when a stage's hand-back ends the session's work; `partial` while a later stage is left.

## Progress line

`product · <stage> · done <n>/<m> · left <what> · ETA <min> · spend <min>`, when [R-PROG-01] asks for it.

## Exits

- **A request names a later stage than the documents allow**: `references/product-docs.md` §6.
- **Context**: [R-CTX-01]; the documents carry the state, so `/product` again resumes.
