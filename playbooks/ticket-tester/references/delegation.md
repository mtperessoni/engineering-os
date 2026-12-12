# Delegation: which part runs in a subagent, and what the main thread records

Read when the start ends, before the plan dispatch. The reading of the ticket, the diff and the proofs is the noisiest work of a run, and whatever the main thread reads stays in its context for every later call (plan 034). So by default the main thread shows the sheets, decides, records and grades the gates, and the reading and running go to subagents, each from its brief in `assets/`, rendered by `brief.mjs`. The main thread alone writes the ledger: it appends each subagent's lines when the subagent returns, and never reads the raw ticket, diff or command output. `shared/subagents.md` says how the threads hand over records, progress and a cut return. A subagent asks the owner nothing: a question comes back as a gap, which the main thread asks.

## 1. The plan subagent (P1)

- One plan subagent from `assets/plan-brief.md` does intake, subject commits, surface, rows, QA inputs, traceability, the design source, environment and readiness (`references/test-plan.md` §0 to §6). It reads the tracker and the design through connectors, which the `eos-*` types lack, so the dispatch uses a type that has them, as [R-AGT-03] says.
- When it returns, the main thread appends its lines, writes `repos.<key>.anchor` and `repos.<key>.base` into `state.yaml`, then writes the scope line and the go-ahead from its report (`references/test-plan.md` §8). An answer that changes the plan continues the plan subagent.

## 2. The proof subagent (P2 to P4)

Running checks, writing specs, chasing failures and reading their output are most of a run's calls, so by default they run in one proof subagent from `assets/prove-brief.md`, in the background (plan 034, EFF-02); the main thread waits, records and grades the gates from its report, `evidence/checks.md`, `evidence/final.md` and the matrix's counts, never raw output.

- **Before the dispatch**, per repository at its subject commit: `shared/workspace.md` §2a step 0, commit form; on `reuse` it moves the session's tree there, and the brief names it as that commit's tree. When the `workspace` binding is a skill or has an `after:` skill, the main thread makes the detached trees and the brief names them. With a Vault kit, it opens the run's kit worktree (`shared/workspace.md` §2b) and the brief names it as the kit.
- **While it runs**: a gap that names a call the subagent's tools cannot make (a PR host's status behind a connector) is made by the main thread, its output written to `evidence/`, and the subagent continued. A stop (the stack, a rejected credential, a deployed write) comes back as a gap: the main thread asks the owner at once (`shared/exceptions.md`) and continues the subagent with the answer.
- **When its last report is in**: dispatch the QA judge (`shared/qa.md`, After the hunt) with `shared/qa-judge-brief.md`; the verdict reads the findings as the judge settled them. Then append the lines, the gate lines G-BUILD and G-AC graded as `references/checks-and-proofs.md` §6 says, and write `repos.<key>.worktree` into `state.yaml` (the tree whose HEAD is the tested SHA, which the proof checks read).

## 3. The fix subagents (P6)

A fix after a long proof is the costliest place to work in the main thread (EFF-22), so the work runs in subagents, one at a time:
- a read-only one that names causes and options from the findings (`assets/fix-brief.md`);
- after G-FIX, a new one that makes the approved fixes from those records (`assets/fix-b-brief.md`), never a continuation of the first, because the approved sheet, not the reader's context, settles what it does;
- one read-only reviewer (`shared/review-brief.md`);
- a proof subagent for the re-test (`assets/prove-brief.md`, re-test form).

Each dispatch's type follows [R-AGT-03]. When the `workspace` binding is a skill or has an `after:` skill, the fix brief names it. A later round names its files with its round number, so an earlier round's stay. When the fix subagent returns, the main thread appends its lines (each commit's `side_effect` line with the SHA from git) and writes `repos.<key>.fix_branch` and `repos.<key>.worktree` (the fix tree) into `state.yaml`.
