# Review: {PR id} {one-line title}

Facts (no answer needed)
- PR: {repository}, {source} into {destination}, author {name or handle}, merge base {SHA}, head {SHA}. Head moved since last look: {no|yes, from SHA}.
- Ticket: {key and acceptance criteria met/unmet/unclear, or "no ticket"}.
- Diff: {files, +/- lines; follow-up: delta from {earlier head} or "full range, history rewritten"}. review: {N}/5. Round result: {ok | round stop: worse than round {N-1} ({x} vs {y} Critical+High) | round stop: 5/5 with {n} standing}. Lenses applied: {list}.
- Existing review state: open threads {n} (cited, not redrafted: {thread ids}); approvals {who approved or requested changes, by role}; your state: {none|approved|changes requested}; build: {status | not read, reason}.
- Depends on: {PR in another repository and which merges first, because {one clause} | none}.
- Run versus read: {commands and tests run with results} / {what was only read}. Not reviewed: {parts, with a reason}.
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}; refuted and dropped {n} (by fresh refuter {n}).
- Earlier findings (follow-up): fixed {n}, open {n} (not reposted: {comment ids}), outdated {n}.
- Verdict proposal: {approve|approve with comments|request changes|comment only | already {approved|changes requested}, no change}, because {one clause}. It is advice and posts nothing.
- Stated condition: {the owner's words verbatim, and whether it holds | none}.

Findings (ranked; full records in the findings file)
- {id} {severity} {status} {by} `{path}:{line}` {problem}. Suggest: {change}.

Drafted comments (English, rendered and checked: no placeholder, no literal newline, no "undefined"; each shown in full from its file under ship/)
- C1 inline `{path}:{line}`: {text}
- C2 inline `{path}:{line}`: {text}
- S summary: {text, with findings outside the diff and the questions}

Choices (answer by number; A yes, B yes with your edits, C no; an item a stated condition pre-fills shows "A (condition)")
1.1 Post inline comment C1 as drafted.
1.2 Post inline comment C2 as drafted.
1.* Group line: 1.1 to 1.n A as drafted.
2. Post the summary comment S as drafted.
3. Submit the verdict: {approve|request changes}{, withdrawing your earlier {approval|request} first}. Not offered when the verdict is comment only, the reviewer is the author, or your state already equals it.
4. {Only when real} Comment on the ticket: {text, at most 10 lines}.

Answer like "1.* A 2A 3C". Nothing outward runs before this answer or a stated condition that holds.
