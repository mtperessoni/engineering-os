# Review: {PR id} {one-line title}

Run: {the run folder}. review: {N}. Route: {first | follow-up | post-merge}. Several PRs in one message: every item below carries its PR prefix, like "412/2A". Each fact line ends with `(confirmed)` or `(probable)`.

Facts (no answer needed)
- PR: {repository key}, {source} into {destination}, state {open | merged as {SHA} on {date} | declined | superseded by {PR}}, merge base {SHA}, head {SHA}; head moved since the previous round: {first round | no | yes, from {SHA}}; range reviewed: {merge base...head | delta from {earlier head} | from dependency head {SHA}, stacked on {PR} | own commits only, carried in: {PR (state)}}. ({confirmed | probable})
- Base: {up to date with {pr_base} | {n} commits behind; host merge state {state | not read}; merge-tree {clean | {n} conflicts in {paths}}{, F{n} because a branch-side resolution would revert base work}}. ({confirmed | probable})
- Ticket: {key}, one sub-line per criterion `AC-n ({short}): {met at `{path:line}` | covered by sibling PR {n} at `{path:line}` | delivered by dependency PR {n} at `{path:line}` | held by declared stub: {the stub, the outside dependency} | unmet, F{n} | unclear: {what is missing}}` | no ticket: acceptance criteria not verified ({reason}); judged against {the description | the commit messages}. ({confirmed | probable})
- Diff: {files, +/- lines, counted from the numstat file}. Round result: {ok | round stop: {reason}}. (confirmed)
- Existing review state: open threads {n}, cited, not redrafted: {thread id: {fixed at head | still open}{; stated cause wrong: {the corrected cause}}, ...}; Critical or High raised in an open thread and counted for the verdict: {F id (thread id) | none}; approvals {count by role}; your state: {none | approved | changes requested | unknown}; build: {status | not read: {reason}}. ({confirmed | probable})
- Depends on: {PR, and which merges first because {one clause} | none}. Boundary: {producer and consumer match | the mismatch, as a finding | not paired}. {Only with an item} Outside the project: {producer or dependency, its owner, what the review does meanwhile}. ({confirmed | probable})
- Safety nets touched: {none | which, and whether weakened}. Lenses: {core passes | the project's lenses applied}. ({confirmed | probable})
- Run versus read: run {each check at the head with its result | nothing ran, because no candidate depends on runtime and a passing build was read}; only read {what was only read}; not reviewed {parts, with a reason | nothing}. ({confirmed | probable})
- Defaults taken and deviations: {the default, the fact it rests on, what it lowers | the step skipped or changed, and why | none}. ({confirmed | probable})
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}; adjacent {n} (security {n}); dropped after refutation {n} (by the fresh refuter {n}). (confirmed)
- Earlier findings (follow-up): fixed {n}, open {n} (not reposted: {comment ids}), outdated {n}. ({confirmed | probable})
- Verdict proposal: {approve | approve with comments | request changes | comment only | your choice between comment with the blocking question and request changes (an undelivered criterion is held by a declared stub) | already {approved | changes requested}, no change | none: post-merge}, because {one clause naming the findings}. It is advice and posts nothing. ({confirmed | probable})
- Stated condition: {the owner's words verbatim, and whether it holds, because {the findings} | none in the request}. It pre-fills the choices below; it does not answer them. ({confirmed | probable})
- Not done: {what this review leaves and where each goes | nothing}. ({confirmed | probable})

Findings (ranked)
- F{n} {severity} by {self | fresh} `{path}:{line}`{, introduced by {carried PR}}{, raised in open thread {id}: cited, not drafted}: {problem}. Failure path: {input -> wrong outcome}. Suggest: {change}. fp: {fingerprint}. ({confirmed | probable})

Adjacent observations (unchanged lines or earlier heads, never blocking; at most 3 besides a secret)
- A{n} {severity} `{path}:{line}`{ at {SHA}}{; also in the base}: {problem}. Suggest: {follow-up}{; a secret: rotation is your call, the value is not quoted}. ({confirmed | probable}) | none

Dropped after refutation
- F{n}: {claim}, refuted by {self | fresh}: `{path}:{line}` {the line that decided it}. (confirmed) | none

Questions (at most 3)
- Q{n}: {question}; the answer would {what it changes}. | none

Drafted bodies (English; each rendered to ship/ and passed the render check)
- C{n} inline `{path}:{line}` (ship/C{n}.md): {full text} | none: no inline comments ({why})
- Summary (ship/summary.md): {full text, with findings outside the diff and the questions; it cites, never repeats, a point an open thread holds, and gives the corrected cause when the thread's is wrong; with base drift, the update request as its own line}
- Verdict body (ship/verdict.md): {full text; for request changes | none}
- {Only with item 3a} Dismissal message (ship/withdraw.md): {full text}
- {Only when the project's conventions say the team comments} Ticket comment (ship/ticket-comment.md): {at most 10 lines}

Choices (A yes, B yes with your edits, C no; recommended answer marked with one line of why)
1.{n} Post inline comment C{n} as drafted. Recommended: {A | C}, because {one clause}.
1.* Group line: 1.1 to 1.{n} A as drafted.
2. Post the summary comment as drafted. Recommended: {A | C}, because {one clause}.
3. Submit the verdict: {approve | request changes, with ship/verdict.md}. | {Your earlier review differs} 3a Withdraw your earlier {approval | request}{, with ship/withdraw.md}. 3b Submit the verdict; runs only after 3a ran and its read-back matched. | {Held by a declared stub} 3.1 Comment only: the summary asks the blocking question about {the outside dependency}. Recommended: A. 3.2 Request changes. Recommended: C. | Not offered: {post-merge | comment only | you are the author | already {state}}.
4. {Only with a tracker bound and something the ticket needs} Comment on the ticket: {what it would say, in one line}. An A shows you the full body before it posts.
5. {Only with base drift} Ask the author to update the branch from {pr_base} before merge: A keep the update line in the summary, C drop it.
6. Next (not outward): {post-merge: 1 open a follow-up for {id}, 2 nothing more | follow-up: 1 review again when the author pushes | close the run without posting}. Recommended: {number}.

Answer like "1.* A 2A 3C 6.1" (with 3a and 3b, answer each: "3a A 3b A"), with these item numbers; the summary to the owner keeps them. A B re-renders that body, shows it again and waits for a new yes. A C is not posted and goes to Next. An unanswered item blocks only itself. Nothing outward runs before your answer to each item; a stated condition only pre-fills it.
