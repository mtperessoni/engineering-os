# P1 Mechanical pass

> Load this when you change how a doc audit runs the checker, handles the term check, or triages the checker's findings.

## Purpose

Let a script find everything a script can find, over the whole scope, before any reading. Every error and warning is triaged, so a false positive becomes an allowlist proposal instead of a silent skip.

## How it runs

```flow
start: Scope set
step: Run the checker | over the scope, into a file; the command recorded
check: Exit 2? | usage error | no
  yes -> loop: Fix the call
step: Working-tree term check | changed files only; file names, never values
check: Term list stale or missing? | | no
  yes -> note: A sheet item | never worked around
step: Triage each error and warning | true · false positive · intended
check: Complete and triaged? | G1.1 | yes
  no -> loop: Rerun or finish the triage
end: On to the judgment pass
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-MECH-01 | The checker runs over the whole scope into a file, with its exact command recorded; only its one-line summary stays in context, and the findings are read by check [R-OPS-02]. | The output is large; the record makes the run repeatable for the recheck. | `SKILL.md` step 5 |
| DOC-MECH-02 | The checker's `--list-checks` is the canonical list of mechanical checks, never repeated in the playbook. | One list, one place [R-SSOT-01]. | `SKILL.md` step 5 |
| DOC-MECH-03 | The term check runs inside the checker over tracked files only, and the sheet says so; when the checker skips it, the sheet records "not run" with the reason under Not checked, never "ran" or "skipped" alone. | A term check that did not run must not read as clean. | `SKILL.md` step 5 |
| DOC-MECH-04 | The term list is also run over the working tree's changed and untracked files in scope, printing file names only; each file it names is an error finding. | Untracked work escapes the tracked-file check. | `SKILL.md` step 5 |
| DOC-MECH-05 | Registered terms, project IDs from the term check and machine-path text are never printed, copied or quoted, on the sheet, in the report or anywhere else. | Reporting a confidential term leaks it a second time. | `SKILL.md` step 5, DoD-5 |
| DOC-MECH-06 | A term check that failed closed (a stale or missing list) is an item on the sheet; it is never worked around. | No fix is committed until the term check passes. | `SKILL.md` step 5, Exits |
| DOC-MECH-07 | Every error and warning is triaged as true, false positive (an example line, a quoted placeholder, a path the checker cannot see) or intended (with the reason); a false positive becomes a sheet item that proposes an allowlist row, never a silent skip. | The next run would report it again. | `SKILL.md` step 6 |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G1.1 | check | the checker's output ends with its summary line and every error and warning has a triage label | the checker again for a missing or cut file; the triage for a missing label |
