# Judgment checklist

Read when: you judge the first document of P2 (step 8), and again when you score a document or set an item's priority (step 9). These are the checks a script cannot decide. The checker covers the mechanical ones; run `--list-checks` for that list.

## 1. Does the document define a process?

It does when it holds an ordered procedure, a gate (a point where something must hold before work goes on) or a cadence (something done every week, slice or release). Every SKILL.md does. A reference that only states facts or formats does not. J-01 and J-10 apply only to process documents; the other checks apply to all.

## 2. The checks

| ID | Check | Passes when | How to look |
|---|---|---|---|
| J-01 | Process clarity | All seven elements of §3 are present and can be pointed to by `file:line`, or an element is marked n/a with a reason | Walk the steps once as the agent that runs them; note each element as you meet it |
| J-02 | Right decider | Every step that changes a rule, standard or safety net, acts outward, or edits a repository names the owner as decider and cites the rule ([R-DEL-06], [R-SAFE-01], [R-OUT-01], [R-SCOPE-01]) | List the decision points; for each, who decides and on what record |
| J-03 | No generic teaching | Every section answers "what would a capable model get wrong for this owner without it?" with something owner-specific: a measured fact, a format we check, a decision, a difference between projects | Delete the section in your head; if nothing would go wrong, it fails |
| J-04 | No history narration | No paragraph only tells how the document changed ("was cut", "moved out", "as of round 2"); a one-line status or supersession note is fine | Look for dates and past tense outside status lines |
| J-05 | Earns its place | The document answers the one question its index row and load line promise, and a reader with that question needs it | Read the index row and the load line, then the body; the verdict is keep, merge into a named file, archive or cut |
| J-06 | No paraphrased copy | No sentence restates a rule or a canonical fact in other words; it cites the rule ID or links the canonical file ([R-SSOT-01]) | For each rule-like or numeric sentence, find its canonical home; the checker only sees exact copies |
| J-07 | Status is true | Every status, "proposed", "applied", "done" or "enforced now" claim matches the evidence: the slice log, the commits a plan names, the files that exist | Check the claim against the plan's log and the tree |
| J-08 | No contradiction | No two documents state incompatible facts about the same thing | When a fact is stated twice, compare both; cite both `file:line` |
| J-09 | No indirect identification | No domain hint, product or workspace name, author handle or public name ties Core to a client, unless the owner allowlisted it | Read names and examples; the term check sees only registered terms |
| J-10 | Runs on a cold read | A reader with only the document and what it links could run it without inventing a location, a command or a stop rule | For each step: where does the input come from, what exactly runs, when to stop |
| J-11 | Right type and home | Each block is in the right kind of document: a rule sentence in `rules/`, a process in a playbook, a project fact in the Vault, not in Core | Ask where a reader would look for this block first |

A failure is one line in `evidence/judgment.jsonl`: `{"check": "J-07", "file": "<path>", "line": <n>, "severity": "error | warn", "message": "<what is wrong, and the other file:line when there is one>"}`. Use `error` for J-02, J-07, J-08, J-09 and for a J-01 missing its failure path; `warn` for the rest.

## 3. Process clarity: the seven elements (J-01)

1. **Trigger**: what starts it, observable (a request, an event, a date).
2. **Inputs**: what it needs and where each comes from.
3. **Steps**: in order, each one an action.
4. **Decider**: at every decision point, who decides (the owner, the agent, a check).
5. **Done condition**: a predicate someone can check, not "when ready".
6. **Outputs**: what it produces and where it is written.
7. **Failure path**: at every decision point, what happens on no, on a failed check and on missing input.

Check element 7 with care (`SKILL.md` Gotchas): look for "the owner says no" beside the happy path.

## 4. Scores for the per-document table

- **(a) Rule compliance**: 5 minus the number of distinct kinds of rule-compliance findings (copy, language, identification, stale reference, edited generated file), floor 1; a High caps it at 2.
- **(b) Process clarity**: elements present, mapped 7 → 5, 6 → 4, 5 → 3, 4 → 2, 3 or fewer → 1; n/a for a document that defines no process.
- **(c) Signal**: 5 minus one per J-03 or J-04 block, floor 1.

## 5. Item priority on the sheet

| Priority | When |
|---|---|
| High | A safety net or confidentiality is involved (J-09, a term or machine-path error in `rules/`, `playbooks/` or `docs/standards/`); a rule is contradicted or cited but undefined; a playbook step points to a missing file; a status claim is false (J-07) |
| Medium | A dead link, anchor or path in a document a playbook loads; a copied fact or sentence; a missing failure path or decider; an orphan or missing reference |
| Low | Size, load line, a SKILL.md pointer's read-when wording (a missing read-when line in a reference is a checker error), bloat (J-03, J-04), a dead link in a record nobody loads |
