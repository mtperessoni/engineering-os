# Feedback sheet: {PR id} {one-line title}

Facts (no answer needed)
- PR: {state}, head {anchor SHA}, destination {pr_base}, worktree {path}, reviewers' verdicts {summary, no names}. Run {run folder name}{, previous: {folder} | }.
- Bindings ({repo key}): pr_host {value}, pr_api.ep {path | default: none, PR writes X-DEP}, pr {route | default}, pr_base {value | default}, workspace {value | default}, tests {value | default}, test_cmd {value | default}, lint_cmd {value | default}, typecheck_cmd {value | default}, full_suite {value | default}, repro {value | default}, tracker {value | default}, review {value | default}.
- Baseline at the anchor: {running | done, n failing | not run: why}.
- Comments: {n} open threads ({n} automated, {n} new since the previous round). Triage: {n} fix-defect, {n} fix-change, {n} answer, {n} out of scope, {n} owner question.
- Redacted at capture: {kind: count, thread ids | none}. {Only when a credential was found: thread {id} held a {kind}; rotating it is your call; no draft quotes it.}
- Thread table (thread · file:line · gist · triage · status `confirmed|probable` · evidence · proposed reply):
  - {id} · {file:line} · {one clause} · {label} · {status} · {evidence path or code reference} · {the reply in one clause}
- Fixes: F{n} {files}, {fix-defect: test name and level | fix-change: checks}, {minutes}; threads {ids}.
- E2E specs the fixes touch: {specs and where found | none found}.
- {Only when real} Worktree diverged from the PR head: {local commits | remote moved}, see item 6.
- Planned outward actions, decided only at the replies sheet: push, replies, resolves, PR description update when a fix changes it, re-request of review.
- Defaults taken for missing information: {binding or fact: default, and what rests on it | none}.

Choices (answer by number)
1. Goal and out of scope: answer the open threads of this PR. Not included: {out-of-scope threads, each its own delivery with an estimate}. A) go B) go with changes C) stop with the triage
2. Estimate for fix, verify, review: {minutes}, one slice. A) go B) smaller C) stop
3. Triage per thread (answer by number and letter, "3.2B"):
   3.1 {id}: proposed {label}. A) as proposed B) other triage, say which C) leave unanswered
   3.2 {id}: ...
4. Decisions inside a fix (only where more than one way to fix is real; "4.1B"):
   4.1 F{n} ({thread ids}): {the question}. A) {option, cost in minutes and files} B) {option, cost} C) {option, cost, only when real}. Recommended: {letter}, because {one clause}.
5. Owner questions (no fix is planned until answered):
   5.1 {id}: {the question}. A) {option} B) {option} C) leave it to the reviewer, reply drafted as a question back.
6. {Only when real} Diverged worktree: A) {proposal, e.g. keep the local commits, they are this branch's} B) {alternative} C) stop.
7. {Only when real} E2E rerun: A) rerun {specs} headless, 3 in a row B) update {spec} first, then rerun C) skip, say why

Answer like "1A 2A 3.1A 3.2B 4.1A 5.1B". Items 1 and 2 must be A to proceed; a B on either reprints this sheet with the changed items marked, for a new answer; C ends the run with the triage report. An unanswered 3.n keeps that thread out of the work; an unanswered 4.n keeps its fix out; an unanswered 5.n keeps that thread out.
