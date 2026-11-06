# Review: {PR id} {one-line title}

Run: {run folder name}. review: {N}/5. Written in English; the owner gets a short summary in the owner's language.

Facts (no answer needed)
- PR: {repository key}, {source} into {destination}, merge base {SHA}, head {SHA}. Head moved since the previous round: {first round | no | yes, from SHA}. Range reviewed: {merge base...head | delta from {earlier head} | full range, history rewritten | from dependency head {SHA}, stacked on {PR}}.
- Ticket: {key, and each acceptance criterion met / unmet / unclear | no ticket | acceptance criteria not verified: {reason}}.
- Diff: {files, +/- lines, integrity check pass}. Lenses applied: {core passes and project lens names}. Round result: {ok | round stop: worse than round {N-1} ({x} vs {y} Critical+High) | round stop: 5/5 with {n} standing}.
- Existing review state: open threads {n} (cited, not redrafted: {thread ids}); approvals {by role}; your state: {none | approved | changes requested}; build: {status | not read, reason} | not read (X-DEP: {reason}).
- Depends on: {PR, and which merges first because {one clause} | none}. Boundary: {producer and consumer match | the mismatch, as a finding | not paired}.
- Safety nets touched: {none | which, and whether weakened}.
- Run versus read: {commands and tests run, with results} / {what was only read}. Not reviewed: {parts, with a reason | nothing}.
- Bindings: {name: value or "default"} for pr_host, pr_base, tracker, review, test_cmd. Defaults taken: {each default and what it lowers | none}.
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}; dropped after refutation {n} (by the fresh refuter {n}).
- Earlier findings (follow-up): fixed {n}, open {n} (not reposted: {comment ids}), outdated {n}.
- Verdict proposal: {approve | approve with comments | request changes | comment only | already {approved | changes requested}, no change}, because {one clause}. It is advice and posts nothing.
- Stated condition: {the owner's words verbatim, and whether it holds | none}. It pre-fills the choices below; it does not answer them.

Findings (ranked; full records are the ledger's evidence lines)
- {id} {severity} {confirmed | probable} by {self | fresh} `{path}:{line}`: {problem}. Failure path: {input -> wrong outcome}. Suggest: {change}.

Questions (at most 3)
- {Q id}: {question}; the answer would {what it changes}.

Drafted comments (English; each rendered to ship/ and checked: no placeholder, no literal \n, no "undefined", no secret)
- C1 inline `{path}:{line}` (ship/C1.md): {full text}
- S summary (ship/S.md): {full text, with findings outside the diff and the questions}

Choices (answer by number: A yes, B yes with your edits, C no; an item a stated condition pre-fills shows "A (condition)")
1.1 Post inline comment C1 as drafted.
1.* Group line: 1.1 to 1.{n} A as drafted.
2. Post the summary comment S as drafted.
3. Submit the verdict: {approve | request changes}{, withdrawing your earlier {approval | request} first}. Not offered when the verdict is comment only, you are the author, or your state already equals it.
4. {Only when real} Comment on the ticket: {text, at most 10 lines}.

Answer like "1.* A 2A 3C". Nothing outward runs before your answer to each item; a stated condition only pre-fills it.
