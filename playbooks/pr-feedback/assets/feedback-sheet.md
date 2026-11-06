# Feedback sheet: {PR id} {one-line title}

Facts (no answer needed)
- PR: {state}, head {SHA}, destination {pr_base}, worktree {path}, reviewers' verdicts {summary, no names}.
- Comments: {n} open, {n} automated. Triage: {n} fix, {n} answer, {n} out of scope.
- Redacted at capture: {kind: count, thread ids | none}. {Only when a credential was found: thread {id} held a {kind}; rotating it is your call; no draft quotes it.}
- Comment table (thread id · file:line · gist · triage · status `confirmed|probable` · evidence · proposed reply):
  - {id} · {file:line} · {one clause} · {fix|answer|out of scope} · {status} · {evidence path or code reference} · {the reply in one clause}
- Fixes: {fix: files, test level, minutes}; comments grouped into each: {ids}.
- E2E evidence the fixes touch: {specs and folder | none found}.
- Repositories: {repo: base}.
- Planned outward actions, decided only at the replies sheet: push, replies, resolving threads, PR description update when a fix changes it, re-request of review.
- Defaults taken for missing information: {item: default}.

Choices (answer by number)
1. Goal and out of scope: answer the open comments of this PR. Not included: {out-of-scope comments, each its own delivery with an estimate}. A) go B) go with changes C) stop with the triage
2. Estimate and slices for fix, verify, review: {minutes}; {slice list}. A) go B) smaller C) stop
3. Triage per comment (one line each, answer by number and letter, "3.2B"):
   3.1 {id}: proposed {fix|answer|out of scope}. A) as proposed B) other triage, say which C) leave unanswered
   3.2 {id}: ...
4. Decisions inside a fix (only where more than one way to fix is real; answer by number and letter, "4.1B"):
   4.1 {fix, comment ids}: {the question}. A) {option, cost in minutes and files} B) {option, cost} C) {option, cost, only when real}. Recommended: {letter}, because {one clause}.
   4.2 ...
5. {Only when real} E2E rerun: A) rerun {specs} headless B) update {spec} first, then rerun C) skip, say why

Answer like "1A 2A 3.1A 3.2B 4.1A 5A". Items 1 and 2 must be A to proceed; a B on either reprints this sheet with the changed items marked, for a new answer; C ends the run with the triage report. An unanswered 3.n keeps that comment out of the work; an unanswered 4.n keeps its fix out.
