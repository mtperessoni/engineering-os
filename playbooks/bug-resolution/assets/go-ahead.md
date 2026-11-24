# Go-ahead: {ticket key or slug} {one-line title}

{Hyper mode only (SKILL.md step 15), one of: "Hyper: going ahead with the recommended answers; reply to stop or change (confirmed, E-S15-hyper)" | "Hyper mode paused: {each stop that holds} (confirmed, E-S15-hyper). Waiting for your answer."}

Facts (no answer needed)
{Each {label} is "(confirmed, E-<id>)" or "(probable, E-<id>)" per contract §7, with an ID a step of this run wrote. Every line below ends with one, "none" included, and so does every answer echo or note later written under this sheet that states a fact ("approved-files.txt written"); a line whose facts rest on different records gets one label per fact.}
- Reproduction: {method}, evidence/repro/{file}, red {k}/{N} at {sha12}: expected {value}, actual {value}{; forced condition: what} ({label}, E-G1). {Static path: not run or not reproduced, G-REPRO answer B; every cause below stays probable until the regression test fails as predicted.}
- Fidelity: {per item of the intake's Items table: ID performed as quoted | ID deviates: what differs, accepted by {answer line: sheet/item, verbatim}}; judge {all performed | the lines the owner answered} ({label}, E-G1).
- Diagnosis: {root cause}, confidence {low | medium | high} ({label}, E-S13-n).
  - Refuted: {candidate ({label}, {evidence ID})}; {next candidate ({label}, {evidence ID})}.
  - Attribution: {pre-existing | introduced: {commit or change}}, {layer}, {repository} ({label}, E-S14). {When the forced input came from the ticket's own capture: "input from the ticket's capture, not an independent check", and the label is probable.}
- Ticket claims checked: {claim: holds | wrong ({label}, {evidence ID})} | none ({label}, E-S4).
- Repositories and bases: {repo: pr_base (binding | default) at {sha12}, fetched {age}} ({label}, E-S5).
- Fix map:
  | Fix | Cause it removes | Recommended option (item 2) | Edit points (path:symbol:lines, from work/diagnosis/options.md) | Regression test (promoted path) | Min | Label |
  |---|---|---|---|---|---|---|
  | F1 | {cause} | {letter} | {each place that changes, with the callers, types, tests, mocks and locale strings that change with it} | {tracked path} | {n} | ({label}, {evidence ID of the cause and of the options record}) |
- Risks and side effects: {risk (a consumer, flag, data or adjacent flow): how it is checked ({label}, {evidence ID})}; {next risk ... ({label}, {evidence ID})}.
- Safety net touched (guardrail, alarm, rollback switch, tenant configuration; R-SAFE-01): {no | yes: which, how} ({label}, {evidence ID}).
- Outside the project: {none: {why, e.g. every component on the symptom's path is in the project} | producer or dependency: what the fix needs from it, owner {team}, meanwhile {stub | handoff | wait}; state {state}} ({label}, {evidence ID}).
- Planned outward actions, decided only at the ship sheet: {push and PR per repository; ticket comment | no ticket comment: no tracker bound} ({label}, E-S3).
- Defaults taken and deviations: {binding or missing item: default, resting on {the fact: a missing binding, a 403} ({label}, {evidence ID})}; {deviation: step changed or skipped: why ({label}, {evidence ID})} | none ({label}, E-S3).
- Other findings, not in this fix: {none | finding, estimate} ({label}, {evidence ID}).

Choices (answer by number; the recommended answer is marked)
0. {Only when the ticket is done or released; shared/merged-subject.md §2} Route: A) fix again as below, citing the earlier change B) stop with the facts: the reproduction shows the defect is still on the base
1. Goal and out of scope: {goal}. Not included: {non-goals}. Route M. A) go B) go with the changes you write C) stop with the diagnosis
2. Fix option, per fix ({F1}): A) {option; files; minutes} B) {option; files; minutes} C) {only when real: a third option}. Recommended: {letter}, because {one clause}.
3. Estimate and slices for fix, review, final verification: {minutes = drivers}; {slice list}. A) go B) smaller: {what is cut} C) stop
4. Acceptance criteria, each with its proof method: AC-1 {expected behaviour} · regression N/N ({promoted path}); AC-{n} {ticket criterion} · {method}; AC-r1 {adjacent flow} · {method}. A) as listed B) with changes
5. {Only when a safety net is touched} Change {safety net} as described: A) yes B) no, fix without it C) stop with the diagnosis
6. {Only on the security route} The exploit detail stays in the run folder, out of the PR and the ticket. Who else sees it: A) nobody but you B) {the people or channel you name}
7. {Only when a candidate outside the fix's layer is open (diagnosis.md §3)} Decide {candidate} first: {the discriminating check and what it needs}. A) run it; the run returns to step 13 and reprints this sheet B) fix as below; the cause stays probable, open: {candidate}

Answer like "1A 2A 3A 4A". Item 1 C (or item 0 B) ends the run with the diagnosis report. A B answer on items 1 to 3 changes the sheet: it is printed again and waits for a new yes. Item 4 left unanswered is taken as A, and the echo says so. Any other conditional item left unanswered blocks only the steps that depend on it.

{Written under the sheet after the answer:} Answers (G2{, standing: hyper mode}): {item: answer as read}; stop_at_min {n} (elapsed {m} at the answer + 1.5 × {estimate}, rounded up); approved-files.txt written with {k} files ({label}, E-G2).
