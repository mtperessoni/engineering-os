# Test result: {subject} {one-line ticket title}

Run: {`<subject>/runs/ticket-tester-r<N>`}. Verdict: {FAIL | BLOCKED | PASS WITH NOTES | PASS}{ provisional until the design rows are answered}{ (partial: {phases not run})}. ({confirmed}, E-P5.22)

Written in English; the owner gets a short summary in the owner's language.

Facts (no answer needed; every line ends with its label, contract §7)
- Subject: {repo}@{SHA} {per repository}, base {SHA}{, merged: tested at the merge commit}. Re-read before this sheet: {unchanged | new commit {SHA}: rows {ids} stale | criterion changed: {which}}. ({confirmed | probable}, E-P5.21)
- Environment: {local stack | deployed {name}, read-only} serving {SHA} (equal to the subject: {yes | no}); flags {states}; identities {variable names}. ({confirmed | probable}, E-P3.16)
- Criteria: {n}/{m} confirmed, {n} probable, {n} unmet, {n} not run. Derived rows: {n}/{m} confirmed, {n} unmet, {n} not run. ({confirmed}, E-G-AC)
  - AC-{n} ({short}): {confirmed N/N | probable: {why} | unmet, F{n} | not run: {reason}}. ({confirmed | probable}, E-AC-{n})
- Checks: build {green | red}, lint {…}, typecheck {…}, suite {passed}/{total}, e2e touched area {passed}/{total}; failures: {name: introduced | pre-existing | flaky k/N}; not run: {check: reason | none}. ({confirmed}, E-G-BUILD)
- Traceability: {n} rows without a test, {n} tests contradicting a criterion{: ids}. ({confirmed | probable}, E-P1.10)
- Claims in the ticket or PR: {"claim": held | did not hold, why | none}. ({confirmed | probable}, E-{id})
- Design: {frame id, modified {date}{, after the ticket's last update}; {n} D-rows: High {n}, Medium {n}, Low {n}; parity {covered}/{total} for {screens, widths} | not run: {back-end only | no design}}. ({confirmed | probable}, E-P4.20)
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}. ({confirmed}, E-P5.22-counts)
- Specs written by this run: {n}, red at the base {n}, green at the base {n} ("present before the change"), base not run {n}; kept in work/specs/, not committed. ({confirmed}, E-{id})
- Defaults taken and deviations:
  - {each default with the fact it rests on | each deviation by its E-<step>-dev-<n> | none} ({confirmed | probable}, E-{id})
- Outside the project: {an external service served by interception, what would confirm it | none}. ({confirmed | probable}, E-{id})
- Render check: {pass | not run: no tracker bound}. ({confirmed}, E-P5.23-render)
- Tracker: {a ticket comment is drafted (item 1), rendered with the recommended 0.n answers | no tracker bound}. ({confirmed | probable}, E-S0.3)
- Nothing has left the machine. ({confirmed}, E-G-REPORT-outward)
- Not done: {the specs not committed (Next 2), FAIL findings not taken to a bug run (Next 3), rows not run with their reason | nothing}. ({confirmed | probable}, E-{id})
- Time: estimate {min}, stop at {stop_at_min}, spent {min}. ({confirmed}, E-S0.7-estimate, E-{id of this sheet's budget check})

Findings (by severity; full records in evidence/F<n>.md)
- F{n} {severity} {row}: {what fails}. Steps: {short}. Expected {…}, actual {…}. ({confirmed | probable}, F{n})

Drafted body
- Ticket comment (ship/ticket-comment.md, at most 15 lines, rendered with the recommended 0.n answers; shown again before posting when your answers change it): {full text | none: no tracker bound}

Choices
0.{n} Design row D-{n} ({screen}, {viewport}, {severity}): {frame} against {implemented}. A) accept as intended (a deviation) B) reject (a finding). Recommended: {A | B}, because {one clause}.
1. Comment on the ticket with the verdict and summary above; if your 0.n answers change it, the new body is shown first and waits for a new yes. A) yes B) yes with your edits C) no. Recommended: {A | C}, because {one clause}. | Not offered: no tracker bound.
2. Start bug-resolution for one FAIL finding: {F{n}}, with its reproduction as input; it has its own go-ahead. A) yes B) yes, for another finding you name C) no. Recommended: {A | C}, because {one clause}. | Not offered: no FAIL finding.
3. Next (not outward; the numbers of report.md Next): 1 re-test after the next commit, 2 add the run's specs to the repository as their own delivery, 3 start a bug run for another FAIL finding, 4 close. Recommended: {number}.

Answer like "0.1A 0.2B 1A 2C 3.4". Design answers are applied first and may change the verdict; a comment they change, or a B, is shown again before it is posted. Nothing is posted, transitioned, approved or committed except an item you answer A or a confirmed B.
