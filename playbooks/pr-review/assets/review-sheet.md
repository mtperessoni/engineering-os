# Review: {PR id} {one-line title}

Run: {run folder name}. review: {N}/5. Route: {first | follow-up | post-merge}. Written in English; the owner gets a short summary in the owner's language. {Several PRs in one message: every item below carries its PR prefix, like "412/2A".}

Facts (no answer needed)
- PR: {repository key}, {source} into {destination}, state {open | merged as {SHA} on {date} | declined | superseded by {PR}}, merge base {SHA}, head {SHA}. Head moved since the previous round: {first round | no | yes, from {SHA}}.
- Range reviewed: {merge base...head | delta from {earlier head} | full range, history rewritten | from dependency head {SHA}, stacked on {PR} | own commits only, carried in: {PR (state, reviewed in its own PR)} | full range as asked, carried in: {PRs}, each finding names its PR}.
- Ticket: {key}: {AC-n {met | unmet | unclear | covered by sibling PR {n}}, one per criterion | no ticket | acceptance criteria not verified: {reason}}.
- Diff: {files, +/- lines, counted from evidence/numstat}; integrity check {pass ({n} headers, {n} numstat lines)}. Lenses applied: {core passes and project lens names}. Round result: {ok | round stop: worse than round {N-1} ({x} vs {y} Critical+High) | round stop: 5/5 with {n} standing}.
- Existing review state: open threads {n}, cited, not redrafted: {thread id: {fixed at head | still open}, ...}; approvals {count by role}; your state: {none | approved | changes requested | unknown, default "none" (probable)}; build: {status | not read: {reason}} | not read (X-DEP: {reason}).
- Depends on: {PR, and which merges first because {one clause} | none}. Boundary: {producer and consumer match | the mismatch, as a finding | not paired}.
- Safety nets touched: {none | which, and whether weakened}.
- Run versus read: {checks run at the head with results, and at the merge base only for what failed} / {what was only read}. Check warnings: {a skipped rule, a missing cache | none}. Not reviewed: {parts, with a reason | nothing}.
- Bindings: {name: value or "default"} for pr_host, pr_base, tracker, review, test_cmd.
- Defaults taken and deviations: {each default and what it lowers; each step skipped, reordered or changed, and why | none}.
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}; adjacent {n}; dropped after refutation {n} (by the fresh refuter {n}).
- Earlier findings (follow-up): fixed {n}, open {n} (not reposted: {comment ids}), outdated {n}.
- Verdict proposal: {approve | approve with comments | request changes | comment only | already {approved | changes requested}, no change | none: post-merge}, because {one clause}. It is advice and posts nothing.
- Stated condition: {the owner's words verbatim, and whether it holds | none}. It pre-fills the choices below; it does not answer them.
- Render check: {pass | fail: {line}}, {evidence ID}.

Findings (ranked; full records are the ledger's evidence lines)
- {id} {severity} {confirmed | probable} by {self | fresh} `{path}:{line}`{, introduced by {carried PR}}: {problem}. Failure path: {input -> wrong outcome}. Suggest: {change}.

Adjacent observations (unchanged lines, at most 3, never blocking)
- {A id} {severity} {probable} `{path}:{line}`: {problem}. Suggest: {follow-up}. | none

Dropped after refutation
- {id}: {claim}, refuted by {self | fresh}: `{path}:{line}` {the line that decided it}. | none

Questions (at most 3)
- {Q id}: {question}; the answer would {what it changes}. | none

Drafted bodies (English; each rendered to ship/ and passed the render check)
- C{n} inline `{path}:{line}` (ship/C{n}.md): {full text}
- Summary (ship/summary.md): {full text, with findings outside the diff and the questions; post-merge: says so, and lists the follow-ups}
- Verdict body (ship/verdict.md): {full text; for request changes or a dismissal | none: {approve without a note | not offered}}
- Ticket comment (ship/ticket-comment.md): {at most 10 lines | none: {no tracker bound | nothing the ticket needs}}

Choices (A yes, B yes with your edits, C no; recommended answer marked, with one line of why; a pre-filled item shows "A (condition)")
1.{n} Post inline comment C{n} as drafted. Recommended: {A | C}, because {one clause}.
1.* Group line: 1.1 to 1.{n} A as drafted.
2. Post the summary comment as drafted. Recommended: {A | C}, because {one clause}.
3. Submit the verdict: {approve | request changes, with ship/verdict.md}{, withdrawing your earlier {approval | request} first}. | Not offered: {post-merge | comment only | you are the author | already {state}}.
4. {Only with a tracker bound and something the ticket needs} Comment on the ticket as drafted.
5. Next (not outward): {post-merge: 1 open a follow-up ticket or delivery for {A id or F id}, 2 nothing more | follow-up: review again when the author pushes | close the run without posting}. Recommended: {number}.

Answer like "1.* A 2A 3C 5.1". A B re-renders that body, shows it again and waits for a new yes; a C is not posted and goes to the report's Not done; an unanswered item blocks only itself. Nothing outward runs before your answer to each item; a stated condition only pre-fills it.
