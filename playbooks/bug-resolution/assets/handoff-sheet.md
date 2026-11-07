# Handoff: {ticket key or slug} {one-line title}

Facts (no answer needed)
- Verdict: {layer}, {component or service}, owned by {team or "outside this project"} ({label}, {evidence IDs}).
- Reproduction, the proof that travels with the handoff: evidence/repro/{file}, {method}, red {k}/{N} at {sha12}: expected {value}, actual {value}{; forced condition: what} ({label}, E-G1). {Static path: the written test and why it could not run, G-REPRO answer B.}
- Ruled out: {layer: how (label, evidence ID)}; {layer: how (label, evidence ID)}.
- Open inside that component: {none | candidates, and the one check that separates them, which only the owning team can run} ({label}, {evidence IDs}).
- Claims in the ticket, as checked: {none | claim: holds or wrong (label, evidence ID)}.
- Outside the project: {the component above: what the project needs from it, owner, state (label), what the run does meanwhile}.
- Defaults taken and deviations: {item: default; step changed or skipped: why}.
- Other findings, not in this handoff: {none | finding, estimate ({label}, {evidence ID})}.
- Nothing changed in any repository and nothing posted: main checkouts as recorded in evidence/E-S5.md, rechecked for this sheet ({label}, E-S5, recheck E-S5-{n}).
- Handoff note: diagnosis/handoff.md ({n} lines), with the test and the command that runs it ({label}, E-S14).

Choices (answer by number; the recommended answer is marked)
1. The handoff: A) you hand it over yourself; the run closes as partial with the handoff under Next B) {only with a tracker} post it as a ticket comment, rendered in ship/ticket-comment.md and shown below; it is then its own outward item C) {only on the static path or a forced condition not yet captured} reproduce first: {what is needed}; the run returns to step 9 and comes back to this sheet D) stop with the diagnosis, no handoff. Recommended: {letter}, because {one clause}.
2. {Only when real} Other finding {name}: A) list it under Next with its estimate B) start it as its own run now C) drop it

Answer like "1A 2A". Item 1 must be answered; an unanswered item 2 stays under Next.
