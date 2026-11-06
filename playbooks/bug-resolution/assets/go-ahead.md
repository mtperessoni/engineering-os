# Go-ahead: {ticket key or slug} {one-line title}

Facts (no answer needed)
- Diagnosis: {root cause}, {confirmed|probable}, confidence {low|medium|high}. Attribution: {pre-existing|introduced: {commit or change}, {confirmed|probable}}, {layer}, {repository}.
- Reproduction: {steps in one line}, build {SHA}, {k}/{N}, evidence {path}. {Not reproduced or not run: why; survivor probable until the step-16 test fails as predicted.}
- Repositories and bases: {repo: pr_base (binding | default)}.
- Risks and side effects: {consumers, flags, data, adjacent flows, how each is checked}.
- Safety net touched (guardrail, alarm, rollback switch, tenant configuration; R-SAFE-01): {no | yes: which, how}.
- Planned outward actions, decided only at the ship sheet: {push and PR per repository; ticket comment | no ticket comment: no tracker bound}.
- Defaults taken: {binding or missing item: default}.
- Other findings, not in this fix: {none | finding, estimate}.

Choices (answer by number)
1. Goal and out of scope: {goal}. Not included: {non-goals}. Route M. A) go B) go with changes C) stop with the diagnosis
2. Fix option: A) {option, files, minutes, test level} B) {option, files, minutes, test level} C) stop with the diagnosis. Recommended: {A|B}, because {one clause}.
3. Estimate and slices for fix, verify, review: {minutes}; {slice list}. A) go B) smaller C) stop
4. Acceptance criteria to prove: AC-1 {expected behaviour}; {ticket ACs}; AC-r {adjacent flows}. A) as listed B) with changes
5. {Only when not reproduced or not run} Reproduction: A) go on the static diagnosis B) reproduce first: {what is needed} C) draft a question to the reporter (not posted) and stop
6. {Only when real} The reproduction spec: A) stays out of the repository (copy in evidence/) B) goes to the team suite in this change
7. {Only when a safety net is touched} Change {safety net} as described: A) yes B) no, fix without it C) stop with the diagnosis
8. {Only on the security route} The exploit detail stays in the run folder, out of the PR and the ticket. Who else sees it: A) nobody but you B) {the people or channel you name}

Answer like "1A 2A 3A 4A". Items 1, 2 and 3 must be A or B to proceed; every conditional item shown must be answered.
