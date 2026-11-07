# The reproduction record (step 11)

Read when: step 11 writes `evidence/G1.7.md`. The AC matrix is in `shared/ac-verify.md` §4 and the render check in `shared/outward.md` §2; this file holds only the reproduction record.

## `evidence/G1.7.md`

```markdown
# G1.7 {ticket key or slug}
- Method: {UI spec | backend test | offline route | static}; command as bound: {command}
- Steps: {numbered, as run}
- Environment: {entry of environment.md | default}, probe {pass at HH:MM | not run: why}
- Build: {SHA or deployed version}
- Identity: {env-var name}; role {role}; tenant {id or default}; flags {name: state}
- Inputs that were defaults: {each, and how it was confirmed | none}
- Result: {k}/{N} runs show the symptom
- Observation: {screenshot or log path in the repro folder}
- Excerpt (at most 5 lines, redacted per contract §4a: method, path pattern, status, body shape):
  {lines}
- Supports: {candidate IDs}; refutes: {candidate IDs}
- Status: reproduced | not reproduced ({methods tried, limits}) | not run ({reason})
```

Every field is filled; a field that does not apply says why ("Build: not run, no environment"). An empty field fails G1.7.

## The ledger line

Pass the JSON as a file, which keeps shell quoting out of the way:
`node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> evidence @<run>/evidence/E-G1.7.json`
with `{"id": "E-G1.7", "claim": "symptom reproduced 3/3 at <sha12>", "status": "confirmed", "artifact": "evidence/G1.7.md", "kind": "reproduction"}`.

Status by record: `reproduced` is `confirmed`; `not reproduced` and `not run` are `unverified`, with the reason in the claim. Write the record before the gate line: a gate that cites a missing file fails `validate` (contract §5).
