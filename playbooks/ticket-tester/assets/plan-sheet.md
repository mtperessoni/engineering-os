# Test plan questions: {subject}

Run: {`<subject>/runs/ticket-tester-r<N>`}. Phase: P1, G-PLAN failed, so the run asks once before it executes anything. ({confirmed}, E-G-PLAN)

Written in English; the owner gets a short summary in the owner's language.

Facts (no answer needed; every line ends with its label, contract §7)
- Subject: {repo}@{short SHA} {for each repository}, base {short SHA}, surface {front-end | back-end | both}. ({confirmed | probable}, E-{id})
- Rows: {n} criteria, {n} with a proposed reading; QA hunt: scope {affected flows | open}, {minutes} min, writes {none | class}, risk areas {each in a few words}. ({confirmed}, E-{id})
- Plan: work/test-plan.md, printed below the questions in short. ({confirmed}, E-{id})
- Defaults taken and deviations:
  - {each default, the fact it rests on} ({confirmed | probable}, E-{id})
- Time: {min} spent of the {min} estimate; the run stops at {stop_at_min}. ({confirmed}, E-S0.7-estimate, E-G-ASK-snap)

Questions (at most five; each has a default the run takes on "take every default")
1. {Only when the ticket has no criteria, always first} The ticket states no acceptance criteria. Default: A. A) derive criteria from the description, as defaults marked `probable: reading` B) stop.
{n}. {Question: the missing input, and why the run cannot default it}. Default: {the proposed value}. A) default B) {alternative} C) your value.
{n}. {Only with coverage gaps and a dev run that proved the criteria, `references/test-plan.md` §3} Coverage gaps: {each row and what no test proves of it}. Default: B. A) write a spec for each gap (+{min} min) B) each gap stands on its support ({support per row}), `probable` with the gap named.
{n}. {Readiness, one per missing prerequisite, before the other questions} {Prerequisite} is not ready: {probe output in one line}. It blocks {rows}. Your action: {exact action, e.g. "start the container runtime and wait until it is running"}. Default: A. A) done, re-probe B) run without it: {rows} become `not run: {prerequisite}` C) stop.

{n+1}. Take every default above and run. Recommended: {take every default | answer {question number} first}, because {one clause}.
{n+2}. Stop: the run ends `BLOCKED` with this plan as its report.

Answer like "1A 2C <value> 3A", or "{n+1}" to take every default. The run executes nothing until you answer; it changes nothing tracked either way. The questions are asked through `AskUserQuestion`, one per question with its options (SKILL.md **Asking**); this file is the record.
