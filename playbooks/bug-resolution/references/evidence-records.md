# Evidence records (steps 11, 19 and 21)

Read when a step writes one of these records. Each record also gets one `evidence` ledger line (contract §4) with its ID, claim, status and file.

## G1.7 reproduction record (`evidence/G1.7.md`)

```markdown
# G1.7 {ticket key or slug}
- Steps: {numbered, as run}
- Environment: {entry of environment.md | default}, probe {pass at HH:MM | not run: why}
- Build: {SHA or deployed version}
- Identity: {env-var name}; role {role}; tenant {id or default}; flags {name: state}
- Result: {k}/{N} runs show the symptom
- Observation: {screenshot or log path in the repro folder}
- Excerpt (at most 5 lines, redacted per contract §4a: method, path pattern, status, body shape):
  {lines}
- Supports: {candidate IDs}; refutes: {candidate IDs}
- Status: confirmed | not reproduced | not run ({reason})
```

Ledger line, passed as a file to keep shell quoting out of the way:
`node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> evidence @<run>/evidence/E-G1.7.json`
with `{"id": "E-G1.7", "claim": "symptom reproduced 3/3 at <sha>", "status": "confirmed", "artifact": "evidence/G1.7.md", "kind": "reproduction"}`.

## AC matrix (`verification/ac-matrix.md`)

| AC | Expected | Method | Evidence ID | Status at HEAD |
|---|---|---|---|---|
| AC-1 | {the ticket's expected behaviour} | reproduction rerun N/N | E-S4.1 | confirmed |
| AC-2 | {ticket criterion} | unit test {name} | E-S3.3 | confirmed |
| AC-r1 | {adjacent flow the fix touches} | spec {name} | E-S4.3-1 | confirmed |
| AC-p | {only for a visual defect with a linked frame} parity with the frame | side-by-side capture | E-S4.3-p | probable |

Met = status `confirmed` at the current HEAD. A row proved at an older HEAD is rerun, not reused.

## Render check (`evidence/E-S5.3.md`)

For every rendered body under `ship/`: search outside code spans for `{`, `}`, `undefined`, `null`, `NaN`, a literal `\n`, and a label followed by nothing (`Root cause:` at the end of a line). Record per file: the patterns searched, the hits with line numbers, and the result. Any hit blocks the ship sheet until the body is rendered again and the check rerun clean.

```markdown
# E-S5.3 render check
- ship/pr-{repo}.md: 0 hits
- ship/ticket-comment.md: 0 hits
Result: pass (inspection)
```
