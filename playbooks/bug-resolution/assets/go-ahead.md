# Go-ahead: {ticket key or slug} {one-line title}

Facts (no answer needed)
- Diagnosis: {root cause}, {confirmed|probable}, confidence {low|medium|high}. Refuted: {candidate (evidence ID), ...}. Attribution: {pre-existing | introduced: {commit or change}}, {confirmed|probable}, {layer}, {repository}.
- Reproduction: {steps in one line}, build {SHA}, {k}/{N}, evidence/G1.7.md. {Not reproduced or not run: why; the cause stays probable until the step-16 test fails as predicted.}
- Ticket claims checked: {claim: holds | wrong, evidence ID | none}.
- Repositories and bases: {repo: pr_base (binding | default) at {sha12}, fetched {age}}.
- Risks and side effects: {consumers, flags, data, adjacent flows; how each is checked}.
- Safety net touched (guardrail, alarm, rollback switch, tenant configuration; R-SAFE-01): {no | yes: which, how}.
- Planned outward actions, decided only at the ship sheet: {push and PR per repository; ticket comment | no ticket comment: no tracker bound}.
- Defaults taken and deviations: {binding or missing item: default; step changed or skipped: why}.
- Other findings, not in this fix: {none | finding, estimate}.

Choices (answer by number; the recommended answer is marked)
0. {Only when the ticket is done or released; routes in shared/merged-subject.md §2} Route: A) verify only: {what the base reproduction showed} B) fix again as below C) stop with the facts
1. Goal and out of scope: {goal}. Not included: {non-goals}. Route M. A) go B) go with the changes you write C) stop with the diagnosis
2. Fix option: A) {option; files; minutes; test level} B) {option; files; minutes; test level} C) {only when real: a third option}. Recommended: {letter}, because {one clause}.
3. Estimate and slices for fix, verify, review: {minutes = drivers}; {slice list}. A) go B) smaller: {what is cut} C) stop
4. Acceptance criteria, each with its proof method: AC-1 {expected behaviour} · {reproduction rerun N/N}; AC-{n} {ticket criterion} · {method}; AC-r1 {adjacent flow} · {method}. A) as listed B) with changes
5. {Only when not reproduced or not run} Reproduction: A) go on the static diagnosis B) reproduce first: {what is needed} C) draft a question to the reporter (not posted) and stop
6. {Only when a spec exists} The reproduction spec: A) stays out of the repository (copy in evidence/) B) goes to the team suite in this change
7. {Only when a safety net is touched} Change {safety net} as described: A) yes B) no, fix without it C) stop with the diagnosis
8. {Only on the security route} The exploit detail stays in the run folder, out of the PR and the ticket. Who else sees it: A) nobody but you B) {the people or channel you name}

Answer like "1A 2A 3A 4A". Item 1 C (or item 0 A or C) ends the run with the diagnosis report. A B answer on items 0 to 3 changes the sheet: it is printed again and waits for a new yes. Item 4 left unanswered is taken as A, and the echo says so. Any other conditional item left unanswered blocks only the steps that depend on it.
