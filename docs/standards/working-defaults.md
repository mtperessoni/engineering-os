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

One independent review per delivery over the combined diff ([R-REV-01], and P-REGRESSION of [R-PROOF-01]). Critical and High findings are fixed and rechecked; at most 5 rounds, or the playbook's lower cap; say `review: N/M`, M the cap that applies; stop and ask when a round is worse than the one before. What counts as worse, each playbook's cap and the Markdown-only case: [review-brief.md](../../playbooks/_shared/review-brief.md).

## 3. Subagents

Read when: dispatching, briefing or continuing a subagent. IDs: R-AGT-01, R-AGT-02; the model tiers are R-AGT-03 in [rules/index.md](../../rules/index.md#rules-loaded-on-their-trigger).

- **When.** Use a subagent for isolation, when it keeps context the main thread should not carry: the final review, heavy reading, a phase its playbook hands over (each playbook names those phases and why, listed in [rules/index.md](../../rules/index.md#standing-approvals-and-exceptions)), or an independent slice in its own worktree.
- **How many.** Independent subagents may run in parallel, within the project's `overrides:` width (at most 2 executors when it sets none; an approved orchestration wave, at most 3). Work that depends on another's result waits for it. A project sets the width as `R-AGT-01: { width: <n>, reason: "..." }` under `overrides:`; `node "$EOS_CORE/tools/run-state/width.mjs" --project <project.yaml>` prints it, capped at 3 with a warning when the project asks for more. Heavy test work (a full suite, an e2e run, a local stack or build) still runs one at a time on the machine, whatever the width ([playbooks/_shared/workspace.md](../../playbooks/_shared/workspace.md) §3 item 6).
- **Brief and return.** A subagent prompt carries goal, acceptance items, done condition and at most 5 paths; it returns at most 15 lines (done, files, tests, gaps), because the main thread reads every line.
- **Ceiling.** A stuck agent is continued, never replaced; one at 60 calls by its own count is not stuck: it writes its state to a file and returns, and the main thread continues it by its ID while its context allows, its count restarting, else a fresh one continues from that file (and the kit, for a tests agent).

## 4. Context

Read when: a session grows long, or a size L phase ends. ID: R-CTX-01.

Keep the context small, because every turn re-reads it: large files and diffs by range, a UI by its text snapshot before a screenshot. Size L runs one phase per session, its handoff (done, left, next step, open decisions) in the plan's log at each phase end or compaction. Past about 200k tokens, suggest /compact or a fresh session at the next slice end or topic change, with the handoff in the hand-back, never mid-task; context size never blocks the work.

## 5. Run notes and kit memory

Read when: a run proves a fact by execution, or a session that committed, opened a PR or posted on a ticket, PR or plan is about to end. ID: R-LEARN-01.

A run writes no lessons, but a fact it proved by execution (a stack command, a login, a data recipe, a locator, a trap with the locator that worked) is kit memory, committed to the run's kit worktree when learned ([knowledge.md §11](../../playbooks/_shared/knowledge.md)), so no later agent discovers it again. A session that committed, opened a PR or posted on a ticket, PR or plan ends with its run note, so the next session knows what is left: `node "$EOS_CORE/tools/run-log/log.mjs" note`, its flags and when to write it in [knowledge-lifecycle §2](../architecture/knowledge-lifecycle.md#2-the-learning-gate).

## 6. Browser checks

Read when: a step checks a screen or writes a browser spec. ID: R-TEST-05.

In the main thread and every subagent, reach a screen live in the browser tool (headless, signed in from a saved login file) before writing its spec, and take each new locator from the code the tool printed or a recipe, never guessed from the source, because guessed selectors made half the spec runs red (plan 071). Every report of browser work says `browser: used` or why not. The method: [browser-testing.md](../../playbooks/_shared/browser-testing.md).

## 7. Editing and one source

Read when: editing files, or writing a doc, a rule, a skill or a tool. IDs: R-EDIT-01, R-SSOT-01.

- **Editing.** Move code by script, never by retyping, because retyping drops or alters lines; edit Markdown and HTML directly, never through a script, because a script edit of prose breaks its wording.
- **One source.** Write each fact once, in its canonical place; reference it, never copy it, because a copy drifts from its source; never edit a generated file.

## 8. Tests

Read when: changing behaviour, writing a test, running a proof, or handing back a slice. IDs: R-TEST-01, R-TEST-02; the proof a change ships on is [R-PROOF-01]. This section is the tests contract of every playbook (plan 096): it states the goal, what a run does not do and how done is decided, and leaves the method to the run.

- **Failing test first.** A behaviour change comes with a test that fails without it: write the failing test first (e2e specs have no red run: feature-development writes them after the build, beside or after its review, after it when the review can change the flow under test, as its playbook says). Unit tests run offline, with fakes and a per-test timeout.
- **Goal.** At the commit that ships, the change does what the ticket asks and breaks nothing it can reach, proved at the lowest cost that gives that proof. A test run serves one of three purposes, each done once for the state it proves: **find the problem** (reproduce what the ticket reports, as reported, within a cap on attempts; done at the first red that shows it); **prove it fixed** (the same test red at the base for the reported reason and green at the commit that ships); **prove nothing else broke** (what the diff reaches fails nothing the base does not). Test minutes go to new evidence for one of these, never to evidence already on record, to setup redone for each test, or to work whose input cannot give a result.
- **Boundaries.** What a run does not do, and why; everything else is the run's call.
  - **T-B1. No full suite for a change that stays inside one module.** The proof is the tests of each module the diff touches and the tests anywhere that import a changed file. A module is the nearest folder above a changed file that holds its own test-runner configuration; when that folder is the repository root, the repository is the module, its tests are the full suite, and the related tests stand as the proof. The full suite runs when the owner asks for it, and the project's CI runs it where the project has one. A lockfile, the package manifest or a root test or build configuration in the diff reaches every module: the ship sheet names the suite as recommended, and the owner decides. The type check and lint cover the projects the diff reaches, the whole repository only for a root change. Why: two bug runs of 2026-12-16 spent 22 and 15 minutes on a suite that found nothing, for a diff whose module ran in 39 seconds; a project-wide type check and lint, about 12 calls a run, took 256 test minutes in 71 runs (plan 098).
  - **T-B2. No repeat of a deterministic result, and no red but the reported one.** One red for the reported reason is the defect found: the test fails on the assertion of the ticket's expected behaviour, with the ticket's actual (bug-resolution `reproduction.md` §4). A red from the test itself (a locator not found, a timeout, a setup or environment error) or one that does not match the ticket's actual is not the defect: it establishes nothing, and the reproduction goes on within its cap, because a spec written from a browser exploration can be wrong on its first run. A red for the reported reason is deterministic unless its record shows a green at the same state, the ticket reports the defect as intermittent (G1's `Reported intermittent: yes`), or the diagnosis names timing (its runs go on the go-ahead, `verify.mjs checks --runs`); a deterministic red is proved fixed by one green run at HEAD. An intermittent one is proved by a test that forces the condition when one can be written, otherwise by green reruns whose record says what they rule out (M green runs rule out, at about 95%, a failure rate above 1 − 0.05^(1/M): 63% for 3, 26% for 10); the default is max(3, k), and more runs only on the owner's word. Why: a 1/1 reproduction got three green runs at every HEAD, and repeats on a fixed ladder took 573 minutes in 39 runs of 2026-11-16 to 12-16 (plans 097, 098).
  - **T-B3. No second run of an established result.** A red or green stands for its state until a file it reaches changes; the state is the tracked files the result reaches, never the run's own untracked specs and output. So the reproduction stops once it shows the defect as reported (its cap on attempts stays), and that red is the base red for the whole run; a green stands at its state, the final batch included; a result recorded at the same SHA by an authoritative source stands too: a CI status, or an executor's raw output that names its SHA. After a change, what failed and what the change reaches run again. Why: results already on record took about 490 of 3,023 test minutes in 71 runs: a base red run up to three times a run, rows a test-only commit could not reach, and final batches over specs green at the same HEAD (plan 098).
  - **T-B4. A Low review finding does not move HEAD by default.** It goes to Not done; when a run fixes one, only what that fix reaches runs again. Why: fixing a Low cost a second review round and the checks again.
  - **T-B5. No browser e2e for an acceptance criterion that has no effect in the UI.** A criterion on an API, a job or data is proved through that interface, below the UI. The bars' own e2e stay: G1's reproduction, the touched flows' regression and design parity. Why: e2e specs took 2,053 of 3,023 test minutes in 71 runs of 2026-11-16 to 12-16 (plan 097).
  - **T-B6. A test that looks wrong is stopped on and reported, never edited to green** ([R-TEST-03]). The tool names the existing tests a diff edits, for the review. Why: models edit tests to get green even when told not to, and this instruction cut it sharply (plan 097, research).
  - **T-B7. No setup per test.** A runner start, a browser, a login, a stack and a build each serve every test that needs them at that state. A stack is up only while a check needs it, is handed to the next agent instead of being rebuilt, and no check starts beside a stack that is starting. Why: each spec paid its own runner start, browser and login inside the 2,053 e2e minutes, and stack and login work redone by other agents took 89, 44 and 54 minutes in three runs (plan 098).
  - **T-B8. No heavy work on an input that cannot give a result.** A malformed call is refused before anything runs; a known environment failure stops the batch at its first occurrence and is reported as environment, never as a result; no command runs past the ceiling of its kind. Why: 8 of 18 reproduction runs in one run ended on a known environment trap, and a malformed call found mid-run cost a final batch (plan 098).
  - **T-B9. No change to the code after the proof a gate cites.** That proof is the last run at its state: the QA hunt and every review fix come before the final batch. Why: a QA hunt after the final batch turned each Critical or High it found into a second final batch (plan 098).
- **A target, not a stop.** The final verification of a simple bug (one module, a deterministic reproduction) takes about 10 minutes; a run that takes longer says in its report what took the time and why. The time stops are §1's.
- **Done when**, graded by `verify.mjs` at the shipping SHA:
  1. A regression test red at the base for the reported reason, green at HEAD (k of N only under T-B2).
  2. Every acceptance criterion maps to a test green at HEAD or to the owner's recorded manual check (P-AC).
  3. The touched modules' tests, the related tests, the type check, lint and build as bound fail nothing the base does not.
  4. A user-facing change with a bound design source matches it (P-DESIGN).
  5. An independent review of the diff that ships leaves no Critical or High open.
  6. Every check not run, reused or skipped is named on the ship sheet with the record that established it or with what was not run: a spec a list dropped, a root module's indirect dependents, the existing tests the diff edits (which the review reads). A saving never shows as green.
- **When tests run.** Before handing back, run the slice's tests and the tests that import touched files.
