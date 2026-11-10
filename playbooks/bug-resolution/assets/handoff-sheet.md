# Handoff: {ticket key or slug} {one-line title}

Facts (no answer needed)
{Every line below, sub-lines and "none" included, ends with "(confirmed, E-<id>)" or "(probable, E-<id>)" per contract §7, and keeps the label of the record it cites.}
- {Only when the ticket is done or released} Already done: {ticket status}; {the earlier change: PR or commit sha12}; on origin/{pr_base}: {yes | no}; the reproduction is still red on the base ({label}, {evidence IDs}).
- Verdict: {layer}, {component or service}, owned by {team or "outside this project"}{; open: {a candidate outside that layer no check here could refute}} ({label}, {evidence IDs}). {With an open candidate outside the layer, the label is probable.}
- Reproduction, the proof that travels with the handoff: evidence/repro/{file}, {method}, red {k}/{N} at {sha12}: expected {value}, actual {value}{; forced condition: what{, copied from the ticket's own capture, so it does not show the base produces it}} ({label}, E-G1). {Static path: the written test and why it could not run, G-REPRO answer B.}
- Ruled out: {layer: how ({label}, {evidence ID})}; {layer: how ({label}, {evidence ID})}.
- Open inside that component: {none | candidates, and the one check that separates them, which only the owning team can run} ({label}, {evidence IDs}).
- Claims in the ticket, as checked: {claim: holds or wrong ({label}, {evidence ID})} | none ({label}, E-S4).
- Outside the project: {the component above: what the project needs from it, owner {team}, meanwhile {what the run does}; state {state}} ({label}, {evidence ID}).
- Defaults taken and deviations: {each default or deviation: what was taken or changed, and the fact it rests on ({label}, {evidence ID}) | none ({label}, E-S3)}.
- Other findings, not in this handoff: {none | finding, estimate} ({label}, {evidence ID}).
- Nothing changed in any repository and nothing posted: main checkouts as recorded in evidence/E-S5.md, rechecked for this sheet ({label}, E-S5, recheck E-S5-{n}).
- Handoff note: work/diagnosis/handoff.md ({n} lines), with the test and the command that runs it ({label of the E-S14 record}, E-S14).
- Worktrees: the tests and outputs are in evidence/repro/ and out of the trees; the detached trees this run made stay until the ticket is merged ({label}, E-S14-1).
- Ticket comment: drafted, not posted | no tracker bound ({label}, {evidence ID}).

{Only with a tracker} Ticket comment for choice 1B, as rendered in ship/ticket-comment.md (at most 15 lines, not posted):
  {body}

Choices (answer by number; the recommended answer is marked)
0. {Only when the ticket is done or released; shared/merged-subject.md §2} Route: A) hand over as below, citing the earlier change B) stop with the facts: the reproduction shows the defect is still on the base
1. The handoff: A) you hand it over yourself; the run closes as partial with the handoff under Next B) {only with a tracker} post the ticket comment shown above; it is then its own outward item C) {only on the static path or a forced condition not yet captured} reproduce first: {what is needed}; the run returns to step 9 and comes back to this sheet D) stop with the diagnosis, no handoff. Recommended: {letter}, because {one clause}.
2. {Only when a candidate outside the verdict's layer is open} Decide {candidate} first: {the discriminating check, what it needs (a capture, an identity by env-var name, access), who can run it}. A) run it: {what you provide}; the run returns to step 13 and reprints this sheet B) hand over with the verdict probable, open: {candidate}. Recommended: {letter}, because {one clause}.
3. {Only when real} Other finding {name}: A) list it under Next with its estimate B) start it as its own run now C) drop it

{Number the items shown consecutively.} Answer like "1A 2A". Item 1 must be answered (item 0 too when shown; 0B ends the run with the facts); an unanswered other-finding item stays under Next.
