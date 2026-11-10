# Reproduction: {ticket key or slug} {one-line title}

Facts (no answer needed)
{Every line below, "none" included, ends with "(confirmed, E-<id>)" or "(probable, E-<id>)" per contract §7.}
- Status: {not run | not reproduced}, evidence/G1.md ({label}, E-G1).
- Test written: evidence/repro/{file}, {method}, for {the expected behaviour it asserts}; command as bound: {command} ({label}, E-S9).
- Methods tried, in order: {e2e: ran green | ran past its ceiling: {k} attempts, last failure | not run: why} · {forced API failure: ...} · {scripted call: ...} ({label}, E-G1).
- Environment: {entry, probe result at HH:MM | not run: why} ({label}, E-S8).
- Inputs that were defaults: {each ({label}, {evidence ID}) | none ({label}, E-G1)}.
- Ticket: {status; claims as read, e.g. "released in 2.4": not yet checked | none} ({label}, E-S4).
- Context map: {the symptom's path in one line}, work/context-map.md ({label}, E-S7).
- Outside the project: {none: {why} | producer or dependency: what the run needs from it, owner {team}, meanwhile {what the run does}; state {state}} ({label}, {evidence ID}).
- Defaults taken and deviations, other than the inputs above: {each, with the fact it rests on ({label}, {evidence ID}) | none ({label}, E-S3)}.
- No tracked file changed and nothing was posted: main checkouts as in evidence/E-S5.md, rechecked for this sheet ({label}, E-S5, recheck E-S5-{n}).
- Worktrees: the test and its output are in evidence/repro/ and out of the tree; the detached trees this run made stay until the ticket is merged ({label}, E-S11-1).

Choices (answer by number; the recommended answer is marked)
1. Reproduction: A) unblock: {what is needed: the environment back, a login by env-var name, test data, a flag state, a hint on the path to the symptom}; the run executes the written test, with a new count of attempts, and continues at G1 B) accept a static diagnosis: the run diagnoses from the code and the ticket, every cause labelled probable until the fix's regression test fails as predicted C) stop: the run closes as partial with the written test under Next. Recommended: {letter}, because {one clause}.
2. {Only when not reproduced} Ask the reporter: A) draft the question for {what is missing} (not posted; it becomes an outward item) B) no

Answer like "1A". Item 1 must be answered; an unanswered item 2 is taken as B, and the echo says so.
