# Go-ahead: {ticket key} {one-line title}

Facts (no answer needed)
- Diagnosis: {root cause}, {confirmed|probable}, confidence {low|medium|high}. Attribution: {pre-existing|introduced}, {layer}, {repository}.
- Reproduction: {steps in one line}, build {SHA}, {k}/{N}, evidence {path}.
- Repositories and bases: {repo: base}.
- Risks and side effects: {consumers, flags, data, adjacent flows, how each is checked}.
- Planned outward actions, decided only at the ship sheet: push, PR per repository, ticket comment.
- Defaults taken for missing information: {item: default}.

Choices (answer by number)
1. Goal and out of scope: {goal}. Not included: {non-goals}. Route {M|L}. A) go B) go with changes C) stop with the diagnosis
2. Fix option: A) {option, files, minutes, test level} B) {option, files, minutes, test level} C) stop with the diagnosis. Recommended: {A|B}, because {one clause}.
3. Estimate and slices for fix, verify, review: {minutes}; {slice list}. A) go B) smaller C) stop
4. Acceptance criteria to prove: AC-1 {expected behaviour}; {ticket ACs}; AC-r {adjacent flows}. A) as listed B) with changes
5. {Only when real} The reproduction spec: A) stays in the personal repro folder B) goes to the team suite in this change

Answer like "1A 2A 3A 4A". Items 1, 2 and 3 must be A or B to proceed.
