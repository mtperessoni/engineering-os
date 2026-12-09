# Plan: {ticket key} {one-line title}

Read when: the Plan phase starts. Fill it into `sheets/plan.md`, in the owner's language, and drop this line and every slot that does not apply. It is the decision sheet of [R-SCOPE-01]: the owner decides from its top, so what is to be decided comes first and per-AC files, tests and rows stay in the map, cited by item. Each fact line ends with its label.

**Goal:** {what the owner has when this is done}
**Out of scope:** {non-goals, sibling behaviour, anything no project repository holds, with who owns it; a defect or gap found, with its estimate} ({label})
**Depth:** {small | larger, and why: repositories, contracts, flags, shared components, migrations}; map and plan {inline | by an investigator}; QA {on the criteria and the touched flows | hunting the affected flows} ({label})
**Slices:** {one delivery, or the cut with each delivery's scope ([R-DEL-01])}
**Estimate:** {minutes} min ({what drives it, from `shared/estimating.md`}), one PR per repository.
**Design source:** {the source by role and where it is, with the states and breakpoints it draws | "no design source": open question 1 | no user-facing UI} ({label})
**Done when** (checked at the commit that ships, as `SKILL.md` Done when says): every AC below maps to a test stamped green there, or your manual check; {each touched screen matches the design source by values, in each state and breakpoint above | "no design source", shown on the ship sheet | no design bar}; the related checks, the touched flows' e2e and the full suite show no new failure; review has no open Critical or High.

**Open questions** (a list of defaults, each with a one-line reason: reply ok to take them all, or only the numbers you change; the owner-decides ones and those that change what is built come first):
1. {Question.} Default A: {one-line reason}. A) {option} B) {option}
{Each AC whose data or identity the map could not name is a question here, never found in Tests.}
{Each difference between a criterion and the design (copy, or a size, colour, spacing, state or layout a criterion names) is a question showing both sides (the criterion's wording or value; the design's value and its frame link or capture path), written with "(owner decides)" in place of a recommendation, whichever option looks better: "exactly like the design" does not settle it and an "ok" does not take it (`shared/design-parity.md` §1; plans 061, 077).}

{No open question: write "none" and "Reply ok to start."}

Reply like "1B, ok". A change you ask for is applied and the run goes on.

**Today:** {how it works now, with file:line} ({label})
**Per AC:** AC-1 {behaviour, in the ticket's words}: map item {n}; proof {method from `shared/ac-verify.md` §1: unit, integration, e2e, or unit + your manual check} ({label})
**Base and ship order:** {repo: origin/{pr_base} at {sha12}; producer before consumer} ({label})
**Risks:** {risk: how it is checked} ({label})
**Regression:** {caller or flow that must keep working: the test that checks it} ({label})

**How it will be tested:**
- Unit and integration: {command}, each AC's test red first ({label})
- E2e: {the real API and how it starts | the e2e runner's specs in {folder}, tracked or not, and which flows}; per AC, data {record or seed} and identity {env-var name, set or unset}; flags {state and how it is set}; every record a proof creates on a shared environment, fixtures included, and how it is deleted (each one is an open question above, asked now and not later) ({label})
- Design: {the screens, states and breakpoints, the design-spec row count, and the parity specs that measure them} ({label})
- Related checks, the touched flows' e2e and the full suite, once, at the commit that ships: {commands, or which are not bound} ({label})
