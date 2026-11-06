# Replies: {PR id} {one-line title}

Facts
- New commits: {repository: SHA, subject} (local, not pushed). Branch {head} on destination {pr_base}. PR state re-read at {time}: {open | other}. Remote head still {anchor}: {yes | no, moved to {SHA}}.
- Tests: related checks {result vs baseline}; fix-defect tests {red at anchor, green at HEAD: names}; fix-change checks {result}; e2e {spec: 3/3 | flaky | none found}; full suite vs baseline {result}. review: {N}/5. Open findings: {none | list with severity}.
- New since triage: {thread ids marked new | none}. {A new fix is not here: it went back to the feedback sheet as item {n}.}
- Not done: {out-of-scope threads, each with an estimate}.

Drafts (English, each claim worded by its status; each body is its file under `ship/`, shown here in full)
- {thread id} · {file:line} · fixed in {SHA}: {what changed, one or two sentences}. Test: {name}. Evidence: {path}. (`ship/reply-{thread id}.md`; posted only once {SHA} is on the remote)
- {thread id} · changed in {SHA}: {what changed}. (`ship/reply-{thread id}.md`)
- {thread id} · answer: {answer citing code reference, test result, acceptance item or convention}. (`ship/reply-{thread id}.md`)
- {thread id} · out of scope: {why, and the separate delivery with its estimate}. (`ship/reply-{thread id}.md`)
- {Only when a fix changes it} PR description (`ship/pr-description.md`): {full new text}. Changed lines: {list}.
- Re-request (`ship/re-request.md`): {full comment text}.

Choices (answer by number; A yes, B yes with your edits, C no)
1. Push the new commits to {head} (no amend, no force), then confirm the remote head equals {SHA}. A) B) C)
2. Post the replies as drafted, one answer per thread:
   2.* A) post every reply 2.1 to 2.{n} as drafted
   2.1 {thread id} A) B) C)
   2.2 {thread id} A) B) C)
3. Resolve each thread once its reply is posted:
   3.* A) resolve every thread 3.1 to 3.{n}
   3.1 {thread id} A) C)
4. {Only when drafted} Update the PR description to `ship/pr-description.md`. A) B) C)
5. Re-request review from {reviewers by role, no names} with `ship/re-request.md`. A) B) C)
6. {Only when real} Merge `origin/{pr_base}` into {head} as a merge commit (no rebase, no force), then rerun the related checks and e2e before item 1. A) C)

A B answer re-renders that body, shows it in full and waits for a new A; an unseen body is never posted. A "fixed in" reply whose commit is not on the remote (push answered C, or not confirmed) goes to Next with its fix. Nothing outward runs before this answer. Approving and merging are never offered.
