# Plan: {ticket key} {one-line title}

Read when: the Plan phase starts. Fill it into `sheets/plan.md`, in the owner's language, and drop this line and every slot that does not apply. It is the decision sheet of [R-SCOPE-01]: the owner decides from its top, so what is to be decided comes first and per-AC files, tests and rows stay in the map, cited by item. Each fact line ends with its label.

**Goal:** {what the owner has when this is done}
**Out of scope:** {non-goals, sibling behaviour, anything no project repository holds, with who owns it; a defect or gap found, with its estimate} ({label})
**Slices:** {one delivery, or the cut with each delivery's scope ([R-DEL-01])}
**Estimate:** {minutes} min ({what drives it, from `shared/estimating.md`}), one PR per repository.
**Done when:** every AC below is proved in the tests phase; review has no open Critical or High; the full suite shows no new failure.

**Open questions** (a list of defaults: each names its default and a one-line reason; reply ok to take them all, or only the numbers you change; the owner-decides ones and those that change what is built come first):
1. {Question.} Default A: {one-line reason}. A) {option} B) {option}
{Each AC whose data or identity the map could not name is a question here, never found in Tests.}
{A question whose recommended option goes against the owner's words in the request (the request says "exactly like the design" and the ticket's copy differs) is written with "(owner decides)" in place of a recommendation, so an "ok" does not take it.}

{No open question: write "none" and "Reply ok to start."}

Reply like "1B, ok": the numbers you change, the rest as defaults. A change you ask for is applied and the run goes on.

**Today:** {how it works now, with file:line} ({label})
**Per AC:** AC-1 {behaviour, in the ticket's words}: map item {n} ({label}); what the map lacks is added here.
**Base and ship order:** {repo: origin/{pr_base} at {sha12}; producer before consumer} ({label})
**Risks:** {risk: how it is checked} ({label})
**Regression:** {caller or flow that must keep working: the test that checks it} ({label})

**How it will be tested, after your ok at validation:**
- Unit and integration: {command} ({label})
- E2e: {the real API and how it starts | the e2e runner's specs in {folder}, tracked or not, and which flows}; per AC, data {record or seed} and identity {env-var name, set or unset}; flags {state and how it is set}; every record a proof creates on a shared environment, fixtures included, and how it is deleted (each one is an open question above, asked now and not at Validate) ({label})
- Design: {the frames, the design-spec row count, and how the values are measured} ({label})
- Full suite: {command}, once ({label})
