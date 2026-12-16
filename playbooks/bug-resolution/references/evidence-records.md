# Evidence records

Read when you write `evidence/G1.md` (§1, §2), the promoted test's record (§3) or `evidence/final.md` (§4). The IDs keep the ledger's names: `E-S17` is the regression test, `E-S20` the final verification. The AC matrix is `shared/ac-verify.md` §4 and the render check `shared/outward.md` §2; this file holds the records the gates of this playbook read.

## 1. `evidence/G1.md`

```markdown
# G1 {ticket key or slug}
- Method: {e2e | scripted API e2e | forced API failure | resolver test | render diff}; earlier methods not run: {method: why | none}
- Test: evidence/repro/{file}; in the tree at {repro dir}/{file} | beside the code at {path}, untracked, because `repro` is e2e-only (`reproduction.md` §3a); command as bound: {command}; output with test names: evidence/repro/{output file}
- Forced condition: {none | what was forced, at which boundary, and the `PRE` item it forces as `(PRE-n)` (`reproduction.md` §3); input from {a capture of this run | the ticket's own capture of the suspected cause (`diagnosis.md` §3)}}
- Steps: {numbered, as the test runs them}
- Environment: {local stack at the base | entry of environment.md | default}, probe {pass at HH:MM | not run: why}
- Build: {base SHA or deployed version}
- Identity: {env-var name}; role {role}; tenant {id or default}; flags {name: state}
- Inputs that were defaults: {each, and how it was confirmed | none}
- Result: {k}/{N} runs red
- Reported intermittent: {yes | no}
- Failing assertion: expected {value}, actual {value}; matches the ticket's actual: {yes | no: what differs}
- Excerpt (at most 5 lines, redacted per contract §4a: method, path pattern, status, body shape):
  {lines}
- Data created: {each record, by its name field | none}
- Coverage:

| Item | Kind | Covered by | Matches the ticket |
|---|---|---|---|
| {PRE-n} | PRE | {the value used} | {yes | no: answer {sheet}/{item}} |
| {STEP-n} | STEP | {spec file}:{line that performs it} | yes |
| {OBS-n} | OBS | {spec file}:{line of the assertion} | yes |

- Status: red | not reproduced ({methods tried, limits}) | not run ({reason per method})
```

**Coverage** has one row per `PRE`, `STEP` and `OBS` item of the intake's Items table; `checks.mjs g1 <run>` reads it against the intake and the spec in `evidence/repro/`. A `STEP` or `OBS` row cites a line of that spec; an `OBS` row says `yes` only when the assertion is the ticket's actual result. A `PRE` value holds every word of the ticket's quote, else it cites the owner's answer that accepted it (an answer line without `assumed: true`). A row that cannot be filled is a fidelity gap: a question to the owner, never a pass.

Every field is filled; a field that does not apply says why ("Build: not run, environment down"). An empty field fails G1. `red` requires the failing assertion to match the ticket's actual value; a red for another reason is a broken test (`reproduction.md` §4), not a status. `Reported intermittent` is `yes` when the ticket reports the defect as intermittent or occasional (working-defaults §8 T-B2).

## 2. The ledger line

One `evidence {...}` line in the quoted heredoc batch of the run contract §4b (`ledger.mjs append <run> --batch -`), with `{"id": "E-G1", "claim": "repro red 3/3 at <sha12>: expected 4 servings, got 1", "status": "confirmed", "artifact": "evidence/G1.md", "kind": "reproduction"}`.

Status by record: `red` is `confirmed` (with a forced condition, the claim names it); `not reproduced` and `not run` are `unverified`, with the reason in the claim. Write the record before the gate line: a gate that cites a missing file fails `validate` (contract §5).

## 3. `evidence/E-S17.md`: the regression test

```markdown
# E-S17 {repository}
- Promoted: evidence/repro/{file} -> {tracked path} ({unchanged | form changed: how})
```

One `evidence` line, `kind: check`. The `Promoted:` line is the only content: `verify.mjs` and `checks.mjs` read it to find the test. The red at the base, the green at HEAD and the red again after a review fix that changed the test are the regression row of the `verify.mjs checks` block (the red at the base is E-G1's, working-defaults §8 T-B3), so no row of this file repeats them. A promoted test that no longer fails at the base for the E-G1 reason is not a regression test; the step reopens the go-ahead.

## 4. `evidence/final.md`: the final verification

```markdown
# Final verification at {repo}@{sha12}[, {repo}@{sha12}]
<!-- verify:begin repo={repo} head={sha12}[ clean] -->
| Check | Command | Status | Result | vs baseline |
|---|---|---|---|---|
| Regression test | {command} | {pass | fail} | red at the base {sha12} (1/1, G1's assertion); {N}/{N} green at HEAD | n/a |
| Related tests | {command} | {pass | fail | not run: reason} | {exit code, failing count}; {n} test files | {none | all failures in baseline | new: IDs} |
| Type check | {command} | {...} | {...} | {...} |
| Lint | {command} | {...} | {...} | {...} |
| Build | {build_cmd} | {pass | fail | not run: reason} | {exit code} | none |
| Module tests | {the exact command} | {pass | fail | not run: <reason>} | {exit code, failing count}; {n} module(s): {folders} | {...} |
| Full suite | {none | the exact command} | {not run: on request | pass | fail} | {at {sha12}: exit code, failing count} | {...} |
<!-- verify:end -->
```

The file holds the tool's block only. The review's HEAD is its `review` line (`checks.mjs review` compares it with this HEAD; a later commit that changes a non-test file reruns the review), the QA verdict and its findings are in `subagents/qa.txt` and the AC matrix's notes, and the matrix's counts are `verification/ac-matrix.md`'s own. The block between the `verify` markers is written only by `verify.mjs` (`checks`, then `suite`), never by hand; a rerun rewrites it and keeps every other line. The related tests are every test that imports a touched file, the changed tests and the approved list's tests. A failure compares with the `baseline` line by its ID, each kind on its own: a test is `<file> > <test name>` (a bare `<file>` only when the runner names no test), a type error `<file>: TS<code>: <message>`, a lint failure `lint: <file>: <rule>` (`shared/workspace.md` §3, item 5). The regression never passes G4 as `not run`, unless bound as `kind: none`, and the full suite is `not run: on request` unless the owner asked for it (`working-defaults.md` §8, T-B1); with `repro_open`, every row but the regression's still holds. A check the bindings cannot run says `not run: <reason>` in Status and is listed on the ship sheet; G4 passes only when no row fails or is pending, a suite the owner asked for ran at the block's HEAD (otherwise it is `not run: on request`, working-defaults §8 T-B1), and every `not run` is a default the sheet shows. One `evidence` line `E-S20`, `kind: check`, written before the G4 gate line, which cites it; the ship sheet's Final verification line cites `E-S20`. A spec written at the final verification is a check, never the regression test; `checks.mjs g4` reads this record: a line must name the test of `G1.md` (or the one `E-S17.md` promoted it to) with its result green at HEAD.
