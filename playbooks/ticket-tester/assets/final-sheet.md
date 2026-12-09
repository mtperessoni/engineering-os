# Test result: {subject} {one-line ticket title}

Can the ticket move on: {yes | no, because {the unmet criterion, F{n} or the blocker} | not yet: {what is open}}{; {n} probable rows, {n} assumed readings, {n} states not covered, whenever any}. Verdict (`checks.mjs verdict`): {FAIL | BLOCKED | PASS WITH NOTES | PASS}{ provisional until the design rows are answered}{ (partial: {phases not run})}. Run: {`<subject>/runs/ticket-tester-r<N>`}. ({confirmed}, E-P5.22)

Written in English; the owner gets a short summary in the owner's language.

Facts (no answer needed; every line ends with its label, contract §7)
- Subject: {repo}@{SHA} {per repository}, base {SHA}{, merged: tested at the merge commit}. Re-read before this sheet: {unchanged | new commit {SHA}: rows {ids} stale | criterion changed: {which}}; the base branch {has not moved | moved {n} commits} since the anchor. Independent review of the subject: {a pr-review run | a host approval | none found}. ({confirmed | probable}, E-P5.21)
- Environment: {local stack | deployed {name}, read-only} serving {SHA} (equal to the subject: {yes | no}); flags {states}; identities {variable names}. ({confirmed | probable}, E-P3.16)
- Criteria: {n}/{m} confirmed, {n} probable, {n} unmet, {n} not run. QA hunt: {verdict line}; {n} findings, {n} caused by the change; not tested: {areas | none}. ({confirmed}, E-G-AC; after a fix, E-G-GREEN)
  - AC-{n} ({short}): {confirmed N/N | probable: {why} | unmet, F{n} | not run: {reason}}. ({confirmed | probable}, E-AC-{n})
- Checks: build {green | red}, lint {…}, typecheck {…}, suite {passed}/{total}, e2e touched area {passed}/{total}; failures: {name: introduced | pre-existing | flaky k/N}; not run: {check: reason | none}. ({confirmed}, E-G-BUILD; after a fix, E-G-GREEN)
- Traceability: {n} coverage gaps ({A: specs written | B: on their support, `probable`}{: ids}), {n} tests contradicting a criterion{: ids}. ({confirmed | probable}, E-P1.10)
- Claims in the ticket or PR: {"claim": held | did not hold, why | none}. ({confirmed | probable}, E-{id})
- Design: {source by role, version{, after the ticket's last update}; {n} D-rows: High {n}, Medium {n}; parity {covered}/{total} for {screens, states, breakpoints}; not covered: {state: reason | none} | no user-facing UI | no design source (the owner's answer at the plan): at most PASS WITH NOTES}. ({confirmed | probable}, E-P4.20)
- Findings: Critical {n}, High {n}, Medium {n}, Low {n}. ({confirmed}, E-P5.22-counts)
- Specs written by this run: {n}, red at the base {n}, green at the base {n} ("present before the change"), base not run {n}; kept in work/specs/, not committed{, except {n} promoted as regression tests by the fix}. ({confirmed}, E-{id})
- Defaults taken and deviations:
  - {each default with the fact it rests on | each deviation by its E-<step>-dev-<n> | none} ({confirmed | probable}, E-{id})
- {Only with an item} Outside the project: {an external service served by interception, what would confirm it}. ({confirmed | probable}, E-{id})
- Tracker: {a ticket comment is drafted (item 1), rendered with the recommended 0.n answers | no tracker bound}. ({confirmed | probable}, E-S0.3)
- {After a fix only} Fix: round {n} of at most 2, {n} commits on {fix branch} from {anchor SHA} to {fix HEAD SHA}; each finding {F{n}: fixed, regression test {path} red at the anchor, green N/N at the fix HEAD | still failing, why}; full suite at the fix HEAD {passed}/{total}, failures outside the baseline {none | ids}; verdict before the fix {verdict}. ({confirmed}, E-G-GREEN)
- Left the machine: {nothing | each item already answered A: what, where, its side_effect line}. ({confirmed}, E-G-REPORT-snap)
- Not done: {the specs not committed (Next 2), FAIL findings neither fixed nor taken to a bug run (Next 3), fix commits not pushed (item 4), rows not run with their reason | nothing}. ({confirmed | probable}, E-{id})
- Time: estimate {min}, stop at {stop_at_min}, spent {min}. ({confirmed}, E-S0.7-estimate, E-G-REPORT-snap)

Findings (by severity; full records in evidence/F<n>.md)
- F{n} {severity} {row}: {what fails}. A defect: {real | not shown}; the change causes it: {caused | already there}; fix recommended: {what, or none}. Steps: {short}. Expected {…}, actual {…}. ({confirmed | probable}, F{n})

Drafted body
- Ticket comment (ship/ticket-comment.md, at most 15 lines, rendered with the recommended 0.n answers; shown again before posting when your answers change it): {full text | none: no tracker bound}

Choices
0.{n} Design row D-{n} ({screen}, {viewport}, {severity}): {frame} against {implemented}. A) accept as intended (a deviation) B) reject (a finding). Recommended: {A | B}, because {one clause}. | A criterion-against-design row carries no Recommended (`shared/design-parity.md` §1): it shows both sides in the form of `references/layout.md` §2 and ends "(owner decides)".
1. Comment on the ticket with the verdict and summary above; if your 0.n answers change it, the new body is shown first and waits for a new yes. A) yes B) yes with your edits C) no. Recommended: {A | C}, because {one clause}. | Not offered: no tracker bound.
2. Fix to green: {F{n}, … and the introduced failures}, through a fix sheet you answer before anything changes; each fix gets its regression test, then the whole ticket is re-tested at the fix HEAD against the baseline (`references/fix-to-green.md`). A) yes, those B) yes, these instead or as well: {ids you name, Medium, Low or pre-existing included} C) no. Recommended: {A | C}, because {one clause}. | Not offered: {no finding to fix | merged subject or no PR branch: Next 3}.
3. Next (not outward; the numbers of report.md Next): 1 re-test after the next commit, 2 add the run's specs to the repository as their own delivery, 3 start a bug run for a finding P6 did not take, 4 close. Recommended: {number}.
4. {After a fix only} Push {n} fix commits to {branch} as a fast-forward from {anchor SHA} to {fix HEAD SHA}; the remote branch is {still at the anchor | moved to {SHA}: not offered, Next 1}. A) yes B) no: they stay on {fix branch} in {tree path}. Recommended: {A, because G-GREEN passed | B, because {what is open}}. | Not offered: no fix.

Answer like "0.1A 0.2B 1A 2C 3.4", after a fix "1A 4A". Design answers are applied first and may change the verdict; a comment they change, or a B, is shown again before it is posted. Nothing is posted, pushed, transitioned or approved except an item you answer A or a confirmed B; nothing is committed except the fixes of a fix sheet you answered.
