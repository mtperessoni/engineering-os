# Working defaults

> Load this when a section's "Read when" line below matches the step you are at; open only that section. Never imported: the always-loaded rules (`rules/core.md`, `rules/delivery.md`, `rules/bootstrap.md`) hold the limits and the run's contract, and these are the process defaults plan 085 moved out of them.

Each section keeps the rule IDs it took over, so a citation such as `[R-AGT-02]` still resolves: [rules/index.md](../../rules/index.md) maps each ID here and keeps its override class. A playbook or a project's `overrides:` may set its own value where the class allows.

- [1. Sizes, slices and progress](#1-sizes-slices-and-progress)
- [2. Review rounds](#2-review-rounds)
- [3. Subagents](#3-subagents)
- [4. Context](#4-context)
- [5. Run notes and kit memory](#5-run-notes-and-kit-memory)
- [6. Browser checks](#6-browser-checks)
- [7. Editing and one source](#7-editing-and-one-source)
- [8. Tests](#8-tests)

## 1. Sizes, slices and progress

Read when: sizing or slicing work, writing its scope, or at a gate or a slice end. IDs: R-DEL-01, R-DEL-02, R-DEL-05, R-PROG-01.

- **Sizes.** Size scales the process, never the proof. S is at most about 5 files or 30 minutes: one line of scope, no minutes estimate ([R-SCOPE-01]). M is one slice. L is more than one slice or crosses a store boundary: it gets a design review, then a short plan in `changes/NNN-<slug>/`. S and M write no plan files.
- **Slices.** A delivery is one vertical slice of about 30 files or 2 hours; bigger work is cut into slices before any code, so each stop shows working software. One PR per delivery unless the owner chooses otherwise.
- **Stops.** Stop and report at the end of each slice. Leftover work starts in a new session, worktree or subagent only on the owner's yes.
- **Progress.** On work longer than one slice, every gate and slice end carries one progress line, done / left / ETA / spend, so the owner never has to ask; there is no timed report between stops.
- **Past 1.5× the estimate.** In an unattended mode (`--hyper`, another autonomous mode, a scheduled job) it is a stop: report and wait for the owner, because nobody is watching the spend. Otherwise the progress line says so and the work goes on.

## 2. Review rounds

Read when: before handing back a delivery, and while its review's findings are fixed and rechecked. ID: R-REV-01 (its always-loaded line asks for the review; the rounds are here).

One independent review per delivery over the combined diff ([R-REV-01], and P-REGRESSION of [R-PROOF-01]). Critical findings are fixed and rechecked; a High is fixed or put to the owner; the loop limit is the delivery contract's for every playbook: 2 rounds by default, and the same failure twice or about 5 differing attempts stops the loop (`playbooks/_shared/delivery-contract.md` §3); say `review: N/M`, M the cap that applies; stop and ask when a round is worse than the one before. A High that is a new vector, outside the approved scope, opens no round: it is a scope question for the owner (`playbooks/_shared/delivery-contract.md` §3). What counts as worse, each playbook's cap and the Markdown-only case: [review-brief.md](../../playbooks/_shared/review-brief.md).

## 3. Subagents

Read when: dispatching, briefing or continuing a subagent. IDs: R-AGT-01, R-AGT-02; the model tiers are R-AGT-03 in [rules/index.md](../../rules/index.md#rules-loaded-on-their-trigger).

- **When.** Use a subagent for isolation, when it keeps context the main thread should not carry: the final review, heavy reading, a phase its playbook hands over (each playbook names those phases and why, listed in [rules/index.md](../../rules/index.md#standing-approvals-and-exceptions)), or an independent slice in its own worktree.
- **How many.** Independent subagents may run in parallel, within the project's `overrides:` width (at most 2 executors when it sets none; an approved orchestration wave, at most 3). Work that depends on another's result waits for it. A project sets the width as `R-AGT-01: { width: <n>, reason: "..." }` under `overrides:`; `node "$EOS_CORE/tools/run-state/width.mjs" --project <project.yaml>` prints it, capped at 3 with a warning when the project asks for more. Heavy test work (a full suite, an e2e run, a local stack or build) still runs one at a time on the machine, whatever the width ([playbooks/_shared/workspace.md](../../playbooks/_shared/workspace.md) §3 item 6).
- **Brief and return.** A subagent prompt carries goal, acceptance items, done condition and at most 5 paths; it returns at most 15 lines (done, files, tests, gaps), because the main thread reads every line.
- **Ceiling.** A stuck agent is continued, never replaced; an agent does not count its calls (`maxTurns` is the net). One that must return with work left writes its state to a file and returns, and the main thread continues it by its ID while its context allows, else a fresh one continues from that file (and the kit, for a tests agent).

## 4. Context

Read when: a session grows long, or a size L phase ends. ID: R-CTX-01.

Keep the context small, because every turn re-reads it: large files and diffs by range, a UI by its text snapshot before a screenshot. Size L runs one phase per session, its handoff (done, left, next step, open decisions) in the plan's log at each phase end or compaction. Past about 200k tokens, suggest /compact or a fresh session at the next slice end or topic change, with the handoff in the hand-back, never mid-task; context size never blocks the work and never forces a new session: a checkpoint is offered, never required.

## 5. Run notes and kit memory

Read when: a run proves a fact by execution, or a session that committed, opened a PR or posted on a ticket, PR or plan is about to end. ID: R-LEARN-01.

A run writes no lessons. A session that committed, opened a PR or posted on a ticket, PR or plan ends with its run note, so the next session knows what is left: a run with a folder gets it from `ledger.mjs close` (plan 103), and a session with no run writes it with `node "$EOS_CORE/tools/run-log/log.mjs" note`, its flags and when in [knowledge-lifecycle §2](../architecture/knowledge-lifecycle.md#2-the-learning-gate).

## 6. Browser checks

Read when: a step checks a screen or runs an e2e test. ID: R-TEST-05.

Validate with an e2e test of the real flow; how to write, explore and run it is the agent's. When the project binds an e2e kit (`e2e_kit` in its `project.yaml`), start from it (§3 of the file below). What not to do while testing is [browser-testing.md](../../playbooks/_shared/browser-testing.md) §2 (plan 099: prescribed procedures cost more than the e2e itself).

## 7. Editing and one source

Read when: editing files, or writing a doc, a rule, a skill or a tool. IDs: R-EDIT-01, R-SSOT-01.

- **Editing.** Move code by script, never by retyping, because retyping drops or alters lines; edit Markdown and HTML directly, never through a script, because a script edit of prose breaks its wording.
- **One source.** Write each fact once, in its canonical place; reference it, never copy it, because a copy drifts from its source; never edit a generated file.

## 8. Tests

Read when: changing behaviour, writing a test, running a proof, lint or a type check, or handing back a slice. IDs: R-TEST-01, R-TEST-02; the proof a change ships on is [R-PROOF-01]. This section is the tests contract of every playbook (plan 096): it states the goal, what a run does not do and how done is decided, and leaves the method to the run.

- **A test that fails without the change.** A behaviour change comes with a test that fails without it and passes with it; when and how it is written is the run's call.
- **Goal.** At the commit that ships, the change does what the ticket asks and breaks nothing it can reach, proved at the lowest cost that gives that proof. A test run serves one of three purposes: **find the problem** (reproduce what the ticket reports, as reported); **prove it fixed** (the same test red at the base for the reported reason and green at the commit that ships); **prove nothing else broke** (what the diff reaches fails nothing the base does not).
- **Boundaries.** What a run does not do; everything else is the run's call.
  - **T-B1. No full suite for a change that stays inside one module.** No module suite after every review round. At the commit that ships, the tests that import the changed files, lint and the type check of the projects the diff reaches, and the touched flows' e2e, pass. The full suite runs when the owner asks for it, and the project's CI runs it. Why: a module suite run after every review round cost about 6 minutes a round, 8 to 13 times a run (plan 099 audit).
  - **T-B2. No repeat of a deterministic result.** One red for the reported reason is the defect found; one green at HEAD proves a deterministic fix. A red from the test itself (a locator not found, a timeout, a setup error) is not the defect. An intermittent defect is proved by a test that forces the condition when one can be written, otherwise by reruns the owner agrees to.
  - **T-B3. No second run of an established result.** A red or green stands for its state until a file it reaches changes. After a change, what failed and what the change reaches run again.
  - **T-B4. A Low review finding does not move HEAD by default**, and a Medium only when the fix is cheap and inside the changed lines; neither asks for a review round.
  - **T-B5. No browser e2e for a criterion that has no effect in the UI.** A criterion on an API, a job or data is proved through that interface.
  - **T-B6. A test that looks wrong is stopped on and reported, never edited to green** ([R-TEST-03]).
  - **T-B7. No setup per test.** A runner start, a browser, a login, a stack and a build each serve every test that needs them at that state, and are handed to the next agent instead of being rebuilt (stack and login rework cost 89, 44 and 54 minutes in three runs, plan 097).
  - **T-B8. Failures the base already has are not the change's.** Compare a failing check with the base once (run it there, or read the base's recorded result), and report it as already there.
  - **T-B10. Lint, the type check and the formatter run once, before the commit that ships.** That commit is the last one before the push or the hand-back, one per repository. Not after an edit, not at a commit in between, not before a test or spec run: when no edit is left, the review's fixes included, the main thread runs the formatter on the changed files, then lint and the type check over the projects the diff reaches (at HEAD when everything is already committed). A subagent runs one only when its brief's acceptance names it. When one fails, everything it lists is fixed in one go, then what failed and what the fix reaches run again, tests included (T-B3); a fix with no effect at runtime (format, types, imports) asks for no review round. An edit or a base merge after them makes a new commit that ships, and they run there over what it reaches. The tests that show the change works still run while building. The one exception is a change whose own proof is one of the three (a type migration, a lint ticket). A repository's own commit hook runs as it is. Why: over 14 days 84 % of the lint and type runs came before a later edit and took about 227 of 334 minutes; once at the end takes about 123, while once at every commit takes about 312 (probable: measured from the transcripts and simulated, 2026-12-24).
- **Done when**, at the shipping SHA, each item reported met or not met with its evidence: the proof of [R-PROOF-01], as `playbooks/_shared/delivery-contract.md` §2 states it. A check not run is named, never shown green.
