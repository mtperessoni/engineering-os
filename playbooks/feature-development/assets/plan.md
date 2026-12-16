# Plan: {ticket key} {one-line title}

Read when: the Plan phase starts. Fill it into `sheets/plan.md`, in the owner's language, and drop this line and every slot that does not apply. It is the decision sheet of [R-SCOPE-01]: it holds what the owner answers and the facts each answer rests on; how the code works today, the bases and the commands stay in the map, cited by item, because they change no answer. Each fact line ends with its label.

**Goal:** {what the owner has when this is done}
**Out of scope:** {non-goals, sibling behaviour, anything no project repository holds, with who owns it; a defect or gap found, with its estimate} ({label})
**Depth:** {small | larger, and why: repositories, contracts, flags, shared components, migrations}; map and plan {inline | by an investigator}; QA {on the criteria and the touched flows | hunting the affected flows}; Finish {standard | light: size S, no closer (`shared/dod.md` §1)} ({label})
**Slices:** {one delivery, or the cut with each delivery's scope ([R-DEL-01])}{; with more than one repository, the ship order: producer before consumer}
**Estimate:** {minutes} min ({what drives it, from `shared/estimating.md`}), one PR per repository.
**Design source:** {the source by role and where it is, with the states and breakpoints it draws | "no design source": open question 1 | no user-facing UI} ({label})
**Done when** (checked at the commit that ships, as `SKILL.md` Done when says): every AC below maps to a test stamped green there, or your manual check; {each touched screen matches the design source by values, in each state and breakpoint above | "no design source", shown on the ship sheet | no design bar}; the related checks, the touched modules' tests and the touched flows' e2e show no new failure; review has no open Critical or High.

**Open questions** (at most three: count them before printing. Only what the owner alone decides or what changes what is built; never what the ticket, the map or the code settles, such as a param name a sibling screen already uses, the test runner, the base or a data source the map names. Each a default with a one-line reason: reply ok to take them all, or only the numbers you change; the owner-decides ones come first; every other gap is a default stated, with its reason, on the plan item it touches):
1. {Question.} Default A: {one-line reason}. A) {option} B) {option}
{Each AC whose data or identity the map could not name is a question here, never found in Tests.}
{Only when a criterion differs from the design (`shared/design-parity.md` §1); one question per difference} {n}. {Property}: the criterion says {its wording or value}; the design has {its value} ({frame link or capture path}). (owner decides) A) as the criterion says B) as the design has it C) a value you name

{No open question: write "none" and "Reply ok to start."}

Reply like "1B, ok". A change you ask for is applied and the run goes on.

**Per AC:** AC-1 {behaviour, in the ticket's words}: map item {n}; proof {method from `shared/ac-verify.md` §1: unit, integration, e2e, or unit + your manual check} ({label})
**Risks:** {risk: how it is checked} ({label})
**Regression:** {caller or flow that must keep working: the test that checks it} ({label})

**How it will be tested:**
- E2e: {the real API and how it starts | the e2e runner's specs in {folder}, tracked or not, and which flows}; per AC, data {record or seed} and identity {env-var name, set or unset}; flags {state and how it is set}; every record a proof creates on a shared environment, fixtures included, and how it is deleted (each one is an open question above, asked now and not later; a proof that only reads seeded data creates none) ({label})
- Design: {the screens, states and breakpoints, the design-spec row count, and the parity specs that measure them} ({label})
- Not bound: {each check the bindings cannot run (related and module tests, lint, types, build), so it is not run at the commit that ships | none} ({label})
