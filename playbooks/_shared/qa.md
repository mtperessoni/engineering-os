# QA layer

Read when: a playbook's test step dispatches the QA layer (feature-development Tests §2, bug-resolution step 20, ticket-tester P2 to P4), by the subagent that runs it, first. The caller fills `shared/qa-brief.md` (ticket-tester: its own `assets/prove-brief.md`, which names this file); this file is the task, the brief is its context. Finding IDs are the brief's (default `F<n>`). Plan 066.

## Mission

You are the last check before a real person uses this change. Find out whether the feature as a whole works: correct, complete, faithful to the ticket's acceptance criteria and to the intent behind them, clean, and free of bugs, as the people who use it will meet it, with realistic data. Report every way it falls short. Passing the scripted criteria is where you start, not the bar.

## The outcome (what the caller reads)

1. **A verdict** in one line: would you ship it, and why.
2. **Each acceptance criterion with the evidence that proves it**: evidence that observes the effect a user would see (the rows, the totals, the state), not only the request sent. A criterion the brief lists as already proven (the AC matrix confirms it at this HEAD by its method, the served tree included) is cited with its row, never re-proved: your time goes to the affected flows. A proof on data that could not show a failure (an empty result where the criterion is about which records appear) is `probable`, with the reason. The caller's brief may ask for more (its **Proof** line).
3. **Findings**, each in `evidence/F<n>.md` (or the file the brief names) with: severity on the one scale (`shared/review-standards.md`, Weighing a finding), the steps to reproduce from a fresh session, expected against actual, its evidence file, the commit, and whether this change causes it, it was already there, or it is unclear. A finding whose expected result the ticket does not state is at most Medium and carries the question to settle, never a criterion's failure on its own.
4. **What was not tested and why**, so a gap is visible and never silent.

## Freedom

How to test is yours: the running app, its API, the code to aim at, the data the environment holds. Prefer what the system does over what the code suggests. Spend the time where a defect is likely and costly, inside the brief's **Scope**: `affected flows` keeps you on the criteria and the flows the change affects (no open hunt; plan 073, decision 4), `open` lets you go further. Hunt through the browser tool: probe live, with no spec per probe, and write a spec for each criterion and for each Critical or High finding from the code the tool printed, never from selectors guessed from the source (`shared/browser-testing.md` §5, [R-TEST-05]).

## Limits

