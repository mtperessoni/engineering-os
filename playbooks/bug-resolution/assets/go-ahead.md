# Go-ahead: {ticket key or slug} {one-line title}

{Hyper mode only (`references/go-ahead-to-finish.md` §1), one of: "Hyper: going ahead with the recommended answers; reply to stop or change (confirmed, E-G2)" | "Hyper mode paused: {each stop that holds} (confirmed, E-G2). Waiting for your answer."}

Facts (no answer needed)
{Labels: `shared/sheets.md`, Labels. The IDs: `references/evidence-ids.md`. The fidelity of each ticket item, the repositories and bases, and the planned outward actions are the run's record (`assets/closing.md`, Go-ahead record), not lines here.}
- Reproduction: {method}, evidence/repro/{file}, red {k}/{N} at {sha12}: expected {value}, actual {value}{; forced condition: what} ({label}, E-G1). {Static path: not run or not reproduced, G-REPRO answer B; every cause below stays probable until the regression test fails as predicted.}
- Diagnosis: {root cause}, confidence {low | medium | high} ({label}, E-S13-n).
  - Refuted: {candidate ({label}, {evidence ID})}; {next candidate ({label}, {evidence ID})}.
  - Attribution: {pre-existing | introduced: {commit or change}}, {layer}, {repository} ({label}, E-S14). {When the forced input came from the ticket's own capture: "input from the ticket's capture, not an independent check", and the label is probable.}
- Ticket claims checked: {claim: holds | wrong ({label}, {evidence ID})} | none ({label}, E-S4).
- Fix map:
  | Fix | Cause it removes | Recommended option (item 2) | Files | Regression test (promoted path) | Min | Label |
  |---|---|---|---|---|---|---|
  | F1 | {cause} | {letter} | {files} | {tracked path} | {n} | ({label}, {evidence ID of the cause and the files read}) |
- Risks and side effects: {risk (a consumer, flag, data or adjacent flow): how it is checked ({label}, {evidence ID})}; {next risk ... ({label}, {evidence ID})}.
- Design: {source: role and where, the touched screens, states and breakpoints (verification/design-parity.md) | no design source: {the reference recommended}; the owner decides whether that is acceptable | no user-facing UI: touched flows by API or job-level e2e} ({label}, {evidence ID}).
- Depth: {the ceremony proposed (QA scope, a research subagent, owner questions, Finish standard or light: size S, no closer, `shared/dod.md` §1) and why, from the layers, shared components, data and repositories the fix reaches; the proof bars stay whole} ({label}, {evidence ID}).
- Safety net touched (guardrail, alarm, rollback switch, tenant configuration; R-SAFE-01): {no | yes: which, how} ({label}, {evidence ID}).
- {Only with an item} Outside the project: {producer or dependency: what the fix needs from it, owner {team}, meanwhile {stub | handoff | wait}; state {state}} ({label}, {evidence ID}).
- Defaults taken and deviations: {each default the owner may want to change (a base, environment, identity or role, tenant or repository, a pr_base that is a default), with the fact it rests on ({label}, {evidence ID})}; {each deviation: step changed or skipped: why ({label}, {evidence ID})}; {the other {n} lines of `ledger.mjs defaults <run>` ({label}, E-S3)} | none ({label}, E-S3).
- Other findings, not in this fix: {none | finding, estimate} ({label}, {evidence ID}).

Choices, as defaults (answer only the numbers you change; the push, PR and ticket comment of {repos} are asked at ship, or answered now as a standing answer, `sheets.md` §5a). Each item ends `Default {letter}: {one-line reason}`, except items 0, 5, 6 and 8, which the owner decides.
0. {Only when the ticket is done or released; shared/merged-subject.md §2} Route: A) fix again as below, citing the earlier change B) stop with the facts: the reproduction shows the defect is still on the base
1. Goal and out of scope: {goal}. Not included: {non-goals}. Route {M | S, as the depth line proposes}. A) go B) go with the changes you write C) stop with the diagnosis. Default {letter}: {reason}
2. Fix option, per fix ({F1}): A) {option; files; minutes} B) {option; files; minutes} C) {only when real: a third option}. Default {letter}: {reason}
3. Estimate and slices for fix, review, final verification: {minutes = drivers}; {slice list}. A) go B) smaller: {what is cut} C) stop. Default {letter}: {reason}
4. Acceptance criteria, each with its proof method: AC-1 {expected behaviour} · regression N/N ({promoted path}); AC-{n} {each ticket criterion} · {method}; AC-r1 {adjacent flow} · {method}; {AC-p {touched screens} · parity spec, when the design line names a source}; N {the default | a higher N for an intermittent reproduction: why}. A) as listed B) with changes. Default {letter}: {reason}
5. {Only when a safety net is touched} Change {safety net} as described: A) yes B) no, fix without it C) stop with the diagnosis
6. {Only on the security route} The exploit detail stays in the run folder, out of the PR and the ticket. Who else sees it: A) nobody but you B) {the people or channel you name}
7. {Only when a candidate outside the fix's layer is open (diagnosis.md §3)} Decide {candidate} first: {the discriminating check and what it needs}. A) run it; the run returns to the diagnosis rounds and reprints this sheet B) fix as below; the cause stays probable, open: {candidate}. Default {letter}: {reason}
8. {Only when a criterion differs from the design source (`shared/design-parity.md` §1); one item per difference} {Property}: the criterion says {its wording or value}; the design says {its value}, at {frame link or capture path}. (owner decides) A) the criterion's value B) the design's value C) another value you name

Answer "ok" for every default, or like "2B" for the numbers you change; "ok" leaves items 0, 5 (a safety net, [R-SAFE-01]), 6 and 8 (a criterion against the design, `shared/sheets.md` §5a), when present, unanswered: they wait for their own answer. Item 1 C (or item 0 B) ends the run with the diagnosis report. A B answer on items 1 to 3 changes the sheet: it is printed again and waits for a new yes. Item 4 left unanswered is taken as A, and the echo says so. Any other conditional item left unanswered blocks only the steps that depend on it.

{Written under the sheet after the answer:} Answers (G2{, standing: hyper mode}): {item: answer as read}; stop_at_min {n} (the `budget:` line of the G2 append, contract §6a); approved-files.txt written with {k} files ({label}, E-G2).
