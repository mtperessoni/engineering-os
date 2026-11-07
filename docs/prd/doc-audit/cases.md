# Cases and exits

> Load this when you want to know what the doc-audit playbook does in an unusual situation, or you change one of those behaviours. Each row names the rules that decide it; the standard exits are in [_shared/finish-and-exits.md](../_shared/finish-and-exits.md).

| Case | What happens | Rules |
|---|---|---|
| The owner names no scope | Core's default: rules, docs without the archive, playbooks, README | DOC-RT-01 |
| The scope includes a path outside the active project | not audited; listed as out of scope with the reason | DOC-RT-03 |
| The checker cannot run (Node missing, a crash) | `X-DEP`: the mechanical pass is "not run" and the judgment pass reads every document in scope | `SKILL.md` Exits |
| The checker exits 2 | a usage error: the call is fixed | DOC-MECH-01 |
| The term list is stale or missing | a sheet item asking the owner to re-derive it; nothing is committed until the term check passes | DOC-MECH-06 |
| The checker skips the term check | "not run" with the reason under Not checked | DOC-MECH-03 |
| A finding is an example line or a quoted placeholder | false positive: an item proposing an allowlist row, answered D | DOC-MECH-07, DOC-SHEET-07 |
| 24 links point at one moved file | one item, one fix | DOC-SHEET-01 |
| A process has no failure path and no document names one | a No-fix row: only the owner can name it | DOC-SHEET-05 |
| Another document of the scope names the missing part | the fix cites that `file:line` | DOC-SHEET-05 |
| The same fact is stated in two documents | kept in its canonical file, the other links it; never reworded to hide it | DOC-SHEET-03 |
| A rule or standard would change | the item shows today against proposed; fixed only on that answer | DOC-SHEET-02, DOC-FIX-04 |
| A generated file holds the defect | its source is fixed | DOC-FIX-05 |
| A new problem appears while fixing | a new item on a follow-up sheet | DOC-FIX-03 |
| The answered items exceed one slice | cut into slices; the run stops at each slice end | DOC-FIX-08 |
| The scope is too large for one session | process and error documents first; the rest under Not checked, with an estimate for a follow-up run | DOC-JUDGE-02 |
| The budget runs out mid-item | the run stops; the report lists what was fixed and what is left | DOC-FIX-08, RUN-LIFE-16 |
| A fixed finding is still there at the recheck | back to that item, at most twice, then `X-REPEAT` | DOC-RECHECK-01 |
| Another session changed a file in the shared tree | named in the report as such, with the line that shows it | DOC-FIN-03 |
| The owner asked for a commit | one commit per item, message in a file; otherwise fixes stay uncommitted | DOC-SHEET-08, DOC-FIX-06 |
