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

From the owner's narration to built code in the project's own repository: PRDs, then TRDs and ADRs, the owner approving each one's content, then the skeleton built with every requirement proved. The documents live in the target repository's `docs/product/` and carry the state, so any session finds where the product is and no run folder is kept; the Vault holds only the project's registration and the run note. The owner wants to decide what is built, document by document, and to receive working software with the same proof as any other change.

## Done when

Each stage ends with its hand-back table and the next stage named, and:

1. **Define.** Each PRD written passes `references/prd.md` §5 and is `in-review`, or is `draft` with its missing items listed; `INDEX.md` lists every document with `title:` and `topics:`.
2. **Design.** Each TRD passes `references/trd-and-adr.md` §6 or lists what it lacks, after an independent review with no Critical or High open.
3. **Build**, over the combined diff from the base branch to the integration HEAD the owner receives (the shipping HEAD) ([R-PROOF-01]):
   - **P-AC.** Every `REQ` of the phase built maps to a test or acceptance command green at the shipping HEAD, or to the owner's recorded manual check; the hand-back table names each, and a `REQ` with neither leaves the bar unmet.
   - **P-DESIGN.** When the build touches a user-facing screen, the parity check of `shared/design-parity.md`, through the project's e2e runner, is green at the shipping HEAD against the design source the PRD, the TRD or the project's `design` binding names; with none, "no design source" is said on the plan sheet and in the hand-back.
   - **P-REGRESSION.** Each `REQ`'s test was red before its change ([R-TEST-01]); the related tests, lint, types and build are green at the shipping HEAD; the e2e of the touched flows is green; the `full_suite` binding ran once there, in the background, with every failure also present at the base; and one independent review of the combined diff, not only of each wave, leaves no Critical or High open.

**How the build bars are graded.** The proof tools that read a run folder (`verify.mjs checks` and `suite`, `checks.mjs proof`) cannot grade a product, whose state is its documents and its plan. So each check runs through its binding with its output in a file ([R-OPS-02]), and `node "$EOS_CORE/tools/run-state/verify.mjs" ids <test|tsc|lint> <output file>` lists its failures. The baseline is the base-branch commit the integration branch was cut from, run in a detached worktree for a failure seen at the shipping HEAD. Each task's `evidence` in the plan, and each row of the hand-back table, carries the SHA its proof ran at; a commit after the proof reruns what it can affect (`docs/standards/playbook-authoring/outcome-contract.md` §2).

## Hard limits

- A PRD, TRD or ADR becomes `approved` only on the owner's own word about that document's content, never on a blanket yes, because the owner decides what is built ([R-SCOPE-01]; the status rule is `references/product-docs.md` §5). Prose only.
- Nothing is written to `docs/product/` but `intake.md` before the decomposition sheet is answered (G1.9), because the baseline wrote 24 files before any choice of where to start (plan 053). No executor is dispatched before the plan sheet is answered (G3.1). Prose only; a plan checker proposed (below).
- Two tasks of one wave never own the same path, a worker never changes a frozen contract, and a task is `done` only on its acceptance command's evidence, because parallel writers otherwise overwrite each other and an executor's "done" is a claim. Prose only; a checker over `PLAN-NNN.yaml` (disjoint `owns` per derived wave, every `REQ` covered, an `acceptance` per task, `done` only with `evidence`) proposed.
- No worktree is removed by the run or a subagent, because a task branch may hold unmerged work; they are listed at the hand-back. Held for a forced removal by `tools/hooks/guard.mjs`; prose only otherwise.
- The documents of Define and Design stay uncommitted unless the owner asks, because the owner reads and edits them before approving; the build commits only to its own integration and task branches. Nothing is pushed and no PR is opened ([R-OUT-01]). Prose only for commits.

## Gotchas

- The baseline resolved a contradiction on the owner's behalf and wrote a full TRD for a one-line PRD: a contradiction is asked (`references/prd.md` §4), and `references/trd-and-adr.md` §2 decides full TRD, mini-TRD, ADR only or none per PRD. Origin: plan 053 baseline.
- The baseline's PRDs had no metrics and its plan was prose with no model or dependency per task: the PRD gate (`references/prd.md` §5) and the plan schema (`references/orchestration.md` §2) hold both. Origin: plan 053 baseline.
- A merge conflict between tasks means the plan's `owns` were wrong: replan; resolving it by hand hides the overlap the next wave repeats. Origin: plan 053.

## Stops

1. **G1.9, the decomposition sheet**: which documents the narration becomes, before any is written (origin above).
2. **G2.1, each TRD and ADR**: approved on the owner's word on its content, a third standing stop because the plan and every task derive from it (plan 053).
3. **G3.1, the plan sheet**: the go-ahead for the build; its yes covers each wave of that plan (`rules/index.md`, R-AGT-01).
4. **Ship: the build's hand-back**, with each bar met or not and `review: N/M`; a commit or push only on the owner's request.

Ask at once ([R-ASK-01]) when: the narration cannot be understood; a design question would change the design (`references/prd.md` §4 sets how); the owner asks to build on a TRD that is not `approved`; an escalation of `references/orchestration.md` §4 needs the owner's decision; the repository is no registered project and the owner does not register it ([R-PROJ-01]).

This playbook ignores `--hyper` (`shared/hyper.md` §1): its stops are the owner's approval of documents and plans. Say so in one line and run as usual.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| S0 Where the product is | the project, the stage | none | read at entry: `references/phases/s0-start.md` (start), `references/product-docs.md` |
| P1 Define | notes, vision, PRDs | G1.9 human | read at entry: `references/phases/p1-define.md`, `references/prd.md`, `assets/decomposition-sheet.md` |
| P2 Design | TRDs, ADRs | G2.1 human | read at entry: `references/phases/p2-design.md`, `references/trd-and-adr.md` |
| P3 Build | a plan, then waves of executors | G3.1 human | read at entry: `references/phases/p3-build.md`, `references/orchestration.md`, `assets/plan-sheet.md` |
| Finish | the run note | none | nothing beyond this file |

## S0 Where the product is

Read `references/phases/s0-start.md` first.

0. Contract
1. Project
2. Where the product is, and what the owner said

## P1 Define (G1.9)

Read `references/phases/p1-define.md` when step 3 is next.

3. Listen and take notes
4. Organize, and the decomposition sheet (G1.9)
5. Write the documents
6. Close the gaps and hand back

## P2 Design (G2.1)

Read `references/phases/p2-design.md` when step 7 is next.

7. Gate and document set
8. Architecture first, then one TRD per PRD
9. Independent review, hand back (G2.1)

## P3 Build (G3.1)

Read `references/phases/p3-build.md` when step 10 is next.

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