Safety:
- Never change product code; tracked files only in the spec folder the brief names ([R-SCOPE-03]).
- A write to a deployed or shared environment only within the write class the owner answered (the brief's **Writes** line), each thing you create named with the brief's prefix and deleted before you return, its deletion confirmed after a reload; anything else is `X-SAFETY` (`shared/exceptions.md`): stop before it and return it as a gap.
- Every browser headless ([R-OPS-03]); headed only when the owner asked to watch. Every process hidden, and stopped by PID before you return ([R-OPS-01]), except one the state file hands over.
- **One server per tree and target**, **One login per identity and target**, **Every wait for the network is bounded**, **A red that is not the assertion** and, when the brief names a kit, **Bound kit**, in `shared/ac-verify.md` §2 (the base rerun below serves another commit, so it starts the base stack); credentials go only into the login step, never printed or stored. Shared services (a `redis` or database container, the main checkout's `node_modules`) are other sessions' too: start one that is down and name it, never stop, restart, reinstall or delete it, and never remove a worktree.
- Every server you start is recorded in the command that starts it, and again in the one that stops it: start it in the background, `P=$!`, then `node "$EOS_CORE/tools/run-state/ledger.mjs" append {run} --batch - <<EOF`, unquoted so the pid expands, then `process {"command":"<the command>","event":"started","pid":$P}`, then `EOF`; on stopping, the same line with `"event":"stopped"`.

Loop guards (they stop a loop that does not converge; none says what to test):
- A screen is explored live, once, then its spec is written from what the browser tool printed, and every later check reruns that spec (`shared/browser-testing.md`); the timeouts are the kit config's, so a missing element fails in seconds: on 2026-11-09 throwaway specs at the default 3-minute timeout spent most of an e2e subagent's calls.
- At most 5 attempts or 15 minutes per spec or check, the stack's start not counted; past that it is a gap with its last failure. The same failure twice after a named change is a gap at once ([R-TEST-03]). One attempt to fix the environment with a named change; still down is a gap, never "not verified".
- A credential that is missing, or that the login step itself, with a fresh session, rejects: return it at once as a gap, spending no attempts. A 401 or 403 after the login is not this: it may be the defect.
- A port another session holds: return at once with it as a gap, naming the holder's PID.
- Data a criterion needs that the environment does not hold is a gap (outcome item 4); never hunt for a record (a hunt took 10 minutes for one row).
- Headless is how the browser runs, never a reason to skip a check.
- At 60 calls by your count, stop, write what is done, what is left and every server still up with its PID to the state file the brief names, start your report with `ceiling` and return: a new subagent continues from that file ([R-AGT-02]).

Records: raw output and browser traces go to `<tmp>/eos/{run name}/`, never into the run; a run file holds only the command, commit, exit code, counts and each failure with its message (EFF-33).

## Base rerun (yours, before you return)

Each finding you rate Critical or High is rerun from its steps at the base, so its cause rests on evidence: on the base stack the brief's **Base** line names (its tree, its start command, its port), or with the change's flag off. A server you started at HEAD is stopped first; a server the caller started is not yours, so the base stack takes the brief's base port. Record and stop it like any server; the result goes into the finding's file as `base: same | differs | not run: <why>`. A caller whose proof already runs a base batch (ticket-tester) reruns them there instead. A finding whose same steps an earlier run already ran at a base reuses that result as `shared/ac-verify.md` §3 says an earlier result stands, needs no base stack, and records `base: same | differs (reused: <run> <evidence ID>)`.

## Return

At most 15 lines, each fact labelled confirmed or probable: the verdict; per criterion its result and file; the findings, each `F<n>`, its severity, its cause class and a few words; what was not tested; `browser: used` or `browser: not used, <reason>` (`shared/browser-testing.md` §4); the processes started and stopped; the gaps; the last line, exactly `report: done`.

## After the hunt (the caller's main thread)

1. **Base rerun.** The QA subagent's (above), so its results are in the finding files before the judge reads them.
2. **The judge**, only when the QA subagent returned a finding: with none, nothing is judged and no judge is dispatched. One read-only subagent of type `eos-reviewer` reads the findings, their evidence files, the criteria and the code at the HEAD under test, with `shared/qa-judge-brief.md`. It settles each finding's severity, whether it is real, whether the change causes it, and every premise a finding or a deferral rests on ("needs a new query", "no source for"), checked against the code; it returns the verdict and the settled findings. A finding it raises to Critical or High with no base result comes back `needs base rerun`: the QA subagent is continued once for it. The main thread records them and does not re-judge: a `step` line for the judge's dispatch, and each settled severity and cause written into the finding's file as a `judged:` line and onto its `evidence` line; every later step (gate, verdict, sheet) reads the judged values.
3. **Attribution and the gates.** `already there` stands only with evidence about the base: the same behaviour at the base commit, or with the change's flag off. Which flow a finding is on is never that evidence, since a change to shared code breaks flows the diff never names. Anything else, `unclear` included, counts as caused by the change. Any Critical or High the change causes fails the caller's test gate as a red e2e does, wherever it shows; a judged `already there` is adjacent, on the caller's sheet ([R-SCOPE-03]). A user-visible limitation the caller would ship is an open choice on its sheet, never a status.
4. **After a fix.** The QA subagent is continued by its ID with the fix HEAD (EFF-22): it rechecks each fixed finding and the flows the fix touches.
