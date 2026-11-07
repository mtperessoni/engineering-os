# Feedback sheet: {PR id} {one-line title}

Facts (no answer needed; every line ends with its label, contract §7, the Defaults, Outside the project and Planned outward actions lines and each sub-line included)
- PR: {state}, head {anchor SHA}, destination {pr_base} ({binding | default}), reviewers' verdicts {summary, no names}. Author: {the owner, checked | default: handle unknown, because {the refusal}}. Run {subject}/runs/{run folder}{, previous: {folder} | }. ({confirmed | probable}, E-S0.4)
- Bindings ({repo key}): pr_host {value}, pr_api.ep {path | default: none, PR writes X-DEP}, pr {route | default}, pr_base {value | default}, workspace {value | default}, tests {value | default}, test_cmd {value | default}, lint_cmd {value | default}, typecheck_cmd {value | default}, full_suite {value | default}, repro {value | default}, tracker {value | default}, review {value | default}. (confirmed, E-S0.3)
- Workspace: {existing worktree {path relative to <main>}, at {SHA}, {n} commits ahead and {n} behind the remote branch | made after your answer, only when a fix is approved}. Baseline: starts after your answer, only when a fix is approved. ({confirmed | probable}, E-S0.5)
- Ticket: {key: acceptance items read, the ones a thread touches | none: no key or no tracker bound}. ({confirmed | probable}, E-{id})
- Comments: {n} listed over {pages} pages, {n} deleted skipped, {n} threads resolved by deletion (listed, no reply); {n} open threads by {n} resolution reads: {n} from people, {n} bot claims, {n} bot status posts (no reply), {n} new since the previous round. Triage: {n} fix-defect, {n} fix-change, {n} fixed-local, {n} answer, {n} out of scope, {n} owner question. (confirmed, E-S0.4, E-S1.1-status)
- Redacted at capture: {kind: count, thread ids | none}. {Only when a credential was found: thread {id} held a {kind}; rotating it is your call; no draft quotes it.} (confirmed, E-S0.4)
- Thread table (thread · file:line · gist · triage · basis · proposed reply, then the row's one label at its end):
  - {id} · {file:line} · {one clause} · {triage} · {code reference `path:line` or local commit SHA} · {the reply in one clause}{; a probable row: what would confirm it}. ({confirmed | probable}, E-S1.1-{id})
  - {Only for a loosened test in the local commits} L{n} · {file:line} · {before -> after, one clause} · loosened test ([R-TEST-03]) · {SHA} · see item 4. ({confirmed | probable}, E-S0.5)
- Fixes: F{n} {files}, {fix-defect: test name and level | fix-change: checks | fixed-local: {SHA}, verified by {test or checks}}, {minutes}; threads {ids}. ({confirmed | probable}, {evidence IDs of the verifying runs})
- E2E specs the fixes touch: {specs and where found | none found}. ({confirmed | probable}, E-S1.2)
- {Only when real} Local commits not on the remote: {SHA subject, one per line, with the threads each fixes}; uncommitted: {paths | none}. See item 6. (confirmed, E-S0.5)
- {Only when real} Destination moved: origin/{pr_base} is {n} commits past the merge base; merge check {clean | {n} conflicts}. ({confirmed | probable}, E-{id})
- Outside the project: {producer or dependency a thread or fix needs that no repository of the project holds, what is needed, its owner, its state, what the run does meanwhile | none}. ({confirmed | probable}, E-{id})
- Planned outward actions, decided only at the replies sheet: push, replies{, summary comment (for {threads with no reply call})}, resolves, PR description update when a fix changes it, re-request of review{; blocked: {what is missing, X-DEP}}. ({confirmed | probable}, E-S0.4)
- Time: estimate {min}, spent {min} at this sheet. (confirmed, E-S1.2-estimate, E-{id of this sheet's budget check, contract §6})
- Defaults taken and deviations (one sub-line each, labelled for the fact it rests on):
  - {binding, fact or step: what was taken or changed, the fact it rests on (a 403, a missing file), and what rests on it | none}. ({confirmed | probable}, E-{id})

Choices (answer by number; with several PRs, prefix each item with its PR, "412/3.1A")
1. Goal and out of scope: answer the open threads of this PR. Not included: {out-of-scope threads, each its own delivery with an estimate}. A) go B) go with changes C) stop with the triage
2. Estimate for fix, verify, review: {minutes, and what drives them}, one slice; the Time line holds its record. A) go B) smaller C) stop
3. Triage per thread (answer by number and letter, "3.2B"):
   3.1 {id}: proposed {triage}. A) as proposed B) other triage, say which C) leave unanswered
   3.2 {id}: ...
4. Decisions inside a fix (only where more than one way is real, and for each loosened test; "4.1B"):
   4.1 F{n} ({thread ids}): {the question}. A) {option, cost in minutes and files} B) {option, cost} C) {option, cost, only when real}. Recommended: {letter}, because {one clause}.
   4.{n} L{n} `{path:line}` loosened in {SHA}: A) restore the exact assertion, {minutes} B) keep it, with your reason. Recommended: A, because a loosened test hides the defect ([R-TEST-03]).
5. Owner questions (no fix is planned until answered):
   5.1 {id}: {the question}. A) {option} B) {option} C) leave it to the reviewer, reply drafted as a question back.
6. {Only when real} Local commits not on the remote: A) keep them as this branch's work, verify the threads they fix, and push them with the fixes B) {alternative} C) stop.
7. {Only when a fix touches a spec} E2E rerun: A) rerun {specs} headless, 3 in a row B) update {spec} first, then rerun C) skip, say why

Recommended: {the line you would send, e.g. "1A 2A 3.1A 3.2A 4.1A 7A"}, because {one clause}.

Items 1 and 2 must be A to proceed. A B on either reprints this sheet with the changed items marked, for a new answer. A C ends the run with the triage report. An unanswered 3.n or 5.n keeps that thread out of the work, and an unanswered 4.n keeps its fix out. An unanswered 6 stops before the first commit. An unanswered 7 means no e2e claim in any reply.
