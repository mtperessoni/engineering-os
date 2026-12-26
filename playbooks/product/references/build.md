# Build: from approved TRDs to a proved skeleton (G3.1)

Read when: the owner asks to build. The outcome is SKILL.md Done when 3: the three bars over the combined diff that ships. `orchestration.md` holds the plan schema, when to run in parallel, the default agent types and the escalation conditions.

**How the bars are graded.** Through the bindings. The baseline is the base-branch commit the integration branch was cut from (`shared/workspace.md` §3). Each task's `evidence` in the plan, and each row of the hand-back table, carries the SHA its proof ran at; a commit after the proof reruns what it can affect.

Orchestration is yours (`shared/delivery-contract.md` §4): build inline or dispatch a planner and executors as the plan's size calls for. Only the limits below are fixed: writers that run in parallel own disjoint paths, each in its own worktree; the foundation's contracts are reviewed and frozen before any wave; and the one review of the combined diff is a fresh agent.

## 1. Gate and size

Take the TRDs the owner names (default: the skeleton phase of every `approved` TRD). A TRD that is `in-review` is not approved, even when the owner asked to build: ask for approval of its content. Check each against `trd-and-adr.md` §6; a failure returns its missing items and stops. Work of size S (`docs/standards/working-defaults.md` §1) gets no plan and no build subagents: say so and do it directly. Skipping the plan never skips the proof of §4, its one independent review included.

## 2. Plan, coverage check, plan sheet (G3.1)

The main thread, or a planner it dispatches for a large plan, writes `docs/product/plans/PLAN-NNN.yaml` in the target repository, from `assets/plan.yaml` (and `PLAN-000`, the foundation, when contracts or conventions do not exist as files yet), the TRD folder, its PRD folder and `orchestration.md` §2. The coverage check of that section holds over the `REQ` IDs of every file of the PRD folder; an unresolved gap goes on the sheet as a question. Fill `assets/plan-sheet.md` in the owner's language and print it. Stop: **G3.1 human**, passed only by the owner's own answer in this session; before it nothing but the plan files is written. Apply a change the answer asks for and go on; do not reprint for a new yes.

## 3. Foundation, then waves

Work from an integration worktree and branch cut from the repository's base branch (the session's own tree when `shared/workspace.md` §2a step 0, new-branch form, says `reuse`). Tasks done one after another need no other tree; tasks written in parallel each get their own worktree and branch cut from it (the recipe is `shared/workspace.md` §2a, read when you create the first).
- **Foundation (`PLAN-000`), serial.** The real contract files and conventions the TRDs name exist, with a test where a contract has behavior (`orchestration.md` §3.1); a reviewer checks that diff against the TRDs and `shared/review-standards.md`. Fix Critical and High findings, put the contract paths in the plan's `frozen:` and commit.
- **A wave.** Form the wave as `orchestration.md` §2 derives it, up to the width of §3 there, and mark its tasks `in_progress`. A dispatched task's brief is `assets/task-brief.md`.
- **Acceptance, by you.** A task is `done` when an output file shows its own acceptance command passing at the task commit; record the commit, the SHA and the file as `evidence`. With no such file, run the command in the task's worktree.
- **Merge.** Merge each `done` task's branch into the integration branch in dependency order, then run this wave's acceptance commands, and an earlier wave's as working-defaults §8 T-B3 says. A conflict stops the wave for a replan (SKILL.md Gotchas).
- **Review findings.** No review per wave: the one independent review reads the combined diff (§4). Severity and rounds are `shared/review-brief.md` §1's; a product keeps no run folder, so the round and what is left open go in the plan's `log`.
- **Close the wave.** As `orchestration.md` §3.5 says, with a progress line.
- **Escalate** on a condition of `orchestration.md` §4.

## 4. Proof over the combined diff, slice end and hand-back

At the integration HEAD, prove SKILL.md Done when 3 by `shared/delivery-contract.md` §2 and §3, over the combined diff from the base branch; lint, types and the formatter once, with no edit left (working-defaults §8, T-B10). A change of what a `REQ` row means is the owner's decision. After the first slice, replan as `orchestration.md` §3.6 says. Stop at the slice end and report. Hand back one table: each `REQ` of the phase, its task, its proof and the SHA it ran at, met or not; each bar met or not; `review: N/M`; the documents touched; the worktrees left; what is left.

[R-PROOF-01]: ../../../rules/core.md
[R-REV-01]: ../../../rules/delivery.md
