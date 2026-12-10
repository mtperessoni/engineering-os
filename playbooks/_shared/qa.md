# QA layer

Read when: a playbook's test step dispatches the QA layer (feature-development Tests §2, bug-resolution step 20, ticket-tester P2 to P4), by the subagent that runs it, first; and by the caller's main thread at its tests phase, for **The tests contract**, which binds it too. The caller fills `shared/qa-brief.md` (ticket-tester: its own `assets/prove-brief.md`, which names this file); this file is the task, the brief is its context. Finding IDs are the brief's (default `F<n>`). Plans 066 and 079.

## Mission

You are the last check before a real person uses this change. Find out whether the feature as a whole works: correct, complete, faithful to the ticket's acceptance criteria and to the intent behind them, clean, and free of bugs, as the people who use it will meet it, with realistic data. Report every way it falls short. Passing the scripted criteria is where you start, not the bar.

## The outcome (what the caller reads)

1. **A verdict** in one line: would you ship it, and why.
2. **Each acceptance criterion with the evidence that proves it**: evidence that observes the effect a user would see (the rows, the totals, the state), not only the request sent. A criterion the brief lists as already proven (the AC matrix confirms it at this HEAD by its method, the served tree included) is cited with its row, never re-proved: your time goes to the affected flows. A proof on data that could not show a failure (an empty result where the criterion is about which records appear) is `probable`, with the reason. The caller's brief may ask for more (its **Proof** line).
3. **Findings**, each in `evidence/F<n>.md` (or the file the brief names) with: severity on the one scale (`shared/review-standards.md`, Weighing a finding), the steps to reproduce from a fresh session, expected against actual, its evidence file, the commit, and whether this change causes it, it was already there, or it is unclear. A finding whose expected result the ticket does not state is at most Medium and carries the question to settle, never a criterion's failure on its own.
4. **What was not tested and why**, so a gap is visible and never silent.

## The tests contract

The tests phase, its main thread and every agent it dispatches, has one goal and seven boundaries (plan 079). **The goal** is [R-PROOF-01]'s three bars at the HEAD that ships, unchanged: every acceptance criterion has an end-to-end test that observes its effect as a user sees it, green; a user-facing change with a bound design source matches it by value and structure on the bound frames, at the states and widths they show (P-DESIGN); the full suite fails nothing the baseline does not. How to reach them is yours. Each boundary is an outcome limit with its reason; none is a count to hit or a tool that refuses a call.
- **B1. Prove at the end, not along the way.** The e2e and parity set first runs on the candidate HEAD, after build and review; during build only the unit and integration tests of the touched files run. Why: specs run as the work went were rerun at the same SHA again and again (EFF-08).
- **B2. Fix in batch, rerun what failed.** A batch's failures are triaged and fixed together; then only the failed specs rerun, plus the regression specs of the kit areas the fixes reach (`verify.mjs checks --only-failed`, `shared/ac-verify.md` §1a). A spec that fails and then passes with no change is flaky, recorded by the tool, never retried in a loop. A change that clears a flaky flag (a longer wait, a retry, a changed assertion) goes into the fix cycle's review round even when it touches only tests, because a spec-only change can hide the failure ([R-TEST-03]). Why: a rerun after each fix multiplied the runs of the same specs.
- **B3. The final batch reruns everything.** After the last fix, at the shipping HEAD, `verify.mjs checks --final` runs every e2e and parity spec of the run, the touched areas' regression specs and the full suite once. It is the only run the AC matrix cites (`verify.mjs cite`); a red in it opens a new fix cycle. Why: it is the proof that one fix did not break another.
- **B4. The same failure twice is a gap; two fix cycles, then ask.** A failure that fails the same way after a fix is a gap at once ([R-TEST-03]); one that changes after each fix gets at most two fix cycles, then it goes to the owner with what was tried (`X-REPEAT`, [R-ASK-01]). Why: a loop that does not converge costs more than the question.
- **B5. Never discover the same thing twice.** The first time a run learns a fact of the environment (how to start or stop the stack, a login, where data of a kind lives, a locator or a navigation path), it writes it to the kit before using it again, with `npm run learn` in the run's kit worktree (`e2e-kit/references/retro.md` §2a), or, with a tracked-suite kit, into the run's report (`shared/knowledge.md` §11); what is worth writing is the write filter of `shared/knowledge.md` §11. A new agent or a new run starts from the kit; a gap in the kit is fixed in the kit, never worked around inside one ticket's spec. Why: what one agent learned stayed in it, and the next agents of the same run rediscovered the stack, the logins and the data ([R-LEARN-01]).
- **B6. Read the memory first, reuse before writing.** The first thing a tests agent reads is the brief of each area the change touches, resolved from the diff (`npm run brief -- --from-diff <base>` in the kit), before the source or the browser. A ticket spec imports and extends what the kit has; it never re-implements a login, a navigation or a data lookup the kit holds. Why: an area's regression spec and page object went unused though its brief lists them; a model told to read its memory before acting does markedly better (`docs/research/agent-memory-2026-12.md`).
- **B7. Explore only what the kit does not know.** Live exploration in the browser tool is for screens and states the kit lacks: once, then its spec is written from what the tool printed and every later check reruns that spec (`shared/browser-testing.md` §5). Data is never hunted through specs: what the kit and the project's data recipes cannot find is a gap (outcome item 4). Why: throwaway probe specs ran again and again to find records.

