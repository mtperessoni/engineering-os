# Build: from approved TRDs to a proved skeleton (G3.1)

Read when: the owner asks to build. The outcome is SKILL.md Done when 3: the three bars over the combined diff that ships. `orchestration.md` holds the plan schema, when to run in parallel, the default agent types and the escalation conditions.

**How the bars are graded.** A product keeps no run folder: run each check through its binding, output to a file, and list its failures from the runner's output. The baseline is the base-branch commit the integration branch was cut from, run in a detached worktree only for a check that fails at the shipping HEAD. Each task's `evidence` in the plan, and each row of the hand-back table, carries the SHA its proof ran at; a commit after the proof reruns what it can affect (`docs/standards/playbook-authoring/outcome-contract.md` §2).

Orchestration is yours (`shared/delivery-contract.md` §4): build inline or dispatch a planner and executors as the plan's size calls for. Only the limits below are fixed: writers that run in parallel own disjoint paths, each in its own worktree; the foundation's contracts are reviewed and frozen before any wave; and the one review of the combined diff is a fresh agent.

## 1. Gate and size

Take the TRDs the owner names (default: the skeleton phase of every `approved` TRD). A TRD that is `in-review` is not approved, even when the owner asked to build: ask for approval of its content. Check each against `trd-and-adr.md` §6; a failure returns its missing items and stops. Work of size S (`docs/standards/working-defaults.md` §1) gets no plan and no build subagents: say so, then do it directly and still test first, because skipping the plan never skips the proof ([R-PROOF-01]). It still gets its one review, by one `eos-reviewer` over its diff ([R-REV-01]), and the proof of §4.

## 2. Plan, coverage check, plan sheet (G3.1)

The main thread, or a planner it dispatches for a large plan, writes `docs/product/plans/PLAN-NNN.yaml` in the target repository, from `assets/plan.yaml` (and `PLAN-000`, the foundation, when contracts or conventions do not exist as files yet), the TRD folder, its PRD folder and `orchestration.md` §2. Run the coverage check of that section yourself, reading the `REQ` IDs from every file of the PRD folder, read-only, and send any gap back to the planner once; an unresolved gap goes on the sheet as a question. Fill `assets/plan-sheet.md` in the owner's language and print it. Stop: **G3.1 human**, passed only by the owner's own answer in this session; before it nothing but the plan files is written. Apply a change the answer asks for and go on; do not reprint for a new yes.

## 3. Foundation, then waves

Work from an integration worktree and branch cut from the repository's base branch (the session's own tree when `shared/workspace.md` §2a step 0, new-branch form, says `reuse`). Tasks done one after another need no other tree; tasks written in parallel each get their own worktree and branch cut from it (the recipe is `shared/workspace.md` §2a, read when you create the first).
- **Foundation (`PLAN-000`), serial.** An executor creates the real contract files and conventions the TRDs name, with a test where a contract has behavior, as `orchestration.md` §3.1 says; a reviewer checks that diff against the TRDs and `shared/review-standards.md`, in the project's terms. Fix Critical and High findings, put the contract paths in the plan's `frozen:` and commit.
- **A wave.** Form the wave as `orchestration.md` §2 derives it, up to the width of §3 there. Do its tasks inline or dispatch executors (`assets/task-brief.md` is the brief, the task's `tier` the default type); tasks run together only when their `owns` are disjoint. Mark each task `in_progress`.
- **Acceptance, by you.** When a task's work returns, read its task's `acceptance` output file and its failures only: the SHA it ran at, the command and its exit. A file that shows the task's acceptance command passing at the task commit makes the task `done` (SKILL.md Hard limits), whatever the form of its header lines; record the commit, the SHA and the output file as `evidence`. Only a missing file, a run at another SHA, another command than the task's or a failing exit runs the task's command in its worktree (working-defaults §8 T-B3).
- **Merge.** Merge each `done` task's branch into the integration branch in dependency order, then run this wave's acceptance commands, and an earlier wave's as working-defaults §8 T-B3 says. A conflict stops the wave for a replan (SKILL.md Gotchas).
- **Check the wave.** Each wave ends with its acceptance commands green and its status from evidence; the one independent review comes over the combined diff of the waves (the final proof below), not after each wave. Its defects are reported by file and line, Critical to Low, and triaged by the severity and round bullets of `shared/review-brief.md` §1 (its `<run>` files and `review` ledger line do not apply: a product keeps no run folder, so the round goes in the plan's `log`). Critical and High are fixed by a new executor task and rechecked, at most 2 rounds and a fix round reading the fix diff only (`shared/delivery-contract.md` §3); no module or full suite runs after a round. Medium and Low go in the plan's `log`.
- **Close the wave.** As `orchestration.md` §3.5 says, with a progress line.
- **Escalate** on a condition of `orchestration.md` §4.

## 4. Proof over the combined diff, slice end and hand-back

At the integration HEAD, prove SKILL.md Done when 3 as the grading paragraph above says: the related tests, lint, types and build; the e2e of the touched flows and, for a user-facing screen, the comparison with the bound design listed for the owner; the base compared only for a check that fails; then one independent review of the combined diff from the base branch (by default one `eos-reviewer`), its Critical fixed and each High fixed or put to the owner (`shared/delivery-contract.md` §2 and §3). A `REQ` row that must change because behavior or acceptance changed is edited in the same commit as the code, and a change of what a row means is the owner's decision; after the first slice, replan as `orchestration.md` §3.6 says. Stop at the slice end and report. Hand back one table: each `REQ` of the phase, its task, its proof and the SHA it ran at, met or not; each bar met or not; `review: N/M`; the documents touched; the worktrees left; what is left.

[R-PROOF-01]: ../../../rules/core.md
[R-REV-01]: ../../../rules/delivery.md
