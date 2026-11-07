# Review: {PR id} {one-line title}

Run: {the run folder as `<subject>/runs/<playbook>-r<N>` (§4), or the folder the evaluation request named}. review: {N}/5. Route: {first | follow-up | post-merge}. ({confirmed | probable}, E-P1.7)

Written in English; the owner gets a short summary in the owner's language. {Several PRs in one message: every item below carries its PR prefix, like "412/2A".}

Facts (no answer needed; every line ends with its label, contract §7)
- PR: {repository key}, {source} into {destination}, state {open | merged as {SHA} on {date} | declined | superseded by {PR}}, merge base {SHA}, head {SHA}. Head moved since the previous round: {first round | no | yes, from {SHA}}. Head compared with the newest existing review: {no earlier review | unchanged | moved from {SHA}}. ({confirmed | probable}, E-{id})
- Range reviewed: {merge base...head | delta from {earlier head} | full range, history rewritten | from dependency head {SHA}, stacked on {PR} | own commits only, carried in: {PR (state, reviewed in its own PR)} | full range as asked, carried in: {PRs}, each finding names its PR}. ({confirmed | probable}, E-{id})
- Base: {up to date with {pr_base} | {n} commits behind {pr_base} ({SHA}); host merge state {state | not read}; merge-tree {clean | {n} conflicts in {paths}}{, F{n} because a branch-side resolution would revert base work}}. ({confirmed | probable}, E-{id})
- Ticket: {key}, one sub-line per criterion (a group shares a line only when its reference proves each criterion of it) | no ticket: acceptance criteria not verified ({reason}); judged against {the description | the commit messages} | acceptance criteria not verified: {reason}. ({confirmed | probable}, E-{id})
  - AC-n ({the criterion, short}): {met at `{path:line}` | covered by sibling PR {n} at `{path:line}` of its head | delivered by dependency PR {n} at `{path:line}` of its head {SHA} | held by declared stub: {the stub at `{path:line}`, the outside dependency it stands for} | unmet, F{n} | unclear: {what is missing}}. ({confirmed | probable}, {E-id or F-id})
- Diff: {files, +/- lines, counted from evidence/numstat}; integrity check {pass ({n} headers, {n} numstat lines)}. Lenses applied: {core passes and project lens names}. Round result: {ok | round stop: worse than round {N-1} ({x} vs {y} Critical+High) | round stop: 5/5 with {n} standing}. (confirmed, E-{id})
- Existing review state: open threads {n}, cited, not redrafted: {thread id: {fixed at head | still open}{; stated cause wrong: {the corrected cause}}, ...}; Critical or High raised in an open thread and counted for the verdict: {F id (thread id) | none}; resolved by deletion (root deleted, replies kept, not replied to): {thread id: {fixed at head | still open}, ... | none}; approvals {count by role}; your state: {none | approved | changes requested | unknown, default "none"}; build: {status | not read: {reason}} | not read (X-DEP: {reason}). ({confirmed | probable}, E-{id})
- Depends on: {PR, and which merges first because {one clause} | none}. Boundary: {producer and consumer match | the mismatch, as a finding | not paired}. ({confirmed | probable}, E-{id})
- Outside the project: {producer or dependency, what the review needs from it, its owner, its state, what the review does meanwhile | none}. ({confirmed | probable}, E-{id})
- Safety nets touched: {none | which, and whether weakened}. ({confirmed | probable}, E-{id})
- Run versus read (each sub-line ends with its label):
  - Run: {each check at the head with its result, and at the merge base only for what failed | nothing ran, because {no candidate depends on runtime and a passing build was read}}. ({confirmed | probable}, E-{id})
  - Only read: {what was only read}. (probable, E-{id})
  - Check warnings: {a skipped rule, a missing cache | none}. Not reviewed: {parts, with a reason | nothing}. ({confirmed | probable}, E-{id})