Time is bounded by rules that already exist: the stop at 1.5× the estimate ([R-DEL-02]) and B4; the 60-call ceiling is context hygiene (`shared/subagents.md`), and with B5 a fresh agent starts from the kit. The run audit reports the contract's signals and enforces none (`log.mjs signals`, `run-audit` P1).

## Freedom

How to test is yours: the running app, its API, the code to aim at, the data the environment holds. Prefer what the system does over what the code suggests. Spend the time where a defect is likely and costly, inside the brief's **Scope**: `affected flows` keeps you on the criteria and the flows the change affects (no open hunt; plan 073, decision 4), `open` lets you go further. Hunt through the browser tool: probe live, with no spec per probe, and write a spec for each criterion and for each Critical or High finding from the code the tool printed, never from selectors guessed from the source (`shared/browser-testing.md` §5, [R-TEST-05]).

## Limits

Safety (on top of the `shared/brief-common.md` Never block, which holds the git, process, browser, raw-output and shared-service limits):
- Product code stays as it is; the only tracked files you change are in the spec folder the brief names, and the area files `npm run learn` commits to the run's kit worktree of a Vault kit (B5; a tracked-suite kit gets none, `shared/knowledge.md` §11) ([R-SCOPE-03]; prose: no check holds it).
- A write to a deployed or shared environment only within the write class the owner answered (the brief's **Writes** line), each thing you create named with the brief's prefix and deleted before you return, its deletion confirmed after a reload; anything else is `X-SAFETY` (`shared/exceptions.md`): stop before it and return it as a gap.
- **One server per tree and target**, **One login per identity and target**, **Every wait for the network is bounded**, **A red that is not the assertion** and, when the brief names a kit, **Bound kit**, in `shared/ac-verify.md` §2 (the base rerun below serves another commit, so it starts the base stack); credentials go only into the login step.
- Every server you start is recorded in the command that starts it, and again in the one that stops it: start it in the background, `P=$!`, then `node "$EOS_CORE/tools/run-state/ledger.mjs" append {run} --batch - <<EOF`, unquoted so the pid expands, then `process {"command":"<the command>","event":"started","pid":$P}`, then `EOF`; on stopping, the same line with `"event":"stopped"`.

Loop guards (they stop a loop that does not converge; none says what to test; B1 to B7 above are the tests phase's own):
- The timeouts are the kit config's, so a missing element fails in seconds.
- At most 5 attempts or 15 minutes per spec or check, the stack's start not counted; past that it is a gap with its last failure. The same failure twice after a named change is a gap at once ([R-TEST-03]). One attempt to fix the environment with a named change; still down is a gap, never "not verified".
- A credential that is missing, or that the login step itself, with a fresh session, rejects: return it at once as a gap, spending no attempts. A 401 or 403 after the login is not this: it may be the defect.
- A port another session holds: return at once with it as a gap, naming the holder's PID.
- Headless is how the browser runs, never a reason to skip a check.
- At the ceiling (the brief-common Ceiling block), the state file also names every server still up with its PID.

Records: browser traces go with the raw output to `<tmp>/eos/{run name}/` (the brief-common Never block, EFF-33).

## Base rerun (yours, before you return)

Each finding you rate Critical or High is rerun from its steps at the base, so its cause rests on evidence: on the base stack the brief's **Base** line names (its tree, its start command, its port), or with the change's flag off. A server you started at HEAD is stopped first; a server the caller started is not yours, so the base stack takes the brief's base port. Record and stop it like any server; the result goes into the finding's file as `base: same | differs | not run: <why>`. A caller whose proof already runs a base batch (ticket-tester) reruns them there instead. A finding whose same steps an earlier run already ran at a base reuses that result as `shared/ac-verify.md` §3 says an earlier result stands, needs no base stack, and records `base: same | differs (reused: <run> <evidence ID>)`.

## Return

The brief-common Return block, whose lines here are: the verdict; per criterion its result and file; the findings, each `F<n>`, its severity, its cause class and a few words; what was not tested.

## After the hunt (the caller's main thread)

1. **Base rerun.** The QA subagent's (above), so its results are in the finding files before the judge reads them.
2. **The judge**, only when the QA subagent returned a finding: with none, nothing is judged and no judge is dispatched. One read-only subagent of type `eos-reviewer` reads the findings, their evidence files, the criteria and the code at the HEAD under test, with `shared/qa-judge-brief.md`. It settles each finding's severity, whether it is real, whether the change causes it, and every premise a finding or a deferral rests on ("needs a new query", "no source for"), checked against the code; it returns the verdict and the settled findings. A finding it raises to Critical or High with no base result comes back `needs base rerun`: the QA subagent is continued once for it. The main thread records them and does not re-judge: a `step` line for the judge's dispatch, and each settled severity and cause written into the finding's file as a `judged:` line and onto its `evidence` line; every later step (gate, verdict, sheet) reads the judged values.
3. **Attribution and the gates.** `already there` stands only with evidence about the base: the same behaviour at the base commit, or with the change's flag off. Which flow a finding is on is never that evidence, since a change to shared code breaks flows the diff never names. Anything else, `unclear` included, counts as caused by the change. Any Critical or High the change causes fails the caller's test gate as a red e2e does, wherever it shows; a judged `already there` is adjacent, on the caller's sheet ([R-SCOPE-03]). A user-visible limitation the caller would ship is an open choice on its sheet, never a status.
4. **After a fix.** The QA subagent is continued by its ID with the fix HEAD (EFF-22): it rechecks each fixed finding and the flows the fix touches.
