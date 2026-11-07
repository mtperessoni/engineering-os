# Handoff: {ticket key or slug} {one-line title}

Facts (no answer needed)
- Verdict: {layer}, {component or service}, owned by {team or "outside this project"}, {confirmed|probable}, evidence {IDs}.
- Ruled out: {layer: how, evidence ID}; {layer: how, evidence ID}.
- Open inside that component: {none | candidates, and the one check that separates them, which only the owning team can run}.
- Reproduction: {reproduced k/N at build {SHA} | not reproduced | not run: why}.
- Claims in the ticket, as checked: {none | claim: holds or wrong (evidence ID)}.
- Defaults taken and deviations: {item: default; step changed or skipped: why}.
- Other findings, not in this handoff: {none | finding, estimate}.
- Nothing changed in any repository and nothing posted: main checkouts as recorded in evidence/E-S5.md.
- Handoff note: diagnosis/handoff.md ({n} lines).

Choices (answer by number; the recommended answer is marked)
1. The handoff: A) you hand it over yourself; the run closes as partial with the handoff under Next B) {only with a tracker} post it as a ticket comment, rendered in ship/ticket-comment.md and shown below; it is then its own outward item C) {only when the attribution is probable} reproduce first: {what is needed: a login by env-var name, test data, the environment}; the run returns to step 10 and comes back to this sheet D) stop with the diagnosis, no handoff. Recommended: {letter}, because {one clause}.
2. {Only when real} Other finding {name}: A) list it under Next with its estimate B) start it as its own run now C) drop it

Answer like "1A 2A". Item 1 must be answered; an unanswered item 2 stays under Next.
