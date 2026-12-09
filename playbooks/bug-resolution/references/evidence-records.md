# Evidence records (steps 10, 17 and 20)

Read when: step 10 writes `evidence/G1.md`; again at step 17 (§3) and step 20 (§4). The AC matrix is `shared/ac-verify.md` §4 and the render check `shared/outward.md` §2; this file holds the records the gates of this playbook read.

## 1. `evidence/G1.md`

```markdown
# G1 {ticket key or slug}
- Method: {e2e | scripted API e2e | forced API failure | resolver test | render diff}; earlier methods not run: {method: why | none}
- Test: evidence/repro/{file}; in the tree at {repro dir}/{file} | beside the code at {path}, untracked, because `repro` is e2e-only (`reproduction.md` §3a); command as bound: {command}; output with test names: evidence/repro/{output file}
- Forced condition: {none | what was forced, at which boundary, and the `PRE` item it forces as `(PRE-n)` (`reproduction.md` §3); input from {a capture of this run | the ticket's own capture of the suspected cause: circular for the attribution, which stays probable until an independent check (`diagnosis.md` §3)}}
- Steps: {numbered, as the test runs them}
- Environment: {local stack at the base | entry of environment.md | default}, probe {pass at HH:MM | not run: why}
- Build: {base SHA or deployed version}
- Identity: {env-var name}; role {role}; tenant {id or default}; flags {name: state}
- Inputs that were defaults: {each, and how it was confirmed | none}
- Result: {k}/{N} runs red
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

Every field is filled; a field that does not apply says why ("Build: not run, environment down"). An empty field fails G1. `red` requires the failing assertion to match the ticket's actual value; a red for another reason is a broken test (`reproduction.md` §4), not a status.

## 2. The ledger line

One `evidence {...}` line in the quoted heredoc batch of the run contract §4b (`ledger.mjs append <run> --batch -`), with `{"id": "E-G1", "claim": "repro red 3/3 at <sha12>: expected 4 servings, got 1", "status": "confirmed", "artifact": "evidence/G1.md", "kind": "reproduction"}`.

Status by record: `red` is `confirmed` (with a forced condition, the claim names it); `not reproduced` and `not run` are `unverified`, with the reason in the claim. Write the record before the gate line: a gate that cites a missing file fails `validate` (contract §5).

## 3. `evidence/E-S17.md`: the regression test

```markdown
# E-S17 {repository}
- Promoted: evidence/repro/{file} -> {tracked path} ({unchanged | form changed: how})
- Red at the base {sha12}: {E-G1 holds, test unchanged | rerun: k/N red, failing assertion as E-G1}
- Green at HEAD {sha12}: {N}/{N}, command {command}, output {file}
- {Only when a review fix changed the test} Red at the base again after round {n}: {k}/{N}, failing assertion as E-G1, in {the kept base tree | a base tree remade at {sha12}}, output {file} | No new red ({what changed}; `assets/fix-brief.md` Acceptance item 2), E-G1 holds
```

One `evidence` line, `kind: check`. A promoted test that no longer fails at the base for the E-G1 reason is not a regression test; the step reopens the go-ahead.

## 4. `evidence/final.md`: the final verification

```markdown
# Final verification at {repo}@{sha12}[, {repo}@{sha12}]
Last review round read: {sha12} (review {N}/5). Same as HEAD: {yes | no: the commits since need no review under G4's rule, because {why}; else G4 fails}
<!-- verify:begin repo={repo} head={sha12}[ clean] -->
| Check | Command | Status | Result | vs baseline |
|---|---|---|---|---|
| Regression test | {command} | {pass | fail} | red at the base {sha12} (1/1, G1's assertion); {N}/{N} green at HEAD | n/a |
| Related tests | {command} | {pass | fail | not run: reason} | {exit code, failing count}; {n} test files | {none | all failures in baseline | new: IDs} |
| Type check | {command} | {...} | {...} | {...} |
| Lint | {command} | {...} | {...} | {...} |
| Build | {build_cmd} | {pass | fail | not run: reason} | {exit code} | none |
| Full suite | {the exact command} | {pending | pass | fail} | at {sha12}: {exit code, failing count} | {...} |
<!-- verify:end -->
| QA layer (written by the main thread, `shared/qa.md`) | {subagents/qa.txt; specs} | {verdict line; Q<n> by judged severity and cause} | {caused Critical or High | none} | {judged `already there`: IDs} |
| AC matrix | verification/ac-matrix.md | {n}/{m} confirmed | | |
```

The block between the `verify` markers is written only by `verify.mjs` (`checks`, then `suite`), never by hand; a rerun rewrites it and keeps every other line. The related tests are every test that imports a touched file, the changed tests and the approved list's tests. A failure compares with the `baseline` line by its ID, each kind on its own: a test is `<file> > <test name>` (a bare `<file>` only when the runner names no test), a type error `<file>: TS<code>: <message>`, a lint failure `lint: <file>: <rule>` (`shared/workspace.md` §3, item 5). The regression and the full suite never pass G4 as `not run`, unless bound as `kind: none`; with `repro_open`, every row but the regression's still holds. A check the bindings cannot run says `not run: <reason>` in Status and is listed on the ship sheet; G4 passes only when no row fails or is pending, the suite ran at the block's HEAD, and every `not run` is a default the sheet shows. One `evidence` line `E-S20`, `kind: check`, written before the G4 gate line, which cites it; the ship sheet's Final verification line cites `E-S20`. A spec written at step 20 is a check, never the regression test; `checks.mjs g4` reads this record: a line must name the test of `G1.md` (or the one `E-S17.md` promoted it to) with its result green at HEAD.
