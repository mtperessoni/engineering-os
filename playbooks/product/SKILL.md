---
name: product
description: >-
  Use when the owner narrates a product, asks what comes next or wants its design or build: "vou te contar o produto", "e agora?"; yields approved PRDs, TRDs, ADRs and a proved build. Do not use when it is a ticket or defect; use feature-development or bug-resolution.
compatibility: "Needs a shell, git and Node; works in the project's own repository; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.4.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Plans 053, 078, 085."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "test_cmd, lint_cmd, typecheck_cmd, build_cmd, e2e, full_suite, design"
  eos-review-by: "2027-05-16"
---

# product

**Goal.** The owner's narration becomes PRDs, then TRDs and ADRs, each approved on its content, then a skeleton built with every requirement proved, because the owner decides what is built document by document and receives software with the same proof as any other change. The documents live in the target repository's `docs/product/` and carry the state, so any session finds where the product is; no run folder is kept.

## Done when

Each stage ends with its hand-back table and the next stage named, and:

1. **Define.** Each PRD written passes `references/prd.md` §5 except its approval item and is `in-review`, or is `draft` with its missing items listed; `INDEX.md` lists every document with `title:` and `topics:`.
2. **Design.** Each TRD passes `references/trd-and-adr.md` §6 except its approval item and is `in-review`, or lists what it lacks, after an independent review with no Critical or High open.
3. **Build**, over the combined diff from the base branch to the integration HEAD the owner receives (the shipping HEAD), graded through the bindings and `verify.mjs ids` as `references/build.md` says ([R-PROOF-01]):
   - **P-AC.** Every `REQ` of the phase built maps to a test or acceptance command green at the shipping HEAD, or to the owner's recorded manual check; a `REQ` with neither leaves the bar unmet.
   - **P-DESIGN.** When the build touches a user-facing screen, the parity check of `shared/design-parity.md` is green at the shipping HEAD against the design source the PRD, the TRD or the `design` binding names; with none, "no design source" is said on the plan sheet and in the hand-back.
   - **P-REGRESSION.** Each `REQ`'s test was red before its change; the related tests, lint, types and build green at the shipping HEAD; the e2e of the touched flows green; the `full_suite` binding once there, every failure also present at the base; one independent review of the combined diff, not only of each wave, with no Critical or High open.

## Hard limits

- A PRD, TRD or ADR becomes `approved` only on the owner's own word about that document's content, never on a blanket yes, because the owner decides what is built (`references/product-docs.md` §5). Prose only.
- Nothing is written to `docs/product/` but `intake.md` before G1.9 is answered, because the baseline wrote 24 files before any choice of where to start; no executor is dispatched before G3.1 is answered. Prose only; a plan checker proposed.
- Two tasks of one wave never own the same path, a worker never changes a frozen contract, and a task is `done` only on its acceptance command's evidence (`references/orchestration.md` §2, §3), because parallel writers overwrite each other and an executor's "done" is a claim. Prose only; a `PLAN-NNN.yaml` checker proposed.
- Worktrees are kept as `shared/workspace.md` §2a step 5 says, because a task branch may hold unmerged work. `tools/hooks/guard.mjs` holds a forced removal; prose only otherwise.
- The e2e of each wave's flows runs headless, its config with `headless: true` outright, never a variable that defaults to a window ([R-OPS-03], `shared/browser-testing.md` §3); a window only when the owner asks to watch in the session. Prose only.
- The Define and Design documents stay uncommitted unless the owner asks, because the owner edits them before approving; the build commits only to its own integration and task branches. Prose only; a push or PR is held by the [R-OUT-01] ask rules.

## Gotchas

- The baseline resolved a contradiction on the owner's behalf and wrote a full TRD for a one-line PRD: ask a contradiction (`references/prd.md` §4), and pick the TRD depth per PRD (`references/trd-and-adr.md` §2). (plan 053)
- The baseline's PRDs had no metrics and its plan was prose with no model or dependency per task: the PRD gate and the plan schema hold both. (plan 053)
- Analyzing while the narration still arrives clusters a half-heard product wrong: take notes and restate only when the owner is done. (plan 053)
- A merge conflict between tasks means the plan's `owns` were wrong: replan, because resolving it by hand hides the overlap the next wave repeats. (plan 053)
- `verify.mjs checks` and `checks.mjs proof` read a run folder, and a product keeps none: grade through each binding and `verify.mjs ids`, each result with its SHA. (plan 078)
- A wave past 1.5 times its estimate is no stop here, since this playbook runs attended: the progress line says so and the work goes on (`docs/standards/working-defaults.md` §1). (plan 085)

## Stops

1. **G1.9, the decomposition sheet**: which documents the narration becomes, before any is written (plan 053).
2. **G2.1, each TRD and ADR**, approved on its content, after at most 2 review rounds, because the plan and every task derive from it (plan 053).
3. **G3.1, the plan sheet**: its yes covers each wave of that plan, reviewed at most 3 rounds per wave.
4. **Ship: the build's hand-back**, with each bar met or not and `review: N/M`; a push or PR only on the owner's request.

Ask at once when the narration cannot be understood, a design question would change the design, a build is asked on a TRD that is not `approved`, an escalation of `references/orchestration.md` §4 needs the owner, or the repository is no registered project and the owner does not register it. It ignores `--hyper` (`shared/hyper.md` §1).

## S0 Where the product is

The project resolved, or registered on the owner's yes, and the stage the owner's message enters.

## P1 Define (G1.9)

Notes, the decomposition sheet, then vision, index and PRDs, handed back with what each lacks.

## P2 Design (G2.1)

`TRD-000-architecture`, one TRD per PRD at its depth, ADRs, an independent review, handed back for approval.

## P3 Build (G3.1)

A plan with its coverage check and sheet, the foundation, waves with acceptance and a review each, then the proof over the combined diff.

## Finish

The run note with the product's slug as subject, `partial` while a later stage is left. Progress line: `product · <stage> · done <n>/<m> · left <what> · ETA <min> · spend <min>`.

## Know-how

- Read `references/start.md` when the run starts, and `references/product-docs.md` when you take the stage or write any document.
- Read `references/define.md` and `references/prd.md` when the owner narrates or changes a requirement, and `assets/decomposition-sheet.md` when you draft G1.9.
- Read `references/design.md` and `references/trd-and-adr.md` when a PRD goes to design.
- Read `references/build.md` and `references/orchestration.md` when the owner asks to build, and `assets/plan-sheet.md` when you draft G3.1.
- Read `shared/review-brief.md` when review findings come back, `shared/design-parity.md` when the build touches a user-facing screen, and `shared/workspace.md` before you create the first worktree.

## Example

A narration of a bookshop: catalogue, cart, checkout, seller payouts, notifications. The walking skeleton is catalogue, cart and checkout, because a buyer who cannot pay breaks the end-to-end path; payouts and notifications stay `planned` lines on the vision map, with no PRD. Five PRDs for five named capabilities is the mistake.

[R-PROOF-01]: ../../rules/core.md
[R-OUT-01]: ../../rules/core.md
