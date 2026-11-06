# Replies: {PR id} {one-line title}

Facts
- New commits: {repository: SHA, subject} (local, not pushed). Branch {head} on destination {pr_base}. PR state re-read at {time}: {open|other}.
- Tests: related checks {result}; fix tests {red then green names}; e2e rerun {N} of {N}; full suite vs baseline {result}. review: {N}/5. Open findings: {none | list with severity}.
- Not done: {out-of-scope comments, each with an estimate}.

Drafts (one per thread, English, each claim worded by its status)
- {thread id} · {file:line} · fixed in {SHA}: {what changed, one or two sentences}. Test: {name}. Evidence: {path or link}.
- {thread id} · answer: {answer citing code reference, test result or convention}. Evidence: {path}.
- {thread id} · out of scope: {why, and the separate delivery with its estimate}.

Choices (answer by number; A yes, B yes with your edits, C no)
1. Push the new commits to {head} (no amend, no force). A) B) C)
2. Post the replies as drafted, one answer per thread:
   2.1 {thread id} A) B) C)
   2.2 {thread id} A) B) C)
3. Resolve the threads whose reply was posted: {ids}. A) all B) only {ids} C) none
4. Re-request review from {reviewers by role, no names}. A) B) C)

Nothing outward runs before this answer. Approving and merging are never offered.
