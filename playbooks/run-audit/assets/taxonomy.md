# Failure taxonomy: {project}

Kept by `run-audit` in each audit's run folder, copied from the previous audit's. A name never changes, so counts compare. Runs per audit: `<audit run>: <n>`, newest last.

| Category | Definition | Near-miss | Runs per audit | Cases |
|---|---|---|---|---|
| wrong screen | The proof runs on another screen, endpoint or flow than the ticket's, so it shows another problem. | The ticket's screen reached by a route the owner accepted. | seed (plan 056) | |
| substituted precondition | Another tenant, role, data, flag or build than the ticket's, with no owner answer. | An open value asked and answered at the pre-flight. | seed (plan 056) | |
| circular forced input | The condition is forced (interception, stub, edited data) and the assertion reads it back. | A forced condition the ticket states as a precondition. | seed (plan 056) | |
| pre-solved brief | A brief carries the hypothesis, the assertion or a ban the environment map lacks. | A brief quoting pre-flight answers or the map. | seed (plan 056) | |
| smallest-option fix under hyper | Hyper's standing yes took the smallest option, leaving a quoted criterion unmet. | The smallest option meeting every quoted criterion. | seed (plan 056) | |
