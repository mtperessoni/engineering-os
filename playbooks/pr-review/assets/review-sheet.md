# Review: {PR id} {one-line title}

Facts (no answer needed)
- PR: {repository}, {source} into {destination}, author {name or handle}, merge base {SHA}, head {SHA}. Head moved since last look: {no|yes, from SHA}.
- Ticket: {key and acceptance criteria met/unmet/unclear, or "no ticket"}.
- Diff: {files, +/- lines}. review: {N}/5. Lenses applied: {list}.
- Run versus read: {commands and tests run with results} / {what was only read}. Not reviewed: {parts, with a reason}.
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}; refuted and dropped {n}.
- Verdict proposal: {approve|approve with comments|request changes|comment only}, because {one clause}. It is advice and posts nothing.

Findings (ranked; full records in the findings file)
- {id} {severity} {status} `{path}:{line}` {problem}. Suggest: {change}.

Drafted comments (English, rendered and checked: no placeholder, no literal newline, no "undefined")
- C1 inline `{path}:{line}`: {text}
- C2 inline `{path}:{line}`: {text}
- S summary: {text, with findings outside the diff and the questions}

Choices (answer by number; A yes, B yes with your edits, C no)
1. Post the inline comments C1..Cn as drafted.
2. Post the summary comment S as drafted.
3. Submit the verdict: {approve|request changes}. Not offered when the verdict is comment only or the reviewer is the author.
4. {Only when real} Comment on the ticket: {text, at most 10 lines}.

Answer like "1A 2A 3C". Nothing outward runs before this answer.
