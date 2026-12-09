# Test plan: {subject}

Run: {`<subject>/runs/ticket-tester-r<N>`}. Phase: P1, the go-ahead: nothing runs until you answer. ({confirmed}, E-G-PLAN)

Written in English; the owner gets a short summary in the owner's language.

Facts (no answer needed; every line ends with its label, contract §7)
- Subject: {repo}@{short SHA} {for each repository}, base {short SHA}, surface {front-end | back-end | both}. ({confirmed | probable}, E-{id})
- Rows: {n} criteria from {sources}, {n} with a proposed reading; methods {e2e {n}, API {n}, other {n}}; coverage gaps {n}. ({confirmed}, E-{id})
- Design: {source by role, version; states and breakpoints {list}; not covered: {state: reason | none} | no user-facing UI | no design source: the verdict is then at most PASS WITH NOTES}. ({confirmed | probable}, E-{id})
- Depth: {what this plan runs and leaves out, and why: e.g. a back-end diff, no layout; a dev run already hunted this code, the hunt covers the affected flows}. QA hunt: scope {affected flows | open}, writes {none | class}, risk areas {each in a few words}. ({confirmed | probable}, E-{id})
- Plan: work/test-plan.md, printed below the questions in short. ({confirmed}, E-{id})
- Defaults taken and deviations:
  - {each default, the fact it rests on} ({confirmed | probable}, E-{id})
- Time: {min} spent of the {min} estimate; the run stops at {stop_at_min}. ({confirmed}, E-S0.7-estimate, E-G-ASK-snap)

Questions (each with its recommended answer; none when the plan needs no input)
{n}. {Only when the ticket has no criteria} The ticket states no acceptance criteria. Recommended: A. A) derive criteria from the description, marked `probable: reading` B) stop.
{n}. {Question: the missing input, and why the run cannot default it}. A) {the proposed value} B) {alternative} C) your value. Recommended: A, because {one clause}.
{n}. {Only with coverage gaps and a dev run that proved the criteria, `references/test-plan.md` §3} Coverage gaps: {each row and what no test proves of it}. Recommended: B. A) write a spec for each gap (+{min} min) B) each gap stands on its support ({support per row}), `probable` with the gap named.
{n}. {Readiness, one per missing prerequisite} {Prerequisite} is not ready: {probe output in one line}. It blocks {rows}. Your action: {exact action, e.g. "start the container runtime and wait until it is running"}. Recommended: A. A) done, re-probe B) run without it: {rows} become `not run: {prerequisite}` C) stop.
{n}. {Only with a write that reaches a deployed environment} {The exact action}, its effect and its restore. A) run it B) leave those rows `not run: deployed write`. Recommended: {B | A, because {one clause}}.

{n+1}. Go ahead with this plan and every recommendation above. Recommended: {go ahead | answer {question number} first}, because {one clause}.
{n+2}. Stop: the run ends `BLOCKED` with this plan as its report.

Answer like "1A 2C <value> {n+1}", or "{n+1}" alone. The run executes nothing until you answer; it changes nothing tracked either way. In a session with a question tool, each question is asked through it with its options; this file is the record.
