# Replies: {PR id} {one-line title}

Facts (every line ends with its label, contract §7)
- New commits: {repository: SHA, subject} (local, not pushed) | none ({replies-only route | no fix approved}). Branch {head} on destination {pr_base} ({binding | default}). ({confirmed | probable}, E-{id})
- PR state re-read at {time}: {open | other}. Branch check (`shared/outward.md` §4): remote head still {anchor}: {yes | no, moved to {SHA}}; local log holds only this run's commits{ and the local commits kept by feedback item 6}: {yes | no}. (confirmed, E-S3.1)
- Tests: related checks {result vs baseline}; fix-defect and fixed-local tests {red at anchor, green at HEAD: names}; fix-change checks {result}; e2e {spec: 3/3 | flaky | none found | skipped by 7C}; full suite vs baseline {result}. review: {N}/5. Open findings: {none | list with severity}. ({confirmed | probable}, E-G2.1)
- Render check: {pass | fail: what}. (confirmed, E-{id})
- New since triage: {thread ids marked new | none}. {A new fix is not here: it went back to the feedback sheet as item {n}.} (confirmed, E-S3.1)
- Blocked (`X-DEP`): {item, what is missing, its body file | none}. ({confirmed | probable}, E-{id})
- Defaults taken and deviations since the go-ahead: {each default, with the fact it rests on ({confirmed | probable}, E-{id})}; {each `deviation: true` line since the G1.1 answer (confirmed, E-{step}-dev-{n})} | none, by the deviation check of contract §7. (confirmed, E-{its evidence ID})
- Outward so far: {count of side_effect lines by action, or none}. (confirmed, E-S3.3-outward)
- Time: planned {min}, spent {minutes since the G1.1 answer} (contract §6, like with like). (confirmed, E-S1.2-estimate, E-{id of the budget check made for the replies sheet, contract §6})
- Tracker: this playbook drafts no ticket comment{; ticket {key} read at S0.4 | ; no tracker bound}. ({confirmed | probable}, E-{id})
- Outside the project: {producer or dependency, what is needed, its owner, its state, what the run does meanwhile | none}. ({confirmed | probable}, E-{id})
- Not done: {out-of-scope threads, each with an estimate and where it goes | nothing}. ({confirmed | probable}, E-{id})

Drafts (English, each claim worded by its status; each body is its file under `ship/`, shown here in full)
- {thread id} · {file:line} · fixed in {SHA}: {what changed, one or two sentences}. Test: {name}. Evidence: {path}. (`ship/reply-{thread id}.md`; posted only once {SHA} is on the remote)
- {thread id} · changed in {SHA}: {what changed}. (`ship/reply-{thread id}.md`)
- {thread id} · answer: {answer citing code reference, test result, acceptance item or convention}. (`ship/reply-{thread id}.md`)
- {thread id} · out of scope: {why, and the separate delivery with its estimate}. (`ship/reply-{thread id}.md`)
- {thread id} · owner question: {your decision, relayed | the question back to the reviewer}. (`ship/reply-{thread id}.md`)
- {Only when a thread has no reply call (GitHub conversation comment or review body), or on Bitbucket for the re-request} Summary comment (`ship/summary.md`): {full text; it links each thread it answers, and on Bitbucket names the reviewers to re-request}.
- {Only when a fix changes it} PR description (`ship/description-{repo key}.md`): {full new text}. Changed lines: {list}.
- {Only with item 6} Merge commit message (`ship/commit-merge-base.txt`): {full text}.

Choices (answer by number; A yes, B yes with your edits, C no)
1. {Only with new commits} Push the new commits to {head} (no amend, no force), then confirm the remote head equals {SHA}. A) B) C)
2. Post the replies as drafted, one answer per thread:
   2.* A) post every reply 2.1 to 2.{n} as drafted
   2.1 {thread id} A) B) C)
   2.2 {thread id} A) B) C)
   2.s {Only when drafted} The summary comment. A) B) C)
3. Resolve each thread once its reply is posted (threads the host cannot resolve are not listed):
   3.* A) resolve every thread 3.1 to 3.{n}
   3.1 {thread id} A) C)
4. {Only when drafted} Update the PR description to `ship/description-{repo key}.md`. A) B) C)
5. Re-request review from {reviewers by role, no names}: {GitHub: add them as reviewers, no body | Bitbucket: through the summary comment 2.s}. A) C)
6. {Only when real} Merge `origin/{pr_base}` into {head} as a merge commit with `ship/commit-merge-base.txt` (no rebase, no force), then rerun the related checks and e2e before item 1. A) B) C)

Recommended: {the line you would send}, because {one clause}.

A B answer re-renders that body, shows it in full and waits for a new A; an unseen body is never posted. A "fixed in" reply whose commit is not on the remote (push answered C, or not confirmed) goes to Next with its fix. Nothing outward runs before this answer. Approving and merging are never offered.
