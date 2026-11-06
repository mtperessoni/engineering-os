# Replies: {PR id} {one-line title}

Facts
- New commits: {repository: SHA, subject} (local, not pushed). Branch {head} on destination {pr_base}. PR state re-read at {time}: {open|other}.
- Tests: related checks {result}; fix tests {red then green names}; e2e rerun {N} of {N}; full suite vs baseline {result}. review: {N}/5. Open findings: {none | list with severity}.
- Not done: {out-of-scope comments, each with an estimate}.

Drafts (English, each claim worded by its status; each body is its file under `ship/`, shown here in full)
- {thread id} · {file:line} · fixed in {SHA}: {what changed, one or two sentences}. Test: {name}. Evidence: {path or link}. (`ship/reply-{thread id}.md`; posted only once {SHA} is on the remote)
- {thread id} · answer: {answer citing code reference, test result or convention}. Evidence: {path}. (`ship/reply-{thread id}.md`)
- {thread id} · out of scope: {why, and the separate delivery with its estimate}. (`ship/reply-{thread id}.md`)
- {Only when a fix changes it} PR description (`ship/pr-description.md`): {full new text}. Changed lines: {list}.
- Re-request (`ship/re-request.md`): {full comment text, mentioning the reviewers' handles}.

Choices (answer by number; A yes, B yes with your edits, C no)
1. Push the new commits to {head} (no amend, no force), then confirm the remote head equals {SHA}. A) B) C)
2. Post the replies as drafted, one answer per thread:
   2.* A) post every reply 2.1 to 2.{n} as drafted
   2.1 {thread id} A) B) C)
   2.2 {thread id} A) B) C)
3. Resolve each thread once its reply is posted, one answer per thread:
   3.* A) resolve every thread 3.1 to 3.{n}
   3.1 {thread id} A) C)
   3.2 {thread id} A) C)
4. {Only when drafted} Update the PR description to `ship/pr-description.md`. A) B) C)
5. Re-request review from {reviewers by role, no names} with `ship/re-request.md`. A) B) C)

A B answer re-renders that body, shows it in full and waits for a new A; an unseen body is never posted. A "fixed in" reply whose commit is not on the remote (push answered C, or not confirmed) goes to Next with its fix. Nothing outward runs before this answer. Approving and merging are never offered.
