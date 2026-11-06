# Feedback sheet: {PR id} {one-line title}

Facts (no answer needed)
- PR: {state}, head {SHA}, destination {pr_base}, worktree {path}, reviewers' verdicts {summary, no names}.
- Comments: {n} open, {n} automated. Triage: {n} fix, {n} answer, {n} out of scope.
- Comment table (thread id · file:line · gist · triage · status `confirmed|probable` · evidence):
  - {id} · {file:line} · {one clause} · {fix|answer|out of scope} · {status} · {evidence path or code reference}
- Fixes: {fix: files, test level, minutes}; comments grouped into each: {ids}.
- E2E evidence the fixes touch: {specs and folder | none found}.
- Repositories: {repo: base}.
- Planned outward actions, decided only at the replies sheet: push, replies, resolving threads, re-request of review.
- Defaults taken for missing information: {item: default}.

Choices (answer by number)
1. Goal and out of scope: answer the open comments of this PR. Not included: {out-of-scope comments, each its own delivery with an estimate}. A) go B) go with changes C) stop with the triage
2. Estimate and slices for fix, verify, review: {minutes}; {slice list}. A) go B) smaller C) stop
3. Triage per comment (one line each, answer by number and letter, "3.2B"):
   3.1 {id}: proposed {fix|answer|out of scope}. A) as proposed B) other triage, say which C) leave unanswered
   3.2 {id}: ...
4. {Only when real} E2E rerun: A) rerun {specs} headless B) update {spec} first, then rerun C) skip, say why

Answer like "1A 2A 3.1A 3.2B 4A". Items 1 and 2 must be A or B to proceed. An unanswered item 3.n keeps that comment out of the work.