- Bindings: {name: value or "default"} for pr_host, pr_base, tracker, review, test_cmd. (confirmed, E-S0.3)
- Defaults taken and deviations (one sub-line each; the label is for the fact the default or deviation rests on):
  - {the default taken, the fact it rests on, and what it lowers | the step skipped, reordered or changed, and why | none}. ({confirmed | probable}, E-{id})
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}; adjacent {n} (security {n}); dropped after refutation {n} (by the fresh refuter {n}). (confirmed, E-P3.18-counts)
- Earlier findings (follow-up): fixed {n}, open {n} (not reposted: {comment ids}), outdated {n}. ({confirmed | probable}, E-{id})
- Verdict proposal: {approve | approve with comments | request changes | comment only | your choice between comment with the blocking question and request changes, because an undelivered criterion is held by a declared stub | already {approved | changes requested}, no change | none: post-merge}, because {one clause naming the findings it rests on}. It is advice and posts nothing. ({confirmed | probable}, E-P3.18-counts)
- Stated condition: {the owner's words verbatim, and whether it holds, because {the findings it rests on} | none in the request}. It pre-fills the choices below; it does not answer them. ({confirmed | probable}, E-{id})
- Render check: {pass | fail: {line}}. (confirmed, E-{id})
- Tracker: {a ticket comment is drafted (item 4) | no tracker bound | nothing the ticket needs}. ({confirmed | probable}, E-{id})
- Time: estimate {min}, stop at {stop_at_min}, spent {min} at this sheet. (confirmed, E-S0.6-estimate, E-{id of this sheet's budget check, contract §6})
- Not done: {what this review leaves (parts not reviewed, items not offered) and where each goes | nothing}. ({confirmed | probable}, E-{id})

Findings (ranked; full records are the ledger's evidence lines)
- {id} {severity} by {self | fresh} `{path}:{line}`{, introduced by {carried PR}}{, raised in open thread {id}: cited, not drafted{; the thread's stated cause is wrong: {the corrected cause}, said in the summary}}: {problem}. Failure path: {input -> wrong outcome}. Suggest: {change}. ({confirmed | probable}, {F id})

Adjacent observations (unchanged lines or earlier heads, never blocking; at most 3, plus every security observation)
- {A id} {severity} `{path}:{line}`{ at {SHA}}{; also in the base at `{path}:{line}` of {pr_base}}: {problem}. Suggest: {follow-up}{; a secret: rotation is your call, the value is not quoted}. ({confirmed | probable}, {A id}) | none

Dropped after refutation
- {id}: {claim}, refuted by {self | fresh}: `{path}:{line}` {the line that decided it}. (confirmed, E-{id}) | none

Questions (at most 3)
- {Q id}: {question}; the answer would {what it changes}. | none

Drafted bodies (English; each rendered to ship/ and passed the render check)
- C{n} inline `{path}:{line}` (ship/C{n}.md): {full text} | none: no inline comments ({why: every finding is outside the diff or cited from its thread})
- Summary (ship/summary.md): {full text, with findings outside the diff and the questions; it cites, never repeats, a point an open thread holds, and gives the corrected cause when the thread's is wrong; with base drift, the update request as its own line; post-merge: says so, and lists the follow-ups}
- Verdict body (ship/verdict.md): {full text; for request changes | none: {approve without a note | not offered}}
- {Only with item 3a on GitHub} Dismissal message (ship/withdraw.md): {full text}
- Ticket comment (ship/ticket-comment.md): {at most 10 lines | none: {no tracker bound | nothing the ticket needs}}

Choices (A yes, B yes with your edits, C no; recommended answer marked, with one line of why; a pre-filled item shows "A (condition)")
1.{n} Post inline comment C{n} as drafted. Recommended: {A | C}, because {one clause}.
1.* Group line: 1.1 to 1.{n} A as drafted.
{No inline comment drafted: one line instead} 1. Not offered: no inline comments ({why}).
2. Post the summary comment as drafted. Recommended: {A | C}, because {one clause}.
3. Submit the verdict: {approve | request changes, with ship/verdict.md}. | {Your earlier review differs, two items} 3a Withdraw your earlier {approval | request}{, with ship/withdraw.md}. Recommended: {A | C}, because {one clause}. 3b Submit the verdict: {approve | request changes, with ship/verdict.md}; runs only after 3a ran and its read-back matched. Recommended: {A | C}, because {one clause}. | {Held by a declared stub, two sub-items, answer one A and the other C} 3.1 Comment only: the summary asks the blocking question about {the outside dependency}. Recommended: A, because the author declared the stub. 3.2 Request changes, with ship/verdict.md. Recommended: C, because the stub is not the author's defect. | Not offered: {post-merge | comment only | you are the author | already {state}}.
4. {Only with a tracker bound and something the ticket needs} Comment on the ticket as drafted.
5. {Only with base drift} Ask the author to update the branch from {pr_base} before merge: A keep the update line in the summary, C drop it. Recommended: {A | C}, because {one clause}.
6. Next (not outward): {post-merge: 1 open a follow-up ticket or delivery for {A id or F id}, 2 nothing more | follow-up: 1 review again when the author pushes | 1 review again after the author updates the branch | close the run without posting}. Recommended: {number}.

Answer like "1.* A 2A 3C 6.1" (with 3a and 3b, answer each: "3a A 3b A"), with these item numbers; the summary to the owner keeps them. A B re-renders that body, shows it again and waits for a new yes. A C is not posted and goes to the report's Not done. An unanswered item blocks only itself. Nothing outward runs before your answer to each item; a stated condition only pre-fills it.
